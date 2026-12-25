// Asama 97 kabul olcutu (futbol olcumu, 2026-12-20: "takim secilince oyun baslar" isi 14 saat takildi): (1) kalan test bolunerek
// aranmaz, her test kendi suresiyle sinirlidir; (2) istenen akis degisikligi eski testi bozunca ayri oturum testi uyarlar, is gecer;
// (3) uyarlama iddiayi azaltir, koda dokunur ya da eski is yokken de gecerse reddedilir, dosyalar geri doner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AjanTanimi } from '../src/ajanlar.js';
import { isFotografi, nesneOku } from '../src/geri.js';
import { ayarYaz } from '../src/ayar.js';
import { kalanKomutlar } from '../src/denetci.js';
import { Defter, SURUCU_ISTEMCISI } from '../src/defter.js';
import { isKimligi } from '../src/liste-kimlik.js';
import { programAc } from '../src/ekran.js';
import { fotografCek, fotograflariBirak, fotograflariBuda, fotografTut } from '../src/geri.js';
import { listeyiYurut, type ListeIsi, type SurucuRaporu } from '../src/surucu.js';
import { eskiIssizKod } from '../src/uyarla.js';

const proje = (d: Record<string, string> = {}): string => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-uyarla-'));
  for (const [y, m] of Object.entries(d)) { mkdirSync(dirname(join(kok, y)), { recursive: true }); writeFileSync(join(kok, y), m); }
  ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
  return kok;
};

test('KABUL kalan test gectigi surenin katiyla kesilir; kalanlar ikiye bolunerek yeniden kosulmaz', { timeout: 60_000 }, async () => {
  const say = (ad: string, govde: string): string => `import { appendFileSync } from 'node:fs'; import { test } from 'node:test'; appendFileSync('sayac.txt', '${ad} '); test('x', async () => { ${govde} });`;
  const kok = proje({ 'test/a.test.mjs': say('a', ''), 'test/b.test.mjs': say('b', 'await new Promise((c) => setTimeout(c, 600000));'), 'test/c.test.mjs': say('c', 'throw 1;') });
  const k = ['a', 'b', 'c'].map((x) => `node --test test/${x}.test.mjs`);
  const sureler = new Map<string, number>();
  const t0 = Date.now();
  assert.deepEqual(await kalanKomutlar(kok, k, ['node'], { zamanAsimiSn: 5, sonZamanMs: Infinity, sureler }), [k[1], k[2]]);
  assert.ok(Date.now() - t0 < 20_000);
  assert.deepEqual(readFileSync(join(kok, 'sayac.txt'), 'utf8').trim().split(' ').sort(), ['a', 'b', 'c'], 'her test bir kez kosar');
  assert.deepEqual([...sureler.keys()], [k[0]], 'yalniz gecen testin suresi bilinir');
});

test('KABUL eski isin degisikligi simdiki koddan ayiklanir; ayni satirlar degistiyse eski isten onceki koda dusulur', () => {
  const satir = (a: string, b: string): string => ['bas', a, '1', '2', '3', '4', '5', b, 'son', ''].join('\n');
  const kok = proje({ 'a.txt': satir('A', 'B') });
  fotografCek(kok, 1, 'bas'); writeFileSync(join(kok, 'a.txt'), satir('A-eski-is', 'B')); fotografCek(kok, 1, 'son');
  writeFileSync(join(kok, 'a.txt'), satir('A-eski-is', 'B-yeni-is'));
  assert.equal(eskiIssizKod(kok, 1)!.get('a.txt')!.toString(), satir('A', 'B-yeni-is'));
  writeFileSync(join(kok, 'a.txt'), satir('A-ikisi', 'B-yeni-is'));
  assert.equal(eskiIssizKod(kok, 1)!.get('a.txt')!.toString(), satir('A', 'B'));
  fotografTut(kok, 1); fotograflariBuda(kok, 0);
  assert.ok(eskiIssizKod(kok, 1), 'liste surerken gecen isin fotografi durur');
  fotograflariBirak(kok); fotograflariBuda(kok, 0);
  assert.equal(eskiIssizKod(kok, 1), null);
});

