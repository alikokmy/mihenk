// Asama 94 kabul olcutu (kullanici, 2026-12-19: "isin icerigini dogrulamayi olmasi gerektigi gibi mi yapiyoruz?"): (1) kodda yazi arayan
// test reddedilir, nedeniyle yeniden istenir; (2) isi yapandan ayri denetci eksigi KALAN testle gosterirse is gecmez, gosteremezse sozu
// hukum degildir, koda dokunamaz; (3) sonraki is oncekinin testini bozamaz; (4) bitmeyen is parcalara bolunur; (5) liste sonunda plan
// parca parca denenir, eksik yeni is olur; (6) Claude'un kullanim siniri taninir ve beklenir; uzun tarif isi dusurmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { saglayiciHatasi, type AjanTanimi } from '../src/ajanlar.js';
import { ayarYaz } from '../src/ayar.js';
import { ekIsleriOku, kabulParcalari, kalanKomutlar, yaziArayanTestler } from '../src/denetci.js';
import { Defter } from '../src/defter.js';
import { kapsamYaz } from '../src/fikir.js';
import type { KapsamBasligi } from '../src/kapsam.js';
import { listeyiYurut, type ListeIsi, type SurucuRaporu } from '../src/surucu.js';

const FIKIR = 'Kucuk bir not defteri programi istiyorum';
const proje = (d: Record<string, string> = {}): string => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-denetci-'));
  for (const [y, m] of Object.entries(d)) { mkdirSync(dirname(join(kok, y)), { recursive: true }); writeFileSync(join(kok, y), m); }
  ayarYaz(kok, { bekci_dongu: false, cikti_temizligi: false });
  return kok;
};
/** Var / yok testi: program dosyasini calistirir (import), yazi aramaz. */
const testKodu = (ad: string): string => `import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as p from '../src/${ad}.mjs'; test('${ad}', () => assert.equal(p.calis(), '${ad}'));`;
const BETIKLER = mkdtempSync(join(tmpdir(), 'mihenk-denetci-ajan-'));
const sahte = (ad: string, govde: string): AjanTanimi => {
  const yol = join(BETIKLER, `${ad}.mjs`);
  writeFileSync(yol, `import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'; import { dirname } from 'node:path';
const istem = process.argv[2] ?? ''; const kip = /mihenk HAZIRLIK/.test(istem) ? 'hazirlik' : /son kabul/.test(istem) ? 'kabul' : /mihenk DENETCI/.test(istem) ? 'denetci' : /mihenk PLANLAMA/.test(istem) ? 'bol' : 'is';
const yaz = (d, m) => { mkdirSync(dirname(d), { recursive: true }); writeFileSync(d, m); }; const de = (o) => console.log(JSON.stringify(o));
const kod = (ad, v = ad) => yaz('src/' + ad + '.mjs', "export const calis = () => '" + v + "';");
const testi = (ad, dosya = ad) => { yaz('test/' + dosya + '.test.mjs', ${JSON.stringify(testKodu('ADI'))}.replaceAll('ADI', ad)); return 'node --test test/' + dosya + '.test.mjs'; };
if (kip !== 'bol') appendFileSync('.mihenk/kipler.txt', kip + ' ');
${govde}
`);
  return { ad, istemci: new RegExp(`^${ad}$`), komutBul: () => ({ program: process.execPath, onEk: [yol] }), argumanlar: (i) => [i], kullanimOku: () => undefined, metinOku: (s) => (typeof s === 'string' ? s : JSON.stringify(s)) };
};
const is = (soru: string, ek: Partial<ListeIsi> = {}): ListeIsi => ({ tur: 'ozellik', soru, beklenti: 'b', yanlissa: 'y', fikir: FIKIR, ...ek });
const yurut = (kok: string, ajan: AjanTanimi, isler: ListeIsi[], ek: object = {}): Promise<SurucuRaporu> =>
  listeyiYurut({ kok, liste: { ajan: ajan.ad, isler }, saklama: 'yok', ajanlar: { [ajan.ad]: ajan }, korunanDizinler: [], yaz: () => {}, ...ek });
const gerekce = (kok: string, id: number): string => { const d = new Defter(kok); const r = d.rapor({ is_id: id }); d.kapat(); return JSON.stringify(r); };

