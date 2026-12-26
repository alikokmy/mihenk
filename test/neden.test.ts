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
import { ekIsleriOku, ekIsYaz, kalanKomutlar, onarimDerinligi, testKomutlari, testleriTopla, type EkIs } from '../src/denetci.js';
import { fotografCek } from '../src/geri.js';
import { etkiAnalizi, etkiMetni, isOncesi, testNedeni, yalnizTestDegisti } from '../src/neden.js';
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
const istem = process.argv[2] ?? ''; try { appendFileSync('.mihenk/istemler.txt', istem + '\\n=====\\n'); } catch { /* planlama ayri klasorde kosar */ } const de = (o) => console.log(JSON.stringify(o));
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

// Asama 108 kabul olcutu (futbol olcumu s0152: onarimdan dogan onarimlar 10 kat indi, plan 14 saat ilerlemedi): (1) onarimdan dogan is
// plandaki islerden sonra yapilir; (2) kalan onarim bolunmez; (3) ikinci kattaki onarim yeni is dogurmaz, sorun not edilir; (4) yalniz test
// degistiren is "baska yerde de var mi" diye aranmaz.
const ZINCIR = (kimlik: string, ust: string, soz: string): EkIs => ({ kimlik, ust, tur: 'hata_duzeltme', soru: kimlik, beklenti: 'b', yanlissa: 'y', fikir: 'Kucuk bir oyun istiyorum', dogrulama_komutu: `node denetle.cjs ${soz}` });

test('KABUL onarimdan dogan is plandan sonra yapilir; kalan onarim bolunmez', { timeout: 300_000 }, async () => {
  const kok = proje({ 'denetle.cjs': "process.exit(require('fs').readFileSync('index.html', 'utf8').includes(process.argv[2]) ? 0 : 1);", 'index.html': '<!doctype html><body>Bas</body>' });
  ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
  // Eski surumden kalan zincir: Bir -> kusur-a -> (parcasi, yayilma-b).
  const bir = { ...is('Bir', 'Bir'), kimlik: 'plan-1' };
  ekIsYaz(kok, [ZINCIR('kusur-a', 'plan-1', 'OLMAZ'), ZINCIR('kusur-a/p1', 'kusur-a', 'Parca'), ZINCIR('yayilma-b', 'kusur-a', 'Yayilma')]);
  const ajan = sahte('zincir', `if (/mihenk PLANLAMA/.test(istem)) { writeFileSync(process.argv[1] + '.bolme', istem); de({ isler: [] }); }
else sayfa('Bir Iki Parca Yayilma');`);
  const r = await listeyiYurut({ kok, liste: { ajan: 'zincir', isler: [bir, { ...is('Iki', 'Iki'), kimlik: 'plan-2' }] }, saklama: 'yok', denemeSiniri: 1, ajanlar: { zincir: ajan }, korunanDizinler: [], yaz: () => {} } as Parameters<typeof listeyiYurut>[0]);
  assert.deepEqual(r.isler.slice(0, 5).map((x) => [x.kimlik, x.durum]), [['plan-1', 'gecti'], ['kusur-a', 'kaldi'], ['plan-2', 'gecti'], ['kusur-a/p1', 'gecti'], ['yayilma-b', 'gecti']], JSON.stringify(r.isler));
  assert.ok(!existsSync(join(BETIKLER, 'zincir.mjs.bolme')), 'kalan onarim bolunmez');
  const ekler = ekIsleriOku(kok);
  assert.deepEqual(['plan-1', 'kusur-a', 'kusur-a/p1', 'yayilma-b', 'kabul-x'].map((k) => onarimDerinligi(k, ekler)), [0, 1, 2, 2, 0]);
});

