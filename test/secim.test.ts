// Asama 112 kabul olcutu (kullanici, 2026-12-26: "testleri fonksiyona göre değişip değişmediğiyle koştur, gereksiz koşumlar yapılmasın"):
// (1) eski test yalniz ugradigi islev ya da andigi veri degisince yeniden kosar; yeni eklenen, yorum ve girinti kosturmaz; (2) ortak
// baslatma degisince hepsi kosar; (3) izi cikarilamayan test program degisince kosar, degismeyince kosmaz; (4) kalan test gectigi
// gorulene dek hep kosar; (5) secim bozulmayi kacirmaz: eskiyi bozan is yine gecemez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AjanTanimi } from '../src/ajanlar.js';
import { ayarYaz } from '../src/ayar.js';
import { kalanKomutlar } from '../src/denetci.js';
import { EKRAN_MODULU } from '../src/ekran.js';
import { dosyaParcalari, yalnizEklendi } from '../src/parca.js';
import { araliktanAdlar, etkilenenler } from '../src/secim.js';
import { listeyiYurut, type ListeIsi } from '../src/surucu.js';

const yaz = (kok: string, d: Record<string, string>): void => { for (const [y, m] of Object.entries(d)) { mkdirSync(dirname(join(kok, y)), { recursive: true }); writeFileSync(join(kok, y), m); } };
const proje = (d: Record<string, string>): string => { const k = mkdtempSync(join(tmpdir(), 'mihenk-secim-')); yaz(k, d); return k; };

const SAYFA = `<!doctype html>\r
<meta charset="utf-8"><style>
b { color: red }
</style>
<button id="a">Transfer</button><button id="b">Sakatlik</button><p id="c"></p>
<script>
(function () {
  const TAKIMLAR = ['Valoria', 'Nordika'];
  const HASTALIK = { ad: 'burkulma' };
  function yazdir(m) { document.getElementById('c').textContent = m; }
  function transfer() { yazdir('takim ' + TAKIMLAR.map((x) => x.toUpperCase())[0]); }
  const sakatlik = () => { yazdir(HASTALIK.ad); };
  document.getElementById('a').addEventListener('click', () => transfer());
  document.getElementById('b').addEventListener('click', () => sakatlik());
})();
</script>
`;
const testi = (dugme: string, beklenen: string): string => `import { test } from 'node:test'; import assert from 'node:assert/strict';
const { programAc } = await import('../.mihenk/ekran-test.mjs');
test('${dugme}', async () => { const p = await programAc('index.html'); try { await p.yenile(); await p.tikla('${dugme}'); assert.match(await p.metin(), /${beklenen}/); } finally { await p.kapat(); } });
`;
const KOPRU = `export { programAc } from ${JSON.stringify(pathToFileURL(EKRAN_MODULU).href)};\n`;
const TRANSFER = 'node --test test/transfer.test.mjs', SAKATLIK = 'node --test test/sakatlik.test.mjs', METIN = 'node --test test/metin.test.mjs';

test('KABUL kaynak parcalari: yorum ve girinti degisiklik sayilmaz; degisen islev, veri ve baslatma ayri gorunur; ayristirilamayan null', () => {
  const p = dosyaParcalari('index.html', SAYFA)!;
  assert.deepEqual([...p.adli.keys()].sort(), ['f:sakatlik', 'f:transfer', 'f:yazdir', 'v:HASTALIK', 'v:TAKIMLAR']);
  const degisen = (m: string): string[] => { const q = dosyaParcalari('index.html', m)!; return [...p.adli].filter(([k, x]) => q.adli.get(k)?.ozet !== x.ozet).map(([k]) => k); };
  const ust = (m: string): boolean => { const q = dosyaParcalari('index.html', m)!; return yalnizEklendi(p.ust, q.ust) && yalnizEklendi(p.isaret, q.isaret); };
  assert.deepEqual(degisen(SAYFA.replace('  function transfer', '  // yorum\n      function transfer').replace(/\r/g, '')), []);
  assert.deepEqual(degisen(SAYFA.replace('toUpperCase', 'toLowerCase')), ['f:transfer']);
  assert.deepEqual(degisen(SAYFA.replace("'Nordika'", "'Kuzey'")), ['v:TAKIMLAR']);
  const ek = SAYFA.replace('})();', "  function yeni() { return 1; }\n  window.addEventListener('blur', yeni);\n})();").replace('<p id', '<i>yeni</i>\n<p id');
  assert.deepEqual(degisen(ek), []);
  assert.ok(!ust(SAYFA.replace("'b').add", "'a').add")) && !ust(SAYFA.replace('color: red', 'display: none')));
  assert.ok(ust(SAYFA.replace('})();', "  window.addEventListener('blur', yazdir);\n})();")));
  assert.equal(dosyaParcalari('index.html', '<script>function (</script>'), null);
  assert.equal(dosyaParcalari('a.ts', 'const a: number = 1;'), null);
  const tablo = dosyaParcalari('a.js', 'const e = { a: x, b() { y(); } }; const veri = { a: 1 };')!;
  assert.deepEqual([...tablo.adli.keys()], ['v:e', 'v:e.a', 'f:e.b', 'v:veri'], 'islev tablosu satir satir, veri nesnesi tek parca');
  const js = dosyaParcalari('a.js', 'export function a() { return [1].map((x) => x); }\nclass B { c() {} }\nwindow.d = function () {};')!;
  assert.deepEqual([...js.adli.keys()], ['f:a', 'v:B', 'f:window.d']);
  assert.deepEqual(araliktanAdlar(js, [[7, 49]], 0), ['f:a']);
});