test('KABUL yazi arayan test taninir; programi calistiran, modulu cagiran ya da veri dosyasini cozen test taninmaz', () => {
  const kok = proje({
    'test/a.test.js': `const html = require('node:fs').readFileSync(__dirname + '/../index.html', 'utf8'); assert.match(html, /Kadro/);`,
    'test/b.test.js': `const { programAc } = await import('../.mihenk/ekran-test.mjs'); fs.readFileSync('x'); assert.match(await p.metin(), /Kadro/);`,
    'test/c.test.js': `const { topla } = require('../src/topla.js'); fs.readFileSync('x'); x.includes('a');`,
    'test/d.test.js': `const { programAc } = {}; `,
    'test/e.test.mjs': `import { readFileSync } from 'node:fs'; const m = readFileSync('app.js', 'utf8'); assert.ok(m.includes('Butce yetmiyor'));`,
  });
  assert.deepEqual(yaziArayanTestler(kok, ['a', 'b', 'c', 'd'].map((x) => `test/${x}.test.js`).concat('test/e.test.mjs')), ['test/a.test.js', 'test/e.test.mjs']);
});

test('KABUL yazi arayan test reddedilir, nedeniyle yeniden istenir; is kaybolmaz', { timeout: 120_000 }, async () => {
  const kok = proje();
  const a = sahte('yazici', `if (kip === 'hazirlik') { if (istem.includes('KABUL EDILMEDI') && istem.includes('yazı arıyor')) de({ dogrulama_komutu: testi('not') });
  else { yaz('test/kotu.test.mjs', "import { readFileSync } from 'node:fs'; if (!readFileSync('src/not.mjs', 'utf8').includes('not')) throw 1;"); de({ dogrulama_komutu: 'node --test test/kotu.test.mjs' }); } }
else if (kip === 'is') kod('not'); else de({ eksikler: [] });`);
  const r = await yurut(kok, a, [is('Not yaz')]);
  assert.equal(r.isler[0]!.durum, 'gecti', r.isler[0]!.not);
  assert.equal(existsSync(join(kok, 'test/kotu.test.mjs')), false, 'reddedilen test geri alindi');
  assert.match(readFileSync(join(kok, '.mihenk/kipler.txt'), 'utf8'), /^hazirlik hazirlik is denetci /);
});

test('KABUL denetci eksigi kalan testle gosterirse is gecmez, ajan tamamlayinca gecer; testi ajan degistiremez', { timeout: 120_000 }, async () => {
  const kok = proje();
  const a = sahte('eksikci', `if (kip === 'hazirlik') de({ dogrulama_komutu: testi('not') });
else if (kip === 'denetci') { kod('not', 'BOZDUM'); yaz('src/izinsiz.mjs', 'x'); de({ eksikler: ['arama yok'], dogrulama_komutu: testi('ara', 'denetci') }); }
else { kod('not'); if (istem.includes('arama yok')) { yaz('test/denetci.test.mjs', ''); kod('ara'); } }`);
  // Koda dokunan denetci: bulgusu sayilmaz, dokundugu geri alinir.
  const r = await yurut(kok, a, [is('Not yaz')]);
  assert.equal(r.isler[0]!.durum, 'gecti');
  assert.match(readFileSync(join(kok, 'src/not.mjs'), 'utf8'), /'not'/);
  assert.equal(existsSync(join(kok, 'src/izinsiz.mjs')), false);
  const kok2 = proje();
  const b = sahte('eksikci2', `if (kip === 'hazirlik') de({ dogrulama_komutu: testi('not') });
else if (kip === 'denetci') de({ eksikler: ['arama yok'], dogrulama_komutu: testi('ara', 'denetci') });
else { kod('not'); if (istem.includes('arama yok')) { yaz('test/denetci.test.mjs', ''); kod('ara'); } }`);
  const r2 = await yurut(kok2, b, [is('Not yaz')]);
  assert.equal(r2.isler[0]!.durum, 'gecti', r2.isler[0]!.not);
  assert.equal(r2.isler[0]!.deneme, 2);
  assert.match(gerekce(kok2, r2.isler[0]!.is_id), /istenen .*arama yok/);
  assert.ok(readFileSync(join(kok2, 'test/denetci.test.mjs'), 'utf8').includes('calis'), 'denetcinin testi geri yazildi');
  // Kalan test gosteremeyen denetcinin sozu hukum degildir.
  const kok3 = proje();
  const c = sahte('bosci', `if (kip === 'hazirlik') de({ dogrulama_komutu: testi('not') }); else if (kip === 'denetci') de({ eksikler: ['bence cirkin'] }); else kod('not');`);
  const r3 = await yurut(kok3, c, [is('Not yaz')]);
  assert.deepEqual([r3.isler[0]!.durum, r3.isler[0]!.deneme], ['gecti', 1]);
});