// Program: src/oyun.mjs. Birinci is kart secimini getirir (secili()); ikinci is "secince oyun baslar" ister, kartlar gorunmez olur.
const BETIKLER = mkdtempSync(join(tmpdir(), 'mihenk-uyarla-ajan-'));
const BIR = "export const ac = () => ({ ekran: 'kartlar', secili: null });\n\n\n\nexport const sec = (p, k) => {\n  p.secili = k;\n};\n";
const IKI = BIR.replace("  p.secili = k;\n", "  if (p.ekran !== 'kartlar') throw new Error('kart gorunmuyor');\n  p.secili = k;\n  p.ekran = 'oyun';\n");
const TEST1 = "import { test } from 'node:test'; import assert from 'node:assert/strict';\nimport * as o from '../src/oyun.mjs';\ntest('kartlar secilir', () => {\n  const p = o.ac();\n  for (const k of ['x', 'y']) {\n    o.sec(p, k);\n    assert.equal(p.secili, k);\n  }\n});\n";
const UYGUN = TEST1.replace("  const p = o.ac();\n  for (const k of ['x', 'y']) {\n", "  for (const k of ['x', 'y']) {\n    const p = o.ac();\n");
const TEST2 = "import { test } from 'node:test'; import assert from 'node:assert/strict';\nimport * as o from '../src/oyun.mjs';\ntest('oyun baslar', () => { const p = o.ac(); o.sec(p, 'x'); assert.equal(p.ekran, 'oyun'); });\n";
const hazirla = (ad: string, hakem: string): { kok: string; ajan: AjanTanimi; isler: ListeIsi[]; yurut: (l?: ListeIsi[]) => Promise<SurucuRaporu> } => {
  const yol = join(BETIKLER, `${ad}.mjs`);
  writeFileSync(yol, `import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
const istem = process.argv[2] ?? ''; const de = (o) => console.log(JSON.stringify(o)); const M = ${JSON.stringify({ BIR, IKI, TEST1, UYGUN, TEST2 })};
const yaz = (y, m) => { mkdirSync(y.split('/')[0], { recursive: true }); writeFileSync(y, m); };
const iki = /Yapilacak(?: is)?: Baslat/.test(istem);
if (/bozulan eski test/.test(istem)) { appendFileSync('.mihenk/hakem.txt', istem); ${hakem} }
else if (/mihenk HAZIRLIK/.test(istem)) { yaz(iki ? 'test/iki.test.mjs' : 'test/bir.test.mjs', iki ? M.TEST2 : M.TEST1); de({ dogrulama_komutu: 'node --test test/' + (iki ? 'iki' : 'bir') + '.test.mjs' }); }
else if (/mihenk DENETCI/.test(istem)) de({ eksikler: [] }); else if (/mihenk PLANLAMA/.test(istem)) de({ isler: [] });
else { appendFileSync('.mihenk/is.txt', istem); yaz('src/oyun.mjs', iki ? M.IKI : M.BIR); }
`);
  const ajan: AjanTanimi = { ad, istemci: new RegExp(`^${ad}$`), komutBul: () => ({ program: process.execPath, onEk: [yol] }), argumanlar: (i) => [i], kullanimOku: () => undefined, metinOku: (s) => (typeof s === 'string' ? s : JSON.stringify(s)) };
  const is = (soru: string, beklenti: string): ListeIsi => ({ tur: 'ozellik', soru, beklenti, yanlissa: 'y', fikir: 'Kucuk bir oyun istiyorum' });
  const kok = proje();
  const isler = [is('Sec', 'kartlar secilir'), is('Baslat', 'secince oyun baslar')];
  return { kok, ajan, isler, yurut: (l = isler) => listeyiYurut({ kok, liste: { ajan: ad, isler: l }, saklama: 'yok', ajanlar: { [ad]: ajan }, korunanDizinler: [], yaz: () => {} }) };
};
const kos = async (ad: string, hakem: string): Promise<{ kok: string; r: SurucuRaporu }> => { const h = hazirla(ad, hakem); return { kok: h.kok, r: await h.yurut() }; };

test('KABUL istenen akis degisikligi eski testi bozunca ayri oturum testi uyarlar, is ilk denemede gecer ve not duser', { timeout: 120_000 }, async () => {
  const { kok, r } = await kos('uyarlayan', "writeFileSync('test/bir.test.mjs', M.UYGUN); de({ kararlar: [{ no: 1, karar: 'akis', neden: 'secince ekran degisiyor' }] });");
  assert.deepEqual(r.isler.map((x) => [x.durum, x.deneme]), [['gecti', 1], ['gecti', 1]], JSON.stringify(r.isler));
  assert.equal(readFileSync(join(kok, 'test/bir.test.mjs'), 'utf8'), UYGUN);
  assert.match(readFileSync(join(kok, '.mihenk/hakem.txt'), 'utf8'), /SON IS: Baslat[\s\S]*Eski isin istedigi: kartlar secilir[\s\S]*kart gorunmuyor/);
});