test('KABUL ikinci kattaki onarim eski kusur gorurse yeni is acmaz, not eder; birinci kattaki acar', { timeout: 300_000 }, async () => {
  for (const [ust, acilir] of [['plan-1', true], ['kusur-ilk', false]] as const) {
    const kok = proje({ 'denetle.cjs': "process.exit(require('fs').readFileSync('index.html', 'utf8').includes(process.argv[2]) ? 0 : 1);" });
    ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
    ekIsYaz(kok, [...(acilir ? [] : [ZINCIR('kusur-ilk', 'plan-1', 'Bir')]), ZINCIR('kusur-son', ust, 'Son')]);
    const ajan = sahte(acilir ? 'kat1' : 'kat2', `const gizli = '<p>Bir</p><script>\\nfunction puanla() {\\n  olmayanNesne.hesapla(3);\\n}\\n</script>';
if (/Yapilacak: Bir|Yapilacak: kusur-ilk/.test(istem)) sayfa(gizli);
else if (/Yapilacak: kusur-son/.test(istem)) sayfa(gizli + '<button onclick="puanla()">Son</button>');
else sayfa('<p>Bir Son</p>');`);
    const satirlar: string[] = [];
    const r = await listeyiYurut({ kok, liste: { ajan: ajan.ad, isler: [{ ...is('Bir', 'Bir'), kimlik: 'plan-1' }] }, saklama: 'yok', ajanlar: { [ajan.ad]: ajan }, korunanDizinler: [], yaz: (x: string) => { satirlar.push(x); } });
    assert.equal(r.isler.find((x) => x.kimlik === 'kusur-son')?.durum, 'gecti', JSON.stringify(r.isler));
    assert.equal(ekIsleriOku(kok).some((e) => e.ust === 'kusur-son'), acilir, satirlar.join('\n'));
    assert.match(satirlar.join('\n'), acilir ? /plandaki işlerden sonra/ : /yeni iş açılmadı, yalnız not edildi/);
  }
});

test('KABUL yalniz test degistiren is taninir', () => {
  const kok = proje({ 'index.html': 'a', 'stil.css': 'b', 'test/x.test.js': '1' });
  fotografCek(kok, 1, 'bas');
  const once = isOncesi(kok, 1);
  assert.equal(yalnizTestDegisti(kok, null), false, 'fotograf yoksa eskisi gibi aranir');
  yaz(kok, { 'test/x.test.js': '2', 'test/y.test.js': '1' });
  assert.equal(yalnizTestDegisti(kok, once), true);
  yaz(kok, { 'stil.css': 'c' });
  assert.equal(yalnizTestDegisti(kok, once), false);
});

// Asama 109 kabul olcutu (futbol olcumu s0152: tek bozulmadan kalan 10 test 10 ayri onarim acti, plan 6 saat bekledi): (1) ayni bakista
// kaldigi gorulen eski testler tek onarim isi olur ve hepsi birlikte dogrulanir; (2) onarim gecince testler yine tek tek izlenir;
// (3) onarimi acilmis test icin ikinci is acilmaz.
test('KABUL test komutlari toplanir ve ayrilir; node --test olmayan ayri kalir', () => {
  const k = ['node --test test/a.test.js', 'node dene.cjs', 'node --test "test/b c.test.js"', 'node --test test/a.test.js'];
  assert.deepEqual(testleriTopla(k), ['node --test test/a.test.js "test/b c.test.js"', 'node dene.cjs']);
  assert.deepEqual(testKomutlari('node --test test/a.test.js "test/b c.test.js"'), ['node --test test/a.test.js', 'node --test "test/b c.test.js"']);
  assert.deepEqual(testKomutlari('node dene.cjs'), ['node dene.cjs']);
  assert.deepEqual(testleriTopla([]), []);
});