test('KABUL bakamayan denetci "eksik bulmadi" sayilmaz: is gecer ama neden kayda girer; son kabulde bakilamayan basliklar soylenir (Asama 100)', { timeout: 120_000 }, async () => {
  const kok = proje();
  kapsamYaz(kok, FIKIR, [{ ad: 'Arama', grup: 'g', oncelik: 'temel', istendi: false, ozellikler: ['arar'], olculer: [] }]);
  const a = sahte('bakamayan', `if (kip === 'hazirlik') de({ dogrulama_komutu: testi('not') }); else if (kip === 'denetci' || kip === 'kabul') { console.log('arac coktu'); process.exitCode = 3; } else kod('not');`);
  const satirlar: string[] = [];
  const r = await yurut(kok, a, [is('Not yaz')], { yaz: (x: string) => satirlar.push(x) });
  assert.equal(r.isler[0]!.durum, 'gecti', r.isler[0]!.not);
  const g = gerekce(kok, 1);
  assert.match(g, /bakamadı.*\(3\): arac coktu/); assert.ok(!g.includes('eksik bulmadı'));
  assert.match(satirlar.join('\n'), /bakamadı: Arama/);
});

test('KABUL sonraki is oncekinin testini bozamaz; bozan is duzeltmezse "gecti" kapanmaz', { timeout: 180_000 }, async () => {
  const govde = (duzelt: boolean): string => `const ad = istem.includes('Iki') && !istem.includes('Yapilacak: Bir') && !istem.includes('is: Bir') ? 'iki' : 'bir';
if (kip === 'hazirlik') de({ dogrulama_komutu: testi(ad) }); else if (kip === 'is') { kod(ad); if (ad === 'iki') kod('bir', ${duzelt} && istem.includes('onceki islerin gecen testlerini bozdu') ? 'bir' : 'BOZUK'); } else if (kip === 'bol') de({ isler: [] }); else de({ eksikler: [] });`;
  const isler = [is('Bir'), is('Iki')];
  const r = await yurut(proje(), sahte('onaran', govde(true)), isler);
  assert.deepEqual(r.isler.map((x) => [x.durum, x.deneme]), [['gecti', 1], ['gecti', 2]], JSON.stringify(r.isler));
  const r2 = await yurut(proje(), sahte('bozan', govde(false)), isler);
  assert.deepEqual(r2.isler.map((x) => x.durum), ['gecti', 'belirsiz']);
  assert.match(r2.isler[1]!.not, /bozdu/);
});

test('KABUL bitmeyen is kucuk parcalara bolunur, parcalar hemen ardindan yapilir; liste yeniden baslayinca yinelenmez', { timeout: 180_000 }, async () => {
  const kok = proje();
  const a = sahte('bolen', `const ad = (/(?:Yapilacak|Yapilacak is|Yapilan is): (\\w+)/.exec(istem) ?? [])[1]?.toLowerCase();
if (kip === 'bol') de({ isler: ['Bas', 'Son'].map((x) => ({ tur: 'ozellik', soru: x, beklenti: 'b', yanlissa: 'y' })) });
else if (kip === 'hazirlik') de({ dogrulama_komutu: testi(ad) }); else if (kip === 'is') { if (ad !== 'buyuk') kod(ad); } else de({ eksikler: [] });`);
  const isler = [is('Buyuk'), is('Kucuk')];
  const r = await yurut(kok, a, isler);
  assert.deepEqual(r.isler.map((x) => x.durum), ['kaldi', 'gecti', 'gecti', 'gecti'], JSON.stringify(r.isler));
  assert.match(r.isler[1]!.kimlik, /\/p1$/);
  assert.deepEqual((await yurut(kok, a, isler)).isler.map((x) => [x.durum, x.atlandi]), [['kaldi', true], ['gecti', true], ['gecti', true], ['gecti', true]]);
});

test('KABUL son kabul: onaylanan plan parca parca denenir; kalan testle gosterilen eksik is olur ve yapilir', { timeout: 180_000 }, async () => {
  const kok = proje();
  const b = (ad: string): KapsamBasligi => ({ ad, grup: 'g', oncelik: 'temel', istendi: false, ozellikler: [ad.repeat(200)], olculer: [] });
  assert.deepEqual(kabulParcalari([b('Notlar'), b('Arama'), b('Etiket')]).map((p) => p.map((x) => x.ad)), [['Notlar', 'Arama'], ['Etiket']], 'hicbir baslik atilmaz');
  kapsamYaz(kok, FIKIR, [b('Notlar'), b('Arama')]);
  const a = sahte('kabulcu', `if (kip === 'hazirlik') de({ dogrulama_komutu: testi('not') });
else if (kip === 'kabul') { if (istem.includes('Arama') && !existsSync('src/ara.mjs')) de({ eksikler: ['Arama calismiyor'], dogrulama_komutu: testi('ara', 'kabul-1') }); else de({ eksikler: [] }); }
else if (kip === 'denetci') de({ eksikler: [] }); else { kod('not'); if (istem.includes('Arama calismiyor')) kod('ara'); }`);
  const r = await yurut(kok, a, [is('Not yaz')]);
  assert.deepEqual(r.isler.map((x) => x.durum), ['gecti', 'gecti'], JSON.stringify(r.isler));
  assert.match(r.isler[1]!.kimlik, /^kabul-/);
  assert.equal(ekIsleriOku(kok).length, 1);
  // Degisen bir sey yoksa son kabul yinelenmez.
  const once = readFileSync(join(kok, '.mihenk/kipler.txt'), 'utf8');
  await yurut(kok, a, [is('Not yaz')]);
  assert.equal(readFileSync(join(kok, '.mihenk/kipler.txt'), 'utf8'), once);
});

