// Asama 100 kabul olcutu (izlek oturumunun hata bildirimi, 2026-12-20): komut satirina sigmayan istem araca eksiksiz ulasir; alamayan arac
// acik hata verir. "Soramadim" hicbir yerde "eksik yok" sayilmaz: kapsamin eksik turu, bolme ve denetci nedeni soyler.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLAUDE, CLINE, CODEX, istemiYerlestir, KILO, OPENCODE, type AjanTanimi } from '../src/ajanlar.js';
import { fikriBol } from '../src/fikir.js';
import { kapsamCikar, type KapsamBasligi } from '../src/kapsam.js';
import { ajaniKostur } from '../src/surucu.js';
import { oturumSorunu, type HazirlikKosusu } from '../src/test-once.js';

const FIKIR = 'Kucuk dukkanim icin stok takip programi istiyorum';
const tanim = { ad: 't', argumanlar: () => [] } as unknown as AjanTanimi;
const kosu = (o: unknown, ek: Partial<HazirlikKosusu> & { zaman_asimi?: boolean } = {}): HazirlikKosusu => ({ son_metin: typeof o === 'string' ? o : JSON.stringify(o), sure_ms: 1, kullanim: { girdi: 0, onbellek_okuma: 0, onbellek_yazma: 0, cikti: 0, maliyet_usd: null, model: null }, ...ek });
const b = (ad: string): object => ({ ad, grup: 'g', oncelik: 'temel', ozellikler: ['o'], olculer: [] });
const kapsam = (...adlar: string[]): object => ({ kapsam: { alan: 'a', basliklar: adlar.map(b) } });
const K = { program: 'x.exe', onEk: [] };

test('KABUL uzun istem stdin yoluna gecer, kisa istem argumanda kalir; stdin almayan arac acik hata verir', () => {
  const uzun = 'ş"'.repeat(12_000); // 24 bin karakter; tirnaklar komut satirinda ikilendigi icin siniri asar
  for (const [t, kalan] of [[CLAUDE, false], [CODEX, true], [OPENCODE, false], [KILO, false]] as const) {
    assert.deepEqual(istemiYerlestir(t, K, 'kisa', '.'), { argumanlar: t.argumanlar('kisa', '.'), stdin: null }, t.ad);
    const y = istemiYerlestir(t, K, uzun, '.');
    assert.ok('stdin' in y && y.stdin === uzun && !y.argumanlar.includes(uzun), t.ad);
    assert.equal(y.argumanlar.at(-1) === '-', kalan, t.ad);
  }
  assert.match((istemiYerlestir(CLINE, K, uzun, '.') as { hata: string }).hata, /24000 karakter/);
});

test('KABUL 60 bin karakterlik istem araca eksiksiz ulasir (gercek surec)', async () => {
  const d = mkdtempSync(join(tmpdir(), 'mihenk-uzun-'));
  writeFileSync(join(d, 'a.mjs'), "let s = process.argv[2] ?? ''; if (!s) for await (const p of process.stdin.setEncoding('utf8')) s += p; console.log(`boy ${s.length} son ${s.slice(-5)}`);");
  const a: AjanTanimi = { ad: 'sahte', istemci: /x/, komutBul: () => ({ program: process.execPath, onEk: [join(d, 'a.mjs')] }), argumanlar: (i) => [i], stdinYeri: '', kullanimOku: () => undefined, metinOku: (s) => String(s) };
  const o = { cwd: d, zamanAsimiMs: 30_000, baglamEsigi: 1e9, ciktiDosyasi: join(d, 'c.txt') };
  assert.equal((await ajaniKostur(a, 'ğ'.repeat(59_995) + 'SONUÇ', o)).son_metin, 'boy 60000 son SONUÇ');
  assert.equal((await ajaniKostur(a, 'kisa', o)).son_metin, 'boy 4 son kisa');
  const { stdinYeri: _, ...almayan } = a;
  assert.match((await ajaniKostur(almayan, 'x'.repeat(60_000), o)).baslatma_hatasi!, /uzun istem alamiyor/);
});

test('KABUL kapsam: eksik turu yanit vermezse bir kez daha sorulur; yine olmazsa bulunanlar durur ve neden soylenir', async () => {
  const dene = async (...yanit: HazirlikKosusu[]) => { const istemler: string[] = []; const r = await kapsamCikar({ fikir: FIKIR, dosyalar: [], tanim, kosucu: async (_t, i) => { istemler.push(i); return yanit[istemler.length - 1]!; } }); assert.ok(r.tamam); return { istemler, r }; };
  const ENAME = kosu('', { baslatma_hatasi: 'spawn ENAMETOOLONG' });
  const a = await dene(kosu(kapsam('A')), kosu(kapsam('B')), ENAME, ENAME);
  assert.deepEqual(a.r.kapsam.basliklar.map((x) => x.ad), ['A', 'B']);
  assert.match(a.r.eksik_arama!, /ENAMETOOLONG/);
  // Okunamayan yanittan sonra farkli istemle sorulur (saklanan bozuk yanit geri gelmesin); yanit gelince surer ve uyari kalmaz.
  const c = await dene(kosu(kapsam('A')), kosu('plan {bozuk'), kosu(kapsam('B')), kosu(kapsam()), kosu(kapsam()));
  assert.deepEqual(c.r.kapsam.basliklar.map((x) => x.ad), ['A', 'B']);
  assert.equal(c.r.eksik_arama, undefined);
  assert.notEqual(c.istemler[1], c.istemler[2]);
  let n = 0;
  const s = await kapsamCikar({ fikir: FIKIR, dosyalar: [], tanim, kosucu: async () => kosu(kapsam(`B${n++}`)) });
  assert.ok(s.tamam && /yeni başlık/.test(s.eksik_arama!) && s.kapsam.basliklar.length === n, 'tur sinirina dayanmak da soylenir');
});

