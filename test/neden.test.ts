// Asama 95 kabul olcutu (kullanici, 2026-12-19: etki analizi ve "bozulan sey son isten mi, yoksa onceden vardi da aciga mi cikti"):
// (1) sonraki isin gorunur kildigi eski kusur o isi dusurmez, kendi isi olarak hemen ardindan giderilir; (2) isin kendi yazdigi satirdaki
// hata isi durdurur; (3) kalan eski test is oncesi kodda da kaliyorsa "onceden", yeniden kosunca geciyorsa "olcu" sayilir; (4) degisen
// parca ve onu kullanan yerler koddan cikar, denetciye ve onarima gider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AjanTanimi } from '../src/ajanlar.js';
import { ayarYaz } from '../src/ayar.js';
import { kalanKomutlar } from '../src/denetci.js';
import { fotografCek } from '../src/geri.js';
import { etkiAnalizi, etkiMetni, isOncesi, testNedeni } from '../src/neden.js';
import { listeyiYurut, type ListeIsi } from '../src/surucu.js';

const yaz = (kok: string, d: Record<string, string>): void => { for (const [y, m] of Object.entries(d)) { mkdirSync(dirname(join(kok, y)), { recursive: true }); writeFileSync(join(kok, y), m); } };
const proje = (d: Record<string, string>): string => { const k = mkdtempSync(join(tmpdir(), 'mihenk-neden-')); yaz(k, d); return k; };

test('KABUL kalan testin nedeni: son is, onceden, testin kendisi; gecici kopya silinir, projeye dokunulmaz', { timeout: 120_000 }, async () => {
  const kok = proje({ 'a.cjs': "module.exports = 'iyi';", 'b.cjs': "module.exports = 'bozuk';",
    'test/a.test.cjs': "if (require('../a.cjs') !== 'iyi') process.exit(1);", 'test/b.test.cjs': "if (require('../b.cjs') !== 'iyi') process.exit(1);",
    'test/c.test.cjs': "const f = require('fs'); const y = require('path').join(__dirname, 'sayac.txt'); const n = f.existsSync(y) ? 1 : 0; f.writeFileSync(y, '1'); process.exit(n ? 0 : 1);" });
  fotografCek(kok, 1, 'bas');
  yaz(kok, { 'a.cjs': "module.exports = 'BOZDUM';" });
  const k = ['a', 'b', 'c'].map((x) => `node test/${x}.test.cjs`);
  const kos = (d: string, l: readonly string[]): Promise<string[]> => kalanKomutlar(d, l, ['node'], { zamanAsimiSn: 30, sonZamanMs: Infinity });
  assert.deepEqual(await kos(kok, k), k);
  const s = await testNedeni(kok, isOncesi(kok, 1), k, kos);
  assert.deepEqual([...s.values()], ['yeni', 'onceden', 'olcu']);
  assert.deepEqual(readdirSync(join(kok, '.mihenk', 'eski')), []);
  assert.match(readFileSync(join(kok, 'a.cjs'), 'utf8'), /BOZDUM/);
  assert.equal((await testNedeni(kok, null, [k[0]!], kos)).get(k[0]!), 'yeni', 'fotograf yoksa eskisi gibi');
});

test('KABUL etki analizi: degisen eski parca ve onu kullanan degismemis yerler; yeni parca ve testler sayilmaz', () => {
  const kok = proje({
    'index.html': `<script>\nfunction puanla(m) {\n  return m * 3;\n}\nfunction tabloCiz() {\n  return puanla(2);\n}\nfunction ses() {\n  return 1;\n}\n</script>`,
    'sezon.py': 'def bitir():\n    return 1\n', 'test/x.test.js': 'function t() {\n  puanla(1);\n}\n' });
  fotografCek(kok, 1, 'bas');
  yaz(kok, { 'index.html': readFileSync(join(kok, 'index.html'), 'utf8').replace('m * 3', 'm * 2').replace('</script>', 'const odul = () => {\n  return puanla(9);\n};\n</script>') });
  const e = etkiAnalizi(kok, isOncesi(kok, 1));
  assert.deepEqual(e.dosyalar, ['index.html']);
  assert.deepEqual(e.degisen.filter((x) => x.includes('puanla')), ['index.html: puanla']);
  assert.ok(e.kullanan.includes('index.html: tabloCiz'), JSON.stringify(e));
  assert.ok(!JSON.stringify(e).includes('test/'));
  assert.match(etkiMetni(e).join('\n'), /puanla[\s\S]*tabloCiz/);
  assert.deepEqual(etkiMetni(etkiAnalizi(kok, null)), []);
});