test('KABUL Claude kullanim siniri taninir ve hazirlikta da beklenir; ajanin kendi hatasi sinir sayilmaz; uzun tarif isi dusurmez', { timeout: 120_000 }, async () => {
  const satir = (result: string, ek: object = {}): string => JSON.stringify({ type: 'result', subtype: 'success', is_error: true, result, ...ek });
  for (const m of ["You've hit your session limit · resets 3pm", 'Claude AI usage limit reached|1760000000', 'API Error: 529 Overloaded', 'API Error: 429 rate limit']) assert.ok(saglayiciHatasi(satir(m)), m);
  for (const m of ['Invalid API key', 'Prompt is too long']) assert.equal(saglayiciHatasi(satir(m)), undefined, m);
  assert.equal(saglayiciHatasi(satir('limit reached', { is_error: false })), undefined);
  assert.equal(saglayiciHatasi(satir('budget limit reached', { subtype: 'error_max_budget_usd' })), undefined);
  const kok = proje();
  const a = sahte('sinirli', `if (!existsSync('.mihenk/acildi')) { yaz('.mihenk/acildi', ''); console.log(${JSON.stringify(satir("You've hit your session limit · resets 3pm"))}); }
else if (kip === 'hazirlik') de({ dogrulama_komutu: testi('not') }); else if (kip === 'is') kod('not'); else de({ eksikler: [] });`);
  const r = await yurut(kok, a, [is('Not yaz', { beklenti: 'u'.repeat(9000) })], { kotaBeklemeMs: 10 });
  assert.equal(r.isler[0]!.durum, 'gecti', r.isler[0]!.not);
});

test('onceki testler tek kosuda denenir, kalirsa hangisinin kaldigi bulunur', { timeout: 60_000 }, async () => {
  const t = (kal: boolean): string => `import { test } from 'node:test'; test('x', () => { if (${kal}) throw new Error('kal'); });`;
  const kok = proje({ 'test/a.test.mjs': t(false), 'test/b.test.mjs': t(true), 'test/c.test.mjs': t(false), 'd.cjs': 'process.exit(1)' });
  const k = ['a', 'b', 'c'].map((x) => `node --test test/${x}.test.mjs`);
  const o = { zamanAsimiSn: 30, sonZamanMs: Infinity };
  assert.deepEqual(await kalanKomutlar(kok, [...k, 'node d.cjs'], ['node'], o), [k[1], 'node d.cjs']);
  assert.deepEqual(await kalanKomutlar(kok, [k[0]!, k[2]!], ['node'], o), []);
});

test('KABUL duzeltilen kusurun aynisi baska yerde aranir; kalan testle gosterilirse hemen ardindan is olur (94 denemesi: "1.500" 1,5 TL)', { timeout: 120_000 }, async () => {
  const kok = proje();
  const a = sahte('yayilan', `if (kip === 'hazirlik') de({ dogrulama_komutu: testi('not') });
else if (/ayni kusur baska nerede/.test(istem)) { yaz('.mihenk/yayilma.txt', istem); de({ eksikler: ['giris ekraninda da 1.500 yanlis okunuyor'], dogrulama_komutu: testi('giris', 'yayilma') }); }
else if (kip === 'denetci') de(existsSync('src/ara.mjs') ? { eksikler: [] } : { eksikler: ['10.000 yanlis okunuyor'], dogrulama_komutu: testi('ara', 'denetci') });
else { if (istem.includes('da 1.500 yanlis')) kod('giris'); else { kod('not'); if (istem.includes('10.000 yanlis')) kod('ara'); } }`);
  const r = await yurut(kok, a, [is('Not yaz')]);
  assert.deepEqual(r.isler.map((x) => [x.kimlik.startsWith('yayilma-'), x.durum]), [[false, 'gecti'], [true, 'gecti']], JSON.stringify(r.isler));
  assert.match(readFileSync(join(kok, '.mihenk/yayilma.txt'), 'utf8'), /10\.000 yanlis okunuyor/);
});