test('KABUL birlikte kalan eski testler tek onarim isi olur; gecince tek tek izlenir', { timeout: 300_000 }, async () => {
  const sina = (soz: string): string => `if (!require('fs').readFileSync('index.html', 'utf8').includes('${soz}')) process.exit(1);`;
  const kok = proje({ 'denetle.cjs': "process.exit(require('fs').readFileSync('index.html', 'utf8').includes(process.argv[2]) ? 0 : 1);", 'test/a.test.cjs': sina('Bir'), 'test/b.test.cjs': sina('Iki') });
  ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
  // Bes: onarimi acilmis a yeniden kalir. Uc: iki eski testin birden is oncesi kodda da kaldigi hal. Dort: onarimdan sonra yalniz b'yi bozar.
  const ajan = sahte('toplu', `const g = (soz) => writeFileSync('test/' + soz + '.test.cjs', "if (!require('fs').readFileSync('index.html', 'utf8').includes('Ortak-" + soz + "')) process.exit(1);");
if (/Yapilacak: Bir/.test(istem)) sayfa('Bir');
else if (/Yapilacak: Iki/.test(istem)) sayfa('Bir Iki');
else if (/Yapilacak: Uc/.test(istem)) { sayfa('Bir Iki Uc'); g('a'); g('b'); }
else if (/Yapilacak: Dort/.test(istem)) sayfa(istem.includes('gecen testlerini bozdu') ? 'Bir Iki Uc Ortak-a Ortak-b Dort' : 'Bir Iki Uc Ortak-a Dort');
else if (/Yapilacak: Bes/.test(istem)) { sayfa('Bir Iki Uc Ortak-a Ortak-b Dort Bes'); writeFileSync('test/a.test.cjs', 'process.exit(1);'); }
else sayfa('Bir Iki Uc Ortak-a Ortak-b');`);
  const satirlar: string[] = [];
  const plan = (soru: string, komut: string): ListeIsi => ({ ...is(soru, soru), kimlik: `plan-${soru}`, dogrulama_komutu: komut });
  const r = await listeyiYurut({ kok, liste: { ajan: 'toplu', isler: [plan('Bir', 'node --test test/a.test.cjs'), plan('Iki', 'node --test test/b.test.cjs'), plan('Uc', 'node denetle.cjs Uc'), plan('Dort', 'node denetle.cjs Dort'), plan('Bes', 'node denetle.cjs Bes')] },
    saklama: 'yok', ajanlar: { toplu: ajan }, korunanDizinler: [], yaz: (x: string) => { satirlar.push(x); } });
  const ekler = ekIsleriOku(kok);
  assert.deepEqual(ekler.map((x) => [x.ust, x.dogrulama_komutu]), [['plan-Uc', 'node --test test/a.test.cjs test/b.test.cjs']], satirlar.join('\n'));
  assert.match(ekler[0]!.soru, /2 testi birlikte kalıyor/);
  assert.deepEqual(r.isler.map((x) => [x.kimlik, x.durum, x.deneme]), [['plan-Bir', 'gecti', 1], ['plan-Iki', 'gecti', 1], ['plan-Uc', 'gecti', 1], [ekler[0]!.kimlik, 'gecti', 1], ['plan-Dort', 'gecti', 2], ['plan-Bes', 'gecti', 1]], satirlar.join('\n'));
  const bozdu = satirlar.find((x) => x.includes('önceki işlerin testlerini bozdu')) ?? '';
  assert.ok(bozdu.includes('test/b.test.cjs') && !bozdu.includes('test/a.test.cjs'), bozdu);
});

// Asama 111 kabul olcutu (s0152: 31 testlik onarimin komutu 1367 karakter oldu, kayit siniri 500; is hic baslamadi): (1) toplanan her komut is
// kaydina sigar ve hicbir test disarida kalmaz; (2) buyuk grubun ilk onarimi ortak nedeni giderince kalan onarimlar baslatilmaz.
test('KABUL buyuk grup kayit sinirina sigan onarimlara bolunur; ilki ortak nedeni giderince kalani baslatilmaz', { timeout: 300_000 }, async () => {
  const adlar = Array.from({ length: 31 }, (_, i) => `test/uzun-adli-bir-kabul-testi-${i + 10}.test.cjs`);
  const komutlar = adlar.map((a) => `node --test ${a}`);
  const toplu = testleriTopla(komutlar);
  assert.ok(toplu.length > 1 && toplu.length <= 4 && toplu.every((k) => k.length <= 500), toplu.map((k) => k.length).join());
  assert.deepEqual(toplu.flatMap(testKomutlari), komutlar);

  const az = Array.from({ length: 5 }, (_, i) => `test/${'uzun-'.repeat(20)}${i}.test.cjs`);
  const kok = proje({ 'denetle.cjs': "process.exit(require('fs').readFileSync('index.html', 'utf8').includes(process.argv[2]) ? 0 : 1);", ...Object.fromEntries(az.map((a) => [a, ''])) });
  ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
  const ajan = sahte('buyuk', `if (/Yapilacak: Bir/.test(istem)) sayfa('Bir');
else if (/Yapilacak: Iki/.test(istem)) { sayfa('Bir Iki'); for (const a of ${JSON.stringify(az)}) writeFileSync(a, "if (!require('fs').readFileSync('index.html', 'utf8').includes('Ortak')) process.exit(1);"); }
else sayfa('Bir Iki Ortak');`);
  const satirlar: string[] = [];
  const plan = (soru: string, komut: string): ListeIsi => ({ ...is(soru, soru), kimlik: `plan-${soru}`, dogrulama_komutu: komut });
  const r = await listeyiYurut({ kok, liste: { ajan: 'buyuk', isler: [...az.map((a, i) => plan(`Bir${i}`, `node --test ${a}`)), plan('Iki', 'node denetle.cjs Iki')] },
    saklama: 'yok', ajanlar: { buyuk: ajan }, korunanDizinler: [], yaz: (x: string) => { satirlar.push(x); } });
  const ekler = ekIsleriOku(kok);
  assert.equal(ekler.length, 2, satirlar.join('\n'));
  assert.deepEqual(ekler.flatMap((x) => testKomutlari(x.dogrulama_komutu!)).sort(), az.map((a) => `node --test ${a}`).sort());
  assert.deepEqual(r.isler.slice(az.length).map((x) => [x.kimlik, x.durum]), [['plan-Iki', 'gecti'], [ekler[0]!.kimlik, 'gecti']], satirlar.join('\n'));
  assert.ok(satirlar.some((x) => /Onarım işi başlatılmadı/.test(x)), satirlar.join('\n'));
});