const BETIKLER = mkdtempSync(join(tmpdir(), 'mihenk-neden-ajan-'));
const sahte = (ad: string, govde: string): AjanTanimi => {
  const yol = join(BETIKLER, `${ad}.mjs`);
  writeFileSync(yol, `import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
const istem = process.argv[2] ?? ''; appendFileSync('.mihenk/istemler.txt', istem + '\\n=====\\n'); const de = (o) => console.log(JSON.stringify(o));
const sayfa = (m) => writeFileSync('index.html', '<!doctype html><meta charset="utf-8"><body>\\n' + m + '\\n</body>');
if (/mihenk DENETCI/.test(istem)) de({ eksikler: [] }); else if (/mihenk HAZIRLIK/.test(istem)) { writeFileSync('kusur.test.mjs', "import { spawnSync } from 'node:child_process'; process.exit(spawnSync(process.execPath, ['denetle.cjs', 'duzeldi']).status);"); de({ dogrulama_komutu: 'node kusur.test.mjs' }); } else { ${govde} }
`);
  return { ad, istemci: new RegExp(`^${ad}$`), komutBul: () => ({ program: process.execPath, onEk: [yol] }), argumanlar: (i) => [i], kullanimOku: () => undefined, metinOku: (s) => (typeof s === 'string' ? s : JSON.stringify(s)) };
};
const is = (soru: string, soz: string): ListeIsi => ({ tur: 'ozellik', soru, beklenti: 'b', yanlissa: 'y', fikir: 'Kucuk bir oyun istiyorum', dogrulama_komutu: `node denetle.cjs ${soz}` });

test('KABUL sonraki isin aciga cikardigi eski kusur o isi dusurmez, kendi isi olarak giderilir; isin kendi hatasi isi durdurur', { timeout: 300_000 }, async () => {
  const kok = proje({ 'denetle.cjs': "if (process.argv[2]) process.exit(require('fs').readFileSync('index.html', 'utf8').includes(process.argv[2]) ? 0 : 1);" });
  ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
  // Ilk is hatali islevi yazar ama kimse cagirmaz; ikinci is ona bir dugme baglar.
  const ajan = sahte('acan', `const gizli = '<p>Bir</p><script>\\nfunction puanla() {\\n  olmayanNesne.hesapla(3);\\n}\\n</script>';
if (/Yapilacak: Bir/.test(istem)) sayfa(gizli);
else if (/Yapilacak: Iki/.test(istem)) sayfa(gizli + '<button onclick="puanla()">Iki</button>');
else if (/Yapilacak: Uc/.test(istem)) sayfa(readFileSync('index.html', 'utf8').replace(/[\\s\\S]*<body>|<.body>|<p>Uc[\\s\\S]*/g, '') + (istem.includes('tarayicida hata veriyor') ? '<p>Uc</p>' : '<p>Uc</p><script>\\nbaskaOlmayan.ac();\\n</script>'));
else sayfa('<p>Bir</p><script>\\nfunction puanla() {\\n  document.title = Math.random();\\n}\\n</script><button onclick="puanla()">Iki</button><i>duzeldi</i>');`);
  const r = await listeyiYurut({ kok, liste: { ajan: 'acan', isler: [is('Bir', 'Bir'), is('Iki', 'Iki'), is('Uc', 'Uc')] }, saklama: 'yok', ajanlar: { acan: ajan }, korunanDizinler: [], yaz: () => {} });
  assert.deepEqual(r.isler.map((x) => [x.kimlik.startsWith('kusur-'), x.durum, x.deneme]), [[false, 'gecti', 1], [false, 'gecti', 1], [true, 'gecti', 1], [false, 'gecti', 2]], JSON.stringify(r.isler));
  const istemler = readFileSync(join(kok, '.mihenk/istemler.txt'), 'utf8');
  assert.match(istemler, /Onceden|Önceden var olan ve sonraki bir iş/);
  assert.equal(existsSync(join(kok, '.mihenk/eski')) ? readdirSync(join(kok, '.mihenk/eski')).length : 0, 0);
});