const RED: [string, string, RegExp][] = [
  ['iddia', "writeFileSync('test/bir.test.mjs', M.UYGUN.replace('assert.equal(p.secili, k);', '')); de({ kararlar: [{ no: 1, karar: 'akis' }] });", /iddia azaldi/],
  ['dissiz', "writeFileSync('test/bir.test.mjs', M.UYGUN.replace('assert.equal(p.secili, k);', 'assert.equal(k, k);').replace('o.sec(p, k);', '').replace(/import \\* as o[^\\n]*/, \"const o = { ac: () => 0 }; import 'node:child_process';\")); de({ kararlar: [{ no: 1, karar: 'akis' }] });", /yokken de geciyor/],
  ['koda', "writeFileSync('test/bir.test.mjs', M.UYGUN); writeFileSync('src/oyun.mjs', M.BIR); de({ kararlar: [{ no: 1, karar: 'akis' }] });", /baska dosyalara da dokundu/],
  ['bozuk', "de({ kararlar: [{ no: 1, karar: 'bozuk', neden: 'geri donus dugmesi koy' }] });", /geri donus dugmesi koy/],
];
for (const [ad, hakem, neden] of RED) test(`KABUL uyarlama reddedilir (${ad}): test ve kod eski haline doner, neden isi yapana gider`, { timeout: 120_000 }, async () => {
  const { kok, r } = await kos(`red${ad}`, hakem);
  assert.equal(r.isler[1]!.durum, 'belirsiz', JSON.stringify(r.isler));
  assert.equal(readFileSync(join(kok, 'test/bir.test.mjs'), 'utf8'), TEST1);
  // Isin kapandigi andaki kod: uyarlama oturumu koda dokunduysa geri donmus olmali.
  assert.equal(nesneOku(kok, isFotografi(kok, r.isler[1]!.is_id, 'son')!.dosyalar['src/oyun.mjs']!)?.toString('utf8'), IKI);
  // Eski testi bozup kalan is sonra butunuyle geri alinir (Asama 110).
  assert.equal(readFileSync(join(kok, 'src/oyun.mjs'), 'utf8'), BIR);
  assert.match(readFileSync(join(kok, '.mihenk/is.txt'), 'utf8'), neden);
  assert.equal(existsSync(join(kok, '.mihenk/yardimci.json')), false);
});

test('yeniden baslayan listede onceki denemenin yedek klasoru durur; liste bu yuzden cokmez', { timeout: 120_000 }, async () => {
  const { kok, yurut, isler } = hazirla('yedekli', "de({ kararlar: [] });");
  await yurut([isler[0]!]);
  for (const ad of ['denetci-is-2-geri', 'denetci-uyarla-2-geri', `hazirlik-${createHash('sha1').update(isKimligi(isler[1]!)).digest('hex').slice(0, 8)}-geri`]) mkdirSync(join(kok, '.mihenk/ciktilar', ad), { recursive: true });
  assert.equal((await yurut()).isler[1]!.durum, 'belirsiz');
});

test('KABUL yarida kesilen isin bozdugu eski test yeniden baslayinca unutulmaz', { timeout: 120_000 }, async () => {
  const { kok, isler, yurut } = hazirla('kesilen', "de({ kararlar: [{ no: 1, karar: 'bozuk', neden: 'geri donus dugmesi koy' }] });");
  assert.equal((await yurut([isler[0]!])).isler[0]!.durum, 'gecti');
  // Ikinci is kayit acmis, kodu yazmis, o anda bilgisayar kapanmis gibi.
  writeFileSync(join(kok, 'test/iki.test.mjs'), TEST2);
  const komut = 'node --test test/iki.test.mjs';
  const d = new Defter(kok);
  const x = { ...isler[1]!, dogrulama_komutu: komut };
  d.isAc({ tur: x.tur, soru: x.soru, beklenti: x.beklenti, yanlissa: x.yanlissa, dogrulama_komutu: komut, ajan: 'kesilen', model: 'm', istemci: SURUCU_ISTEMCISI, etiket: isKimligi(x) });
  d.kapat();
  writeFileSync(join(kok, 'src/oyun.mjs'), IKI);
  const r = await yurut([isler[0]!, x]);
  assert.equal(r.isler[1]!.durum, 'belirsiz', JSON.stringify(r.isler));
  assert.match(r.isler[1]!.not, /bozdu/);
});

test('KABUL test programi acik birakamaz: olmayan oge kisa beklenir, sure dolunca program kapanir ve neden yazilir', { timeout: 60_000 }, async (t) => {
  const kok = proje({ 'index.html': '<!doctype html><meta charset="utf-8"><body><button>Bir</button></body>' });
  let p: Awaited<ReturnType<typeof programAc>>;
  try { p = await programAc('index.html', kok, 12_000); } catch (e) { t.skip(String(e)); return; }
  const t0 = Date.now();
  await assert.rejects(p.sayfa.locator('#yok').click());
  assert.ok(Date.now() - t0 < 8_000, 'olmayan oge 5 saniye beklenir');
  for (let i = 0; i < 100; i++) await p.sayfa.locator('#yok').click().catch(() => {});
  assert.ok(Date.now() - t0 < 20_000, 'yuzlerce bekleme saatler etmez');
  assert.match(p.hatalar.join(), /uzun acik tuttu/);
  await p.kapat();
});