// Asama 110 kabul olcutu (s0152: kalan bir isin bozdugu kayit bolumu oyunda kaldi, uc gun sonra 10 test birden kaldi): (1) onceki isin
// testini bozup kalan isin degisiklikleri kendiliginden geri alinir, bolme adimi bunu bilir; (2) hicbir seyi bozmadan kalan isin emegi durur.
test('KABUL onceki testi bozup kalan is geri alinir; bozmadan kalan isin degisikligi durur', { timeout: 300_000 }, async () => {
  const kok = proje({ 'denetle.cjs': "process.exit(require('fs').readFileSync('index.html', 'utf8').includes(process.argv[2]) ? 0 : 1);" });
  ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
  const ajan = sahte('bozan', `const eski = () => readFileSync('index.html', 'utf8').replace(/[\\s\\S]*<body>|<.body>/g, '').trim();
if (/mihenk PLANLAMA/.test(istem)) { appendFileSync(process.argv[1] + '.bolme', istem + '\\n=====\\n'); de({ isler: [] }); }
else if (/Yapilacak: Bir/.test(istem)) sayfa('Bir');
else if (/Yapilacak: Iki/.test(istem)) { sayfa('Bozuk'); writeFileSync('artik.txt', 'x'); }
else if (/Yapilacak: Uc/.test(istem)) sayfa(eski() + ' Yarim');
else if (/Yapilacak: Dort/.test(istem)) sayfa(eski() + ' Dort');`);
  const satirlar: string[] = [];
  const r = await listeyiYurut({ kok, liste: { ajan: 'bozan', isler: [is('Bir', 'Bir'), is('Iki', 'Iki'), is('Uc', 'Uc'), is('Dort', 'Dort')] }, saklama: 'yok', denemeSiniri: 1, ajanlar: { bozan: ajan }, korunanDizinler: [], yaz: (x: string) => { satirlar.push(x); } } as Parameters<typeof listeyiYurut>[0]);
  assert.deepEqual(r.isler.slice(0, 4).map((x) => x.durum), ['gecti', 'belirsiz', 'kaldi', 'gecti'], satirlar.join('\n'));
  assert.match(readFileSync(join(kok, 'index.html'), 'utf8'), /Bir Yarim Dort/, satirlar.join('\n'));
  assert.ok(!existsSync(join(kok, 'artik.txt')), 'isin ekledigi dosya da kalkar');
  assert.equal(satirlar.filter((x) => /geri alındı; program işten önceki haline döndü/.test(x)).length, 1, satirlar.join('\n'));
  const bolme = readFileSync(join(BETIKLER, 'bozan.mjs.bolme'), 'utf8').split('=====');
  assert.deepEqual(bolme.slice(0, 2).map((x) => x.includes('degisiklikleri geri alindi')), [true, false]);
});
