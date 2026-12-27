// Asama 114 kabul olcutu (s0152: 530 islik futbol plani ayni oyunu dort kez bastan istiyordu; bolme istemi listenin yalniz son 8000 karakterini
// goruyordu): (1) sonraki bolumun istemi listedeki BUTUN isleri gosterir ve programi yeniden kurmamasini soyler; (2) liste cikinca ayri bir adim
// oncekini yineleyen ya da onunla celisen isi atar, yeni bir sey de istiyorsa yalniz yeni yanini birakir; (3) ilk is ve okunamayan yanit hicbir isi
// dusurmez; bir is yalniz kendinden oncekine dayanarak atilir; (4) atilan sayisi doner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AjanTanimi } from '../src/ajanlar.js';
import { fikirIstemi, fikriBol, type OnerilenIs } from '../src/fikir.js';
import type { KapsamBasligi } from '../src/kapsam.js';
import { tekrarlariAyikla } from '../src/tekrar.js';
import type { HazirlikKosusu } from '../src/test-once.js';

const FIKIR = 'Kucuk dukkanim icin stok takip programi istiyorum';
const tanim = { ad: 't', argumanlar: () => [], stdinYeri: '' } as unknown as AjanTanimi;
const kosu = (o: unknown): HazirlikKosusu => ({ son_metin: typeof o === 'string' ? o : JSON.stringify(o), sure_ms: 1, kullanim: { girdi: 0, onbellek_okuma: 0, onbellek_yazma: 0, cikti: 0, maliyet_usd: null, model: null } });
const is = (soru: string): OnerilenIs => ({ tur: 'ozellik', soru, beklenti: `${soru} gorulur`, yanlissa: 'y' });
const baslik = (ad: string, uzun = 1): KapsamBasligi => ({ ad, grup: 'Depo', oncelik: 'temel', istendi: false, ozellikler: ['x'.repeat(uzun)], olculer: [] }) as unknown as KapsamBasligi;

test('KABUL plan tekrari: sonraki bolumun istemi listedeki butun isleri gosterir ve programi yeniden kurdurmaz', () => {
  const cok = Array.from({ length: 500 }, (_, i) => is(`Is${i} ${'uzun anlatim '.repeat(30)}`));
  for (const [sinir, enCok] of [[undefined, 80_000], [14_000, 30_000]] as const) {
    const m = fikirIstemi(FIKIR, [], [baslik('Rapor')], cok, sinir);
    assert.deepEqual(cok.map((_x, i) => i).filter((i) => !new RegExp(`Is${i}\\b`).test(m)), [], 'listede olup istemde gorunmeyen is');
    assert.ok(m.length < enCok, String(m.length));
    assert.doesNotMatch(m, /Ilk is programin acilan iskeletini kurar/);
    assert.match(m, /iskeleti.*zaten listede/i);
  }
  assert.match(fikirIstemi(FIKIR, [], [baslik('Rapor')], []), /Ilk is programin acilan iskeletini kurar/);
});

test('KABUL plan tekrari: yineleyen is atilir, yeni yani olan isin yalniz yeni yani kalir; gecersiz karar isi dusurmez', async () => {
  const isler = ['Giris ekrani', '20 ulke', 'Rapor', 'Giris ekranini kur', '10 ulke ve para birimi', 'Yazdir', 'Kaydet'].map(is);
  const istemler: string[] = [];
  const r = await tekrarlariAyikla({ isler, tanim, kosucu: async (_t, i) => {
    istemler.push(i);
    return kosu({ tekrar: [
      { no: 4, ayni: 1 },
      { no: 5, ayni: 2, yeni: { yapilacak: 'Her ulkeye para birimi ekle', beklenti: 'para birimi gorunur', yanlissa: 'gorunmez' } },
      { no: 6, ayni: 1, yeni: { yapilacak: '' } },
      { no: 1, ayni: 4 }, { no: 3, ayni: 6 }, { no: 6, ayni: 6 }, { no: 7 }, { no: 99, ayni: 1 },
    ] });
  } });
  assert.deepEqual(r.isler.map((x) => x.soru), ['Giris ekrani', '20 ulke', 'Rapor', 'Her ulkeye para birimi ekle', 'Yazdir', 'Kaydet']);
  assert.equal(r.isler[3]!.tur, 'ozellik');
  assert.deepEqual(r.atilan, [{ soru: 'Giris ekranini kur', ayni: 'Giris ekrani' }]);
  assert.deepEqual(r.daralan, [{ soru: '10 ulke ve para birimi', ayni: '20 ulke', yeni: 'Her ulkeye para birimi ekle' }]);
  assert.equal(istemler.length, 1);
  // Yanit okunamazsa bir kez daha sorulur, sonra isler oldugu gibi kalir.
  let sayi = 0;
  const k = await tekrarlariAyikla({ isler, tanim, kosucu: async () => { sayi++; return kosu('olmadi'); } });
  assert.deepEqual([k.isler, k.atilan, k.denetlenemeyen, sayi], [isler, [], 7, 2]);
});

test('KABUL plan tekrari: uzun liste parca parca denetlenir, her parca oncekilerin hepsini gorur; bas verilirse onceki isler korunur', async () => {
  const isler = Array.from({ length: 130 }, (_, i) => is(`Is${i}`));
  const bakilan: number[] = [];
  const r = await tekrarlariAyikla({ isler, bas: 50, tanim, kosucu: async (_t, i) => {
    const adaylar = [...i.split('DENETLENECEK ISLER')[1]!.matchAll(/^(\d+)\. Is/gm)].map((m) => Number(m[1]));
    bakilan.push(...adaylar);
    for (let n = 1; n < adaylar[0]!; n++) assert.equal(new RegExp(`^${n}\\. Is${n - 1}\\b`, 'm').test(i), n !== 51, `onceki is ${n}`);
    return kosu({ tekrar: adaylar.includes(51) ? [{ no: 51, ayni: 2 }, { no: 10, ayni: 1 }] : [] });
  } });
  assert.deepEqual(bakilan, Array.from({ length: 80 }, (_, i) => i + 51));
  assert.equal(r.isler.length, 129);
  assert.deepEqual(r.atilan.map((x) => x.soru), ['Is50']);
});

test('KABUL plan tekrari: fikirden bolme uzun listede kendisi ayiklar ve atilan sayisini doner', async () => {
  const r = await fikriBol({ kok: mkdtempSync(join(tmpdir(), 'mihenk-tekrar-')), fikir: FIKIR, tanim, kapsam: [baslik('A', 4900), baslik('B', 4900)], kosucu: async (_t, i) => {
    if (i.includes('DENETLENECEK ISLER')) return kosu({ tekrar: [{ no: 31, ayni: 1 }] });
    const ad = /^1\. ([AB]) /m.exec(i)![1];
    return kosu({ isler: Array.from({ length: 30 }, (_, n) => ({ ...is(`${ad}${n}`), basliklar: [1] })) });
  } });
  assert.ok(r.tamam);
  if (!r.tamam) return;
  assert.equal(r.isler.length, 59);
  assert.ok(!r.isler.some((x) => x.soru === 'B0') && r.isler.every((x) => x.fikir === FIKIR));
  assert.equal(r.tekrar, 1);
});