test('KABUL eski test yalniz ugradigi islev ya da andigi veri degisince kosar; izsiz test program degisince; kalan test hep', { timeout: 240_000 }, async () => {
  const kok = proje({ 'index.html': SAYFA, 'notlar.md': 'a', '.mihenk/ekran-test.mjs': KOPRU, 'test/transfer.test.mjs': testi('Transfer', 'VALORIA'), 'test/sakatlik.test.mjs': testi('Sakatlik', 'burkulma'),
    'test/metin.test.mjs': "import { readFileSync } from 'node:fs'; if (!readFileSync('index.html', 'utf8').includes('Transfer')) process.exit(1);" });
  const k = [TRANSFER, SAKATLIK, METIN];
  const kos = (l: readonly string[] = k): Promise<string[]> => kalanKomutlar(kok, l, ['node'], { zamanAsimiSn: 60, sonZamanMs: Infinity });
  assert.deepEqual(etkilenenler(kok, k), k, 'izi olmayan hep kosar');
  assert.deepEqual(await kos(), []);
  assert.deepEqual(etkilenenler(kok, k), []);
  const dene = (m: string): string[] => { yaz(kok, { 'index.html': m }); return etkilenenler(kok, k); };
  yaz(kok, { 'notlar.md': 'b' });
  assert.deepEqual(etkilenenler(kok, k), [], 'belge degisince test kosmaz');
  assert.deepEqual(dene(SAYFA.replace('yazdir(HASTALIK.ad)', "yazdir('' + HASTALIK.ad)")), [SAKATLIK, METIN]);
  assert.deepEqual(dene(SAYFA.replace("'Nordika'", "'Kuzey'")), [TRANSFER, METIN]);
  assert.deepEqual(dene(SAYFA.replace('})();', '  function yeni() { return 1; }\n})();')), [METIN], 'yalniz eklenen islev');
  assert.deepEqual(dene(SAYFA.replace('.textContent = m', '.textContent = String(m)')), k, 'ortak islev');
  assert.deepEqual(dene(SAYFA.replace('=> transfer()', '=> { transfer(); }')), k, 'baslatma');
  yaz(kok, { 'index.html': SAYFA, 'test/sakatlik.test.mjs': testi('Sakatlik', 'burkul') });
  assert.deepEqual(etkilenenler(kok, k), [SAKATLIK], 'testin kendisi degisti');
  yaz(kok, { 'index.html': SAYFA.replace('burkulma', 'kirik') });
  assert.deepEqual(await kos([SAKATLIK]), [SAKATLIK]);
  assert.deepEqual(etkilenenler(kok, [SAKATLIK]), [SAKATLIK], 'kalan test, kod ayniyken de kosar');
});

test('KABUL surucu: ilgisiz is eski testi kosturmaz, bozan is yine yakalanir', { timeout: 300_000 }, async () => {
  const kok = proje({ 'index.html': SAYFA, 'test/transfer.test.mjs': testi('Transfer', 'VALORIA'), 'denetle.cjs': "process.exit(require('fs').readFileSync('index.html', 'utf8').includes(process.argv[2]) ? 0 : 1);" });
  ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
  const betik = join(mkdtempSync(join(tmpdir(), 'mihenk-secim-ajan-')), 'ajan.mjs');
  writeFileSync(betik, `import { readFileSync, writeFileSync } from 'node:fs';
const istem = process.argv[2] ?? ''; const d = (a, b) => writeFileSync('index.html', readFileSync('index.html', 'utf8').replace(a, b));
if (/mihenk PLANLAMA/.test(istem)) console.log(JSON.stringify({ isler: [] }));
else if (/mihenk DENETCI/.test(istem)) console.log(JSON.stringify({ eksikler: [] }));
else if (/Yapilacak: Bir/.test(istem)) d('burkulma', 'burkulma Bir');
else if (/Yapilacak: Iki/.test(istem)) d('burkulma Bir', 'burkulma Bir Iki');
else if (/Yapilacak: Uc/.test(istem)) d('toUpperCase()', 'toLowerCase() /* Uc */');
`);
  const ajan: AjanTanimi = { ad: 'secim', istemci: /^secim$/, komutBul: () => ({ program: process.execPath, onEk: [betik] }), argumanlar: (i) => [i], kullanimOku: () => undefined, metinOku: (s) => (typeof s === 'string' ? s : JSON.stringify(s)) };
  const satirlar: string[] = [];
  const is = (soru: string, komut: string): ListeIsi => ({ tur: 'ozellik', soru, beklenti: 'b', yanlissa: 'y', fikir: 'f', kimlik: `p-${soru}`, dogrulama_komutu: komut });
  const r = await listeyiYurut({ kok, liste: { ajan: 'secim', isler: [is('Sifir', TRANSFER), is('Bir', 'node denetle.cjs Bir'), is('Iki', 'node denetle.cjs Iki'), is('Uc', 'node denetle.cjs Uc')] },
    saklama: 'yok', denemeSiniri: 1, ajanlar: { secim: ajan }, korunanDizinler: [], yaz: (x: string) => { satirlar.push(x); } } as Parameters<typeof listeyiYurut>[0]);
  const m = satirlar.join('\n');
  assert.deepEqual(r.isler.slice(0, 3).map((x) => x.durum), ['gecti', 'gecti', 'gecti'], m);
  assert.notEqual(r.isler.find((x) => x.kimlik === 'p-Uc')?.durum, 'gecti', m);
  assert.match(m, /Eski testler: \d+ testten/, m);
  const olaylar = readFileSync(join(kok, '.mihenk', 'surucu.jsonl'), 'utf8').trim().split('\n').map((x) => JSON.parse(x) as { olay: string; hepsi: number; kosulan: number }).filter((x) => x.olay === 'test_secimi');
  assert.ok(olaylar.some((x) => x.kosulan < x.hepsi), JSON.stringify(olaylar));
});