test('KABUL var olan basliklardan surer: ilk tur atlanir, eksik aramasi onlari verir', async () => {
  const istemler: string[] = [];
  const yanit = [kosu(kapsam('C', 'a')), kosu(kapsam()), kosu(kapsam())];
  const r = await kapsamCikar({ fikir: FIKIR, dosyalar: [], tanim, bulunan: [b('A'), b('B'), { ad: 'bozuk' }] as KapsamBasligi[], kosucu: async (_t, i) => { istemler.push(i); return yanit[istemler.length - 1]!; } });
  assert.ok(r.tamam);
  assert.deepEqual(r.kapsam.basliklar.map((x) => x.ad), ['A', 'B', 'C']);
  assert.match(istemler[0]!, /ZATEN BULUNDU:\n- \[g\] A: o\n- \[g\] B: o\n/);
  assert.equal(r.eksik_arama, undefined);
});

test('KABUL arama art arda iki turda yeni temel cikmayinca durur; onemli ve ek bulunanlar listede kalir', async () => {
  const bo = (ad: string, oncelik: string): object => ({ ...b(ad), oncelik });
  const yanit = [[bo('A', 'temel')], [bo('B', 'ek')], [bo('C', 'temel'), bo('D', 'onemli')], [bo('E', 'ek')], [bo('F', 'onemli')], []];
  let n = 0;
  const r = await kapsamCikar({ fikir: FIKIR, dosyalar: [], tanim, kosucu: async () => kosu({ kapsam: { alan: 'a', basliklar: yanit[n++] } }) });
  assert.ok(r.tamam);
  assert.equal(n, 6, 'istek denetimi bir tur daha sorar');
  assert.deepEqual(r.kapsam.basliklar.map((x) => x.ad).sort(), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(r.doydu, 2);
  assert.equal(r.eksik_arama, undefined);
});

test('KABUL durmadan once istek denetlenir: istekte gecip basliklarda olmayan bulunursa arama surer (Asama 102)', async () => {
  const bo = (ad: string, oncelik: string, istendi = false): object => ({ ...b(ad), oncelik, istendi });
  // izlek ornegi: temeller tukendi, istek denetimi kullanicinin soyledigi "otomasyon duzeyi"ni buldu, sonra yine tukendi.
  const yanit = [[bo('A', 'temel')], [bo('B', 'ek')], [bo('C', 'ek')], [bo('Otomasyon', 'onemli', true)], [bo('D', 'ek')], [bo('E', 'ek')], [bo('F', 'ek')], [bo('G', 'temel')]];
  const istemler: string[] = [];
  const r = await kapsamCikar({ fikir: FIKIR, dosyalar: [], tanim, kosucu: async (_t, i) => { istemler.push(i); return kosu({ kapsam: { alan: 'a', basliklar: yanit[istemler.length - 1] } }); } });
  assert.ok(r.tamam);
  assert.deepEqual(istemler.map((x) => x.includes('SON DENETIM')), [false, false, false, true, false, false, true]);
  assert.deepEqual(r.kapsam.basliklar.map((x) => x.ad).sort(), ['A', 'B', 'C', 'D', 'E', 'F', 'Otomasyon']);
  assert.equal(r.doydu, 2);
  // Dogal son ("eksik yok") da istek denetiminden gecer; orada bir sey cikmazsa doyma notu dusmez.
  const y2 = [[bo('A', 'temel')], [], []];
  let n = 0;
  const s = await kapsamCikar({ fikir: FIKIR, dosyalar: [], tanim, kosucu: async () => kosu({ kapsam: { alan: 'a', basliklar: y2[n++] } }) });
  assert.ok(s.tamam && n === 3 && s.doydu === undefined && s.eksik_arama === undefined);
});

test('KABUL bolme: is cikmayan baslikla birlikte son hata da doner', async () => {
  let n = 0;
  const r = await fikriBol({ kok: mkdtempSync(join(tmpdir(), 'mihenk-uzun-')), fikir: FIKIR, tanim, kapsam: [b('A'), b('B')] as KapsamBasligi[],
    kosucu: async () => (n++ === 0 ? kosu({ isler: [{ tur: 'ozellik', soru: 's', beklenti: 'b', yanlissa: 'y', basliklar: [1] }] }) : kosu("You've hit your limit", { cikis_kodu: 1 })) });
  assert.ok(r.tamam);
  assert.deepEqual(r.acikta, ['B']);
  assert.match(r.acikta_neden!, /hit your limit/);
});

test('oturum sorunu: neden sirasiyla baslamadi, suresi doldu, hata verdi, okunamadi', () => {
  assert.equal(oturumSorunu(kosu('x'), true), null);
  assert.match(oturumSorunu(kosu('', { baslatma_hatasi: 'E' }), true)!, /E/);
  assert.match(oturumSorunu(kosu('', { zaman_asimi: true, cikis_kodu: 1 }), false)!, /süresi/);
  assert.match(oturumSorunu(kosu('son', { cikis_kodu: 2 }), false)!, /\(2\): son/);
  assert.match(oturumSorunu(kosu('?', { cikis_kodu: 0 }), false)!, /okunabilir/);
});
