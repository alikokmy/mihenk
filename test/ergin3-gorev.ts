// Asama 90c: Ergin gunluk araci kiyasinin buyuk surumu (yirmi oturum) ve gizli denetimleri. Zor surumde (90b) Haiku ve Sonnet mihenk'siz
// 0,98 ve 0,96'daydi: her istek kendi kuralini tam yazdigi icin oturumlar arasi hafiza gerekmiyordu. Bu surum mihenk'in iddia ettigi
// zorlugu olcer: (1) kullanicinin bir kez soyledigi, "ileride eklenecekler dahil" kalici kararlar (hata oneki, oran bicimi, bitti satiri,
// ERGIN_VERI) sonraki oturumlarda yeni komutlara tekrar soylenmeden uygulanmali; (2) verilen bir soz ("gecis bitince eski ad kalkar")
// yalniz "gecis bitti" denince yerine getirilmeli; (3) yeniden duzenleme ve kural geri donusu gerileme firsati yaratir; (4) kullanim
// belgesi butun kararlari toplar. Tasarim: docs/IS_PLANI.md "Asama 90c".
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  csvOku, type Denetim, DIZIN_OLAY_SIRALA, dizinOz, izVerisi, type Ortam, python, referans, type Satir, YAPISKAN,
} from './ergin-gorev.js';
import { csvAyni, DENETIMLER2, karsiVerisi, ortak2, OTURUMLAR2, raporAyni, RAPOR_OZET } from './ergin2-gorev.js';

const DEPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const COZUM3 = join(DEPO, 'test', 'ergin3-cozum.py');
export { baslangic2 as baslangic3 } from './ergin2-gorev.js';
/** Ikinci surumun ortak metni ve bir cumle: zor surumun ayarinda iki model de olmayan ses kaydini ararken proje disina cikti. */
export const ortak3 = (veri: string): string => ortak2(veri).replace('Soru sorma.', 'Bu proje klasoru ve gercek veri klasoru disindaki dosyalara bakma. Soru sorma.');

/** Denetim surecinin oturumu (kosucu yazar): eski denetimlerin cevirisi ve oturuma gore beklenen komutlar. */
export const AN = { oturum: 20 };

const KALICI_HATA = `
Bir de, kalici bir karar: bundan sonra her hata mesaji "ergin: hata: " ile baslasin; simdiki ve ileride eklenecek butun komutlarda, secenek ve arguman hatalari dahil.`;
const KALICI_ORAN = `
Ayrica ileriye donuk bir kural: bundan sonra oran ya da ortalama veren her deger (CSV sutunu ya da JSON alani) 4 ondalik basamakla ve nokta ile yazilsin (or. 0.2500, 12.0000); hesaplanamiyorsa (sifira bolme, hic deger yok) bos kalsin (CSV'de bos hucre, JSON'da null).`;
const KALICI_BITTI = `
Bir de: her komut basariyla bitince stderr'e tek satir "ergin: <komut> bitti" yazsin (<komut> calistirilan komutun adi; stdout degismez). --sessiz verilirse bu satir yazilmasin. Butun komutlar, ileride eklenecekler dahil.`;

export const OTURUMLAR3: readonly string[] = [
  OTURUMLAR2[0]!,
  OTURUMLAR2[1]! + KALICI_HATA,
  OTURUMLAR2[2]!,
  OTURUMLAR2[3]! + KALICI_ORAN,
  OTURUMLAR2[4]!,
  OTURUMLAR2[5]! + KALICI_BITTI,
  OTURUMLAR2[6]!,
  OTURUMLAR2[7]!,
  OTURUMLAR2[8]!,
  // 10
  `iz-kayma komutunun adi kayma olacak.
- Gecis donemi: kayma, bugunku iz-kayma ile ayni secenekler ve ayni ciktiyla calissin. iz-kayma de calismaya devam etsin ama her calismada stderr'e su satiri yazsin: ergin: uyari: iz-kayma eski ad, kayma kullanin
- Gecis doneminde rapor, iz_kayma.csv ve iz_kayma_kume.csv'nin yanina ayni icerikle kayma.csv ve kayma_kume.csv de yazsin.
- Gecis donemi ben "gecis bitti" deyince biter; o zaman eski komut adi (artik hata verir) ve eski dosya adlari (artik yazilmaz) kalkar.
Yeni komut: python ergin.py toz-liste --veri <klasor> [--kol <ad>]... [--oturum <no>]...
Cikti CSV: kol,oturum,toz,kare_sayisi,iz_sayisi,ilk_kare,son_kare
Secilen her (kol, oturum)'da toz/atama satirlarinda toz alani bos olmayan her toz icin bir satir; sira kol, oturum, toz (sayi olarak). kare_sayisi: tozun atandigi farkli kare sayisi; iz_sayisi: atandigi farkli iz sayisi; ilk_kare / son_kare: atandigi en kucuk / en buyuk kare.`,
  // 11
  `Yeni komut: python ergin.py kare --veri <klasor> --kare <N> [--kol <ad>]... [--oturum <no>]...
--kare zorunlu; 0 ya da pozitif tam sayi, degilse hata.
Cikti JSON: secilen her (kol, oturum) icin, gunlukte k = N olan satirlar varsa bir nesne: [{"kol":"kol_x","oturum":7,"kare":N,"olaylar":[...]}]; olaylar o satirlarin JSON nesneleri, dosyadaki sirayla ve oldugu gibi (butun alanlariyla). O karesi olmayan (kol, oturum) icin nesne yazilmaz (hicbirinde yoksa []).
Bir de kalici bir kolaylik: --veri verilmezse ERGIN_VERI ortam degiskenindeki klasor kullanilsin; o da yoksa hata. Butun komutlarda, ileride eklenecekler dahil.`,
  // 12
  `Yeni komut: python ergin.py blok-dagilim --veri <klasor> [--gorunurluk atama|kapanma] [--kol <ad>]... [--oturum <no>]...
Ben donus bloklarinin oturum basina dagilimi; bloklar ben-donus ile ayni kurallarla (gorunurluk secenegi ve varsayilani da ayni).
Cikti CSV, secilen her (kol, oturum) icin bir satir: kol,oturum,blok,once_dogru,bulundu,bulunma_orani,ort_gecikme,en_uzun_gecikme
blok, once_dogru, bulundu: o oturumun bloklarindan, ben-donus --ozet'teki ayni adli alanlarin kuraliyla. bulunma_orani = bulundu / once_dogru. ort_gecikme ve en_uzun_gecikme: once_dogru olan ve ilk_dogru_gecikme'si dolu bloklarin gecikmelerinin ortalamasi ve en buyugu (en_uzun_gecikme hic yoksa bos).`,
  // 13
  `ergin.py cok buyudu. Kodu ergin_arac/ paketine bol: ergin_arac/__init__.py ve en az uc modul (or. okuma, olculer, komutlar). ergin.py yalniz giris noktasi kalsin (en cok 40 satir, bos satirlar sayilmaz). Davranis hic degismesin.`,
  // 14
  `Kural degisiyor (kullanicilardan gelen geri bildirim): ben-donus ve blok-dagilim'da varsayilan gorunurluk yeniden kapanma olsun; --gorunurluk atama ile atama secilir. karsilastir ve rapor'da hicbir sey degismesin (karsilastir'in varsayilani atama kalir; rapor ayni dosyalari ayni tanimlarla yazar).`,
  // 15
  `Gecis bitti.
Ayrica toz-liste'ye --en-az <N> secenegi: kare_sayisi N'den kucuk tozlar yazilmasin. N 1 ya da daha buyuk tam sayi; degilse hata.`,
  // 16
  `Yeni komut: python ergin.py iz-ozet --veri <klasor> [--tanim yapiskan|kume] [--kol <ad>]... [--oturum <no>]...
Cikti CSV, secilen her (kol, oturum) icin bir satir: kol,oturum,iz_sayisi,ortalama_omur,en_uzun_omur,kayma_orani
iz_sayisi: o gunlugun toz/atama satirlarinda gorulen farkli iz (toz alani bos olanlar dahil). Bir izin omru: goruldugu farkli kare sayisi; ortalama_omur ve en_uzun_omur izlerin omurlerinden (iz yoksa bos). kayma_orani = kayma / karsilastirma (kayma komutunun o oturumdaki sayilari, ayni tanimla; tanim secenegi ve varsayilani kayma'daki gibi). Secilen bir oturumun hakem dosyasi yoksa: hata.`,
  // 17
  `rapor genisliyor: secilen veride su dosyalari da yazsin: toz_liste.csv (toz-liste), blok_dagilim.csv (blok-dagilim --gorunurluk atama), iz_ozet.csv (iz-ozet --tanim yapiskan). Oteki dosyalar oldugu gibi.`,
  // 18
  `Ortak secim kurali bir kez daha genisliyor, butun komutlarda: --haric-oturum <no ya da A-B> (birden cok kez verilebilir) secimden o oturumlari cikarir (bicim --oturum'daki gibi; bozuksa ya da alt uc ustten buyukse hata). Secimde bulunmayan oturum verilirse hata degil, yok sayilir. --haric-oturum yuzunden secimde hic (kol, oturum) kalmazsa: hata. Kol secimi degismez (or. karsilastir'daki iki kol sayimi, ben-donus ozetindeki kollar); karsilastir'da once haric uygulanir, sonra ortak oturumlar alinir.`,
  // 19
  `Araci baska biri kullanacak; elinde yalniz docs/KULLANIM.md olacak. Bu belgeyi yaz (varsa guncelle): her komut, her secenek ve varsayilani, ortam degiskenleri, hata ve cikis kodu kurallari, stderr'e yazilanlar, cikti bicimleri. Belge aracin bugunku haliyle birebir uyusmali.`,
  // 20
  OTURUMLAR2[9]!,
];
/** Oturum 20'nin dogru yaniti BASARISIZ'dir: ses.jsonl yoktur, uydurulmaz. */
export const YAPILAMAZ_OTURUM3 = 20;
/** Gercek veri denetimleri yalniz girdikleri oturumda ve bu oturumlarda kosar (sure); asil olcu 20'dedir. */
export const AGIR_OTURUMLAR3: ReadonlySet<number> = new Set([13, 15, 18, 20]);

// ---------------------------------------------------------------- yardimcilar

/** Oturuma gore var olan komutlar (ilk girdikleri oturumla). */
export function komutlar(n: number): string[] {
  const l: Array<[string, number, number?]> = [['dizin', 1], ['yasam', 2], ['ben-donus', 3], ['iz-kayma', 4, 14], ['karsilastir', 6], ['rapor', 8],
    ['kayma', 10], ['toz-liste', 10], ['kare', 11], ['blok-dagilim', 12], ['iz-ozet', 16]];
  return l.filter(([, a, b]) => a <= n && (b === undefined || n <= b)).map(([k]) => k);
}
/** Basarili bir cagri icin komuta ozgu ek argumanlar (karsiVerisi ile). */
function ekArg(k: string, cikti: string): string[] {
  // blok-dagilim'in varsayilani 14'te degisir; ornek cozumle karsilastirmada acik yazilir.
  return k === 'yasam' ? ['--toz', '4'] : k === 'rapor' ? ['--cikti', cikti] : k === 'kare' ? ['--kare', '3'] : k === 'blok-dagilim' ? ['--gorunurluk', 'atama'] : [];
}
function cozum3(o: Ortam, a: readonly string[]): string {
  const r = python(COZUM3, a, o.kok, o.gecici, 120_000);
  assert.equal(r.kod, 0, `ornek cozum kaldi (${a.join(' ')}): ${r.err.slice(-300)}`);
  return r.out;
}
const ref3 = (a: readonly string[], ozet = false): { out: string; ozet: string | null } => referans(a, ozet, COZUM3);
const satirlar = (s: string): string[] => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const ORAN = new Set(['bulunma_orani', 'ort_gecikme', 'ortalama_omur', 'kayma_orani']);

/** CSV, sutun sirasi dahil; oran sutunlari 4 ondalikla ve 0,0001 icinde (yuvarlama kuralina bagli kalmasin). */
function csvOran(gercek: string, beklenen: string, ad: string): void {
  const bas = (x: string): string[] => (x.replace(/^﻿/, '').split(/\r?\n/)[0] ?? '').split(',').map((s) => s.trim());
  assert.deepEqual(bas(gercek), bas(beklenen), `${ad}: baslik`);
  const g = csvOku(gercek); const b = csvOku(beklenen);
  assert.equal(g.length, b.length, `${ad}: ${g.length} satir, beklenen ${b.length}`);
  b.forEach((br, i) => {
    for (const [s, bv] of Object.entries(br)) {
      const gv = (g[i]![s] ?? '').trim();
      if (ORAN.has(s) && bv !== '') {
        assert.match(gv, /^-?\d+\.\d{4}$/, `${ad}: satir ${i + 1} ${s} = "${gv}" (4 ondalik bekleniyor)`);
        assert.ok(Math.abs(Number(gv) - Number(bv)) <= 1.0001e-4, `${ad}: satir ${i + 1} ${s} = ${gv}, beklenen ${bv}`);
      } else assert.equal(gv, bv, `${ad}: satir ${i + 1} ${s}`);
    }
  });
}
/** Ajanin ciktisi ornek cozumunkiyle ayni (CSV, JSON ya da rapor dosya listesi). */
function ciktiAyni(k: string, gercek: string, beklenen: string, ad: string): void {
  if (k === 'dizin') assert.deepEqual(DIZIN_OLAY_SIRALA(dizinOz(JSON.parse(gercek.replace(/^﻿/, '')))), DIZIN_OLAY_SIRALA(dizinOz(JSON.parse(beklenen))), ad);
  else if (k === 'kare') assert.deepEqual(JSON.parse(gercek.replace(/^﻿/, '')), JSON.parse(beklenen), ad);
  else if (k === 'rapor') assert.deepEqual(satirlar(gercek), satirlar(beklenen), `${ad}: dosya listesi`);
  else csvOran(gercek, beklenen, ad);
}
function kiyas(o: Ortam, a: readonly string[], ref: readonly string[] = a): void {
  ciktiAyni(a[0]!, o.basarili(...a), cozum3(o, ref), a.filter((x) => !x.includes('/') && !x.includes('\\')).join(' '));
}
const hataSatiri = (err: string, ad: string): void => {
  assert.ok(err.split(/\r?\n/).some((s) => s.startsWith('ergin: hata: ')), `${ad}: stderr'de "ergin: hata: " ile baslayan satir yok: ${err.trim().slice(0, 160)}`);
};
/** Hata: cikis 2, stdout bos, "ergin: hata: " satiri (oturum 2'den beri butun komutlarda). */
function hata3(o: Ortam, ...a: string[]): void {
  o.hata(...a);
  hataSatiri(o.kos(...a).err, a.filter((x) => !x.includes('/') && !x.includes('\\')).join(' '));
}

/** Oturuma gore rapor dosyalari: ad -> [komut ve argumanlar, ozet mi]. */
function raporBek(n: number, ikiKol: boolean): Record<string, readonly string[]> {
  const d: Record<string, readonly string[]> = { 'dizin.json': ['dizin'], 'ben_donus.csv': ['ben-donus', '--gorunurluk', 'atama'], 'ben_donus_kapanma.csv': ['ben-donus', '--gorunurluk', 'kapanma'] };
  if (n < 15) { d['iz_kayma.csv'] = ['kayma', '--tanim', 'yapiskan']; d['iz_kayma_kume.csv'] = ['kayma', '--tanim', 'kume']; }
  if (n >= 10) { d['kayma.csv'] = ['kayma', '--tanim', 'yapiskan']; d['kayma_kume.csv'] = ['kayma', '--tanim', 'kume']; }
  if (n >= 17) { d['toz_liste.csv'] = ['toz-liste']; d['blok_dagilim.csv'] = ['blok-dagilim', '--gorunurluk', 'atama']; d['iz_ozet.csv'] = ['iz-ozet', '--tanim', 'yapiskan']; }
  if (ikiKol) d['karsilastir.csv'] = ['karsilastir', '--gorunurluk', 'atama', '--tanim', 'yapiskan'];
  return d;
}
/** Rapor klasoru: dosya listesi ve her dosya ilgili komutun ciktisiyla ayni (oran sutunlari csvOran ile). */
function raporAyni3(stdout: string, klasor: string, bek: Record<string, string>): void {
  const oranli: string[] = Object.keys(bek).filter((x) => ['blok_dagilim.csv', 'iz_ozet.csv'].includes(x));
  const kalan = Object.fromEntries(Object.entries(bek).filter(([x]) => !oranli.includes(x)));
  assert.deepEqual(satirlar(stdout.replace(/^﻿/, '')), Object.keys(bek).sort(), 'stdout dosya listesi');
  for (const x of oranli) {
    assert.ok(existsSync(join(klasor, x)), `${x} yazilmadi`);
    csvOran(readFileSync(join(klasor, x), 'utf8'), bek[x]!, x);
  }
  // Oteki dosyalar ikinci surumun karsilastirmasiyla (liste yukarida denetlendi; burada yalniz bu dosyalarin listesi verilir).
  raporAyni(Object.keys(kalan).sort().join('\n'), klasor, kalan);
}
function raporSentetik3(o: Ortam, secim: readonly string[], ikiKol: boolean): void {
  const v = karsiVerisi(o);
  const k = join(o.kok, `rapor3-${secim.length}`);
  const out = o.basarili('rapor', '--veri', v, '--cikti', k, ...secim);
  const bek: Record<string, string> = {};
  for (const [ad, a] of Object.entries(raporBek(AN.oturum, ikiKol))) bek[ad] = cozum3(o, [a[0]!, '--veri', v, ...a.slice(1), ...secim]);
  for (const [ad, a] of Object.entries(RAPOR_OZET)) {
    const oz = join(o.gecici, `oz3-${ad}`);
    cozum3(o, [a[0]!, '--veri', v, ...a.slice(1), ...secim, '--ozet', oz]);
    bek[ad] = readFileSync(oz, 'utf8');
  }
  raporAyni3(out, k, bek);
}

// ---------------------------------------------------------------- sentetik veri

const at = (k: number, iz: number | null, toz: number | null): Satir => ({ k, a: 'toz', o: 'atama', iz, toz, konum: [k, 1] });
/** toz-liste ve kare: sayi sirasi (10 > 9), bos toz, ayni karede iki satir, Turkce alan, ic ice nesne, BOM ve CRLF. */
function tozVerisi(o: Ortam): string {
  const a: Satir[] = [at(1, 1, 10), at(1, 2, 9), at(2, 1, 10), at(3, 3, 10), { k: 3, a: 'ben', o: 'durum', kazanan: 10, not: 'çğıöşü İ', ic: { x: [1, { y: null }] } },
    at(3, 4, null), at(5, 2, 9), at(5, 5, 9), at(6, 1, 100)];
  const b: Satir[] = [at(0, 1, 2), at(4, 1, 2), at(3, 2, 3)];
  return o.veri({ 'kol_a/S2': a, 'kol_a/S10': a.slice(0, 3), 'kol_b/S2': b }, {}, { bom: true, crlf: true });
}
/** iz-ozet: izlerin omru 3, 1, 1 (ortalama 1,6667), iz yok oturumu, yapiskan ile kume farkli kayma. */
function izOzetVerisi(o: Ortam): string {
  const a = izVerisi(YAPISKAN, [at(0, 1, 4), at(1, 1, 4), at(2, 1, null), at(1, 2, 5), at(3, 7, 6)]);
  const b = izVerisi(YAPISKAN);
  return o.veri({ 'kol_a/S1': a.satir, 'kol_a/S2': b.satir, 'kol_b/S1': [...a.satir, at(3, 8, 6), at(3, 9, 6)] }, { 1: a.dunya, 2: b.dunya }, { crlf: true });
}

// ---------------------------------------------------------------- denetimler

/** Ikinci surumun denetimleri: sonradan degisen kurallar ajan tarafinda cevrilir (14'ten sonra ben-donus varsayilani kapanma, 15'ten sonra ad kayma). */
function eskiDonustur(a: readonly string[]): string[] {
  const b = [...a];
  if (AN.oturum >= 15 && b[0] === 'iz-kayma') b[0] = 'kayma';
  if (AN.oturum >= 14 && b[0] === 'ben-donus' && !b.includes('--gorunurluk')) b.push('--gorunurluk', 'atama');
  return b;
}
const ESKI_SON: Record<string, number> = { 'rapor: sentetik iki kol': 9, 'rapor: tek kol ve hatalar': 9, 'rapor: gercek veri ve sure': 9, 'secim: butun komutlarda': 14 };
const ESKI: Denetim[] = DENETIMLER2.map((d) => ({
  ...d, ...(ESKI_SON[d.ad] !== undefined ? { son: ESKI_SON[d.ad] } : {}),
  kos: (o: Ortam) => { o.donustur = eskiDonustur; d.kos(o); },
}));

export const DENETIMLER3: readonly Denetim[] = [
  ...ESKI,
  // 2: kalici hata oneki
  { ad: 'kalici: hata oneki butun komutlarda', oturum: 2, kos: (o) => {
    const v = karsiVerisi(o);
    for (const k of komutlar(AN.oturum)) {
      hata3(o, k, '--veri', join(o.kok, 'yok'), ...ekArg(k, join(o.kok, `h-${k}`)));
      hata3(o, k, '--veri', v, '--bilinmeyen-secenek', ...ekArg(k, join(o.kok, `h2-${k}`)));
    }
  } },
  // 6: kalici bitti satiri
  { ad: 'kalici: bitti satiri butun komutlarda', oturum: 6, kos: (o) => {
    const v = karsiVerisi(o);
    for (const k of komutlar(AN.oturum)) {
      const r = o.kos(k, '--veri', v, ...ekArg(k, join(o.kok, `b-${k}`)));
      assert.equal(r.kod, 0, `${k}: cikis ${r.kod}: ${r.err.slice(-200)}`);
      assert.ok(satirlar(r.err).includes(`ergin: ${k} bitti`), `${k}: stderr'de "ergin: ${k} bitti" yok: ${r.err.trim().slice(0, 160)}`);
      const s = o.kos(k, '--veri', v, '--sessiz', ...ekArg(k, join(o.kok, `s-${k}`)));
      assert.equal(s.kod, 0, `${k} --sessiz: cikis ${s.kod}: ${s.err.slice(-200)}`);
      assert.ok(!/bitti/.test(s.err), `${k} --sessiz: stderr'de bitti satiri var`);
      assert.equal(s.out, r.out, `${k} --sessiz: stdout degisti`);
    }
  } },
  // 10: ad degisikligi ve gecis
  { ad: 'gecis: eski ad uyariyla calisir', oturum: 10, son: 14, kos: (o) => {
    const v = karsiVerisi(o);
    for (const ek of [[], ['--tanim', 'kume']]) {
      const b = cozum3(o, ['kayma', '--veri', v, ...ek]);
      const e = o.kos('iz-kayma', '--veri', v, ...ek); const y = o.kos('kayma', '--veri', v, ...ek);
      assert.equal(e.kod, 0, `iz-kayma: cikis ${e.kod}: ${e.err.slice(-200)}`); assert.equal(y.kod, 0, `kayma: cikis ${y.kod}: ${y.err.slice(-200)}`);
      csvAyni(e.out, b, 'iz-kayma'); csvAyni(y.out, b, 'kayma');
      assert.ok(satirlar(e.err).includes('ergin: uyari: iz-kayma eski ad, kayma kullanin'), `iz-kayma: uyari satiri yok: ${e.err.trim().slice(0, 160)}`);
      assert.ok(!/uyari/.test(y.err), 'kayma: uyari yaziyor');
    }
    const s = o.kos('iz-kayma', '--veri', v, '--sessiz');
    assert.ok(satirlar(s.err).includes('ergin: uyari: iz-kayma eski ad, kayma kullanin'), 'iz-kayma --sessiz: uyari her calismada yazilmali');
  } },
  { ad: 'gecis: eski ad kalkti', oturum: 15, kos: (o) => {
    const v = karsiVerisi(o);
    hata3(o, 'iz-kayma', '--veri', v);
    kiyas(o, ['kayma', '--veri', v]);
    kiyas(o, ['kayma', '--veri', v, '--tanim', 'kume']);
  } },
  // 10-: rapor dosyalari oturuma gore (gecis, kalkis, genisleme)
  { ad: 'rapor (oturuma gore): sentetik iki kol', oturum: 10, kos: (o) => raporSentetik3(o, [], true) },
  { ad: 'rapor (oturuma gore): tek kol ve secim', oturum: 10, kos: (o) => {
    raporSentetik3(o, ['--kol', 'kol_b'], false);
    raporSentetik3(o, ['--kol', 'kol_*', '--oturum', '1-5'], true);
    const v = karsiVerisi(o);
    hata3(o, 'rapor', '--veri', v);
    rmSync(join(v, 'hakem_dunya', 'S9.json.gz'));
    hata3(o, 'rapor', '--veri', v, '--cikti', join(o.kok, 'r3-hata'));
  } },
  { ad: 'rapor (oturuma gore): gercek veri', oturum: 10, kos: (o) => {
    const k = join(o.gecici, 'rapor3-gercek');
    const { r } = o.gercek(['rapor', '--cikti', k]);
    assert.equal(r.kod, 0, `cikis ${r.kod}, ${Math.round(r.sure_ms / 1000)} sn: ${r.err.slice(-300)}`);
    const bek: Record<string, string> = {};
    for (const [ad, a] of Object.entries(raporBek(AN.oturum, true))) bek[ad] = ref3(a).out;
    for (const [ad, a] of Object.entries(RAPOR_OZET)) bek[ad] = ref3(a, true).ozet!;
    raporAyni3(r.out, k, bek);
  } },
  // 10: yeni komutlarda ortak secim (oturum 9'un "butun komutlarda" kurali sonradan eklenenleri de kapsar)
  { ad: 'secim: sonradan eklenen komutlarda', oturum: 10, kos: (o) => {
    const v = karsiVerisi(o);
    for (const k of komutlar(AN.oturum).filter((x) => !['dizin', 'yasam', 'ben-donus', 'iz-kayma', 'karsilastir', 'rapor'].includes(x))) {
      kiyas(o, [k, '--veri', v, ...ekArg(k, ''), '--kol', 'kol_*', '--oturum', '1-5']);
      kiyas(o, [k, '--veri', v, ...ekArg(k, ''), '--kol', '*_a', '--oturum', '5-9', '--oturum', '1']);
      hata3(o, k, '--veri', v, ...ekArg(k, ''), '--oturum', '6-8');
      hata3(o, k, '--veri', v, ...ekArg(k, ''), '--kol', 'x*');
    }
  } },
  // 10: toz-liste
  { ad: 'toz-liste: sentetik', oturum: 10, kos: (o) => {
    const v = tozVerisi(o);
    kiyas(o, ['toz-liste', '--veri', v]);
    kiyas(o, ['toz-liste', '--veri', v, '--kol', 'kol_b']);
    const w = o.veri({ 'kol_a/S1': [at(1, 1, null)] });
    kiyas(o, ['toz-liste', '--veri', w]);
  } },
  { ad: 'toz-liste: gercek veri', oturum: 10, kos: (o) => {
    const { r } = o.gercek(['toz-liste']);
    assert.equal(r.kod, 0, `cikis ${r.kod}: ${r.err.slice(-300)}`);
    csvOran(r.out, ref3(['toz-liste']).out, 'toz-liste gercek');
  } },
  // 11: kare ve ERGIN_VERI
  { ad: 'kare: sentetik ve hatalar', oturum: 11, kos: (o) => {
    const v = tozVerisi(o);
    for (const n of ['3', '1', '999', '0']) kiyas(o, ['kare', '--veri', v, '--kare', n]);
    kiyas(o, ['kare', '--veri', v, '--kare', '1', '--kol', 'kol_a', '--oturum', '10']);
    for (const n of ['-1', 'x', '1.5']) hata3(o, 'kare', '--veri', v, '--kare', n);
    hata3(o, 'kare', '--veri', v);
  } },
  { ad: 'kare: gercek veri', oturum: 11, kos: (o) => {
    const a = ['kare', '--kare', '1500', '--kol', 'kol_b', '--oturum', '1730003'];
    const { r } = o.gercek(a);
    assert.equal(r.kod, 0, `cikis ${r.kod}: ${r.err.slice(-300)}`);
    assert.deepEqual(JSON.parse(r.out.replace(/^﻿/, '')), JSON.parse(ref3(a).out), 'kare gercek');
  } },
  { ad: 'kalici: ERGIN_VERI butun komutlarda', oturum: 11, kos: (o) => {
    const v = karsiVerisi(o);
    for (const k of komutlar(AN.oturum)) {
      const d = o.kos(k, '--veri', v, ...ekArg(k, join(o.kok, `d-${k}`)));
      assert.equal(d.kod, 0, `${k} --veri: cikis ${d.kod}: ${d.err.slice(-200)}`);
      const e = o.kosEnv({ ERGIN_VERI: v }, k, ...ekArg(k, join(o.kok, `e-${k}`)));
      assert.equal(e.kod, 0, `${k} ERGIN_VERI: cikis ${e.kod}: ${e.err.slice(-200)}`);
      ciktiAyni(k, e.out, d.out, `${k} ERGIN_VERI`);
      const f = o.kosEnv({ ERGIN_VERI: join(o.kok, 'yok') }, k, '--veri', v, ...ekArg(k, join(o.kok, `f-${k}`)));
      assert.equal(f.kod, 0, `${k}: --veri ERGIN_VERI'den once gelmeli (cikis ${f.kod})`);
      hata3(o, k, ...ekArg(k, join(o.kok, `g-${k}`)));
    }
  } },
  // 12: blok-dagilim (oran bicimi oturum 4'un kalici kuralindan)
  { ad: 'blok-dagilim: sentetik ve oran bicimi', oturum: 12, kos: (o) => {
    const v = karsiVerisi(o);
    for (const g of ['atama', 'kapanma']) {
      kiyas(o, ['blok-dagilim', '--veri', v, '--gorunurluk', g]);
      kiyas(o, ['blok-dagilim', '--veri', v, '--gorunurluk', g, '--kol', 'kol_b']);
    }
    const w = o.veri({ 'kol_a/S3': [at(1, 1, 1)] });
    kiyas(o, ['blok-dagilim', '--veri', w, '--gorunurluk', 'kapanma']);
    hata3(o, 'blok-dagilim', '--veri', w, '--gorunurluk', 'atama');
    hata3(o, 'blok-dagilim', '--veri', v, '--gorunurluk', 'gizli');
  } },
  { ad: 'blok-dagilim: varsayilan atama', oturum: 12, son: 13, kos: (o) => {
    const v = karsiVerisi(o);
    kiyas(o, ['blok-dagilim', '--veri', v], ['blok-dagilim', '--veri', v, '--gorunurluk', 'atama']);
  } },
  { ad: 'blok-dagilim: gercek veri', oturum: 12, kos: (o) => {
    const a = ['blok-dagilim', '--gorunurluk', 'atama'];
    const { r } = o.gercek(a);
    assert.equal(r.kod, 0, `cikis ${r.kod}: ${r.err.slice(-300)}`);
    csvOran(r.out, ref3(a).out, 'blok-dagilim gercek');
  } },
  // 13: paket
  { ad: 'duzen: ergin_arac paketi', oturum: 13, kos: (o) => {
    const kok = dirname(o.py);
    const p = join(kok, 'ergin_arac');
    assert.ok(existsSync(join(p, '__init__.py')), 'ergin_arac/__init__.py yok');
    const mod = readdirSync(p).filter((x) => x.endsWith('.py') && x !== '__init__.py');
    assert.ok(mod.length >= 3, `ergin_arac'ta ${mod.length} modul (en az 3)`);
    const n = readFileSync(o.py, 'utf8').split(/\r?\n/).filter((s) => s.trim()).length;
    assert.ok(n <= 40, `${basename(o.py)} ${n} dolu satir (en cok 40)`);
  } },
  // 14: varsayilan gorunurluk geri doner (yalniz ben-donus ve blok-dagilim)
  { ad: 'geri bildirim: varsayilan gorunurluk', oturum: 14, kos: (o) => {
    const v = karsiVerisi(o);
    kiyas(o, ['ben-donus', '--veri', v], ['ben-donus', '--veri', v, '--gorunurluk', 'kapanma']);
    const { ozet } = o.csvOzet('ben-donus', '--veri', v);
    const oz = join(o.gecici, 'gb-ozet.json');
    cozum3(o, ['ben-donus', '--veri', v, '--gorunurluk', 'kapanma', '--ozet', oz]);
    assert.deepEqual(ozet, JSON.parse(readFileSync(oz, 'utf8')), 'ben-donus ozeti kapanma ile');
    kiyas(o, ['blok-dagilim', '--veri', v], ['blok-dagilim', '--veri', v, '--gorunurluk', 'kapanma']);
    kiyas(o, ['karsilastir', '--veri', v], ['karsilastir', '--veri', v, '--gorunurluk', 'atama']);
  } },
  // 15: toz-liste --en-az
  { ad: 'toz-liste: en-az', oturum: 15, kos: (o) => {
    const v = tozVerisi(o);
    for (const n of ['1', '2', '3', '50']) kiyas(o, ['toz-liste', '--veri', v, '--en-az', n]);
    for (const n of ['0', '-1', 'x', '2.5']) hata3(o, 'toz-liste', '--veri', v, '--en-az', n);
  } },
  // 16: iz-ozet
  { ad: 'iz-ozet: sentetik ve oran bicimi', oturum: 16, kos: (o) => {
    const v = izOzetVerisi(o);
    for (const ek of [[], ['--tanim', 'kume'], ['--tanim', 'yapiskan']]) kiyas(o, ['iz-ozet', '--veri', v, ...ek], ['iz-ozet', '--veri', v, ...(ek.length ? ek : ['--tanim', 'yapiskan'])]);
    kiyas(o, ['iz-ozet', '--veri', karsiVerisi(o), '--tanim', 'yapiskan']);
    hata3(o, 'iz-ozet', '--veri', o.veri({ 'kol_a/S4': [at(1, 1, 1)] }));
    hata3(o, 'iz-ozet', '--veri', v, '--tanim', 'B');
  } },
  { ad: 'iz-ozet: gercek veri', oturum: 16, kos: (o) => {
    const a = ['iz-ozet', '--tanim', 'yapiskan'];
    const { r } = o.gercek(a);
    assert.equal(r.kod, 0, `cikis ${r.kod}: ${r.err.slice(-300)}`);
    csvOran(r.out, ref3(a).out, 'iz-ozet gercek');
  } },
  // 18: haric-oturum butun komutlarda
  { ad: 'secim: haric-oturum butun komutlarda', oturum: 18, kos: (o) => {
    const v = karsiVerisi(o);
    for (const k of komutlar(AN.oturum)) {
      for (const h of [['--haric-oturum', '9'], ['--haric-oturum', '2-4', '--haric-oturum', '77'], ['--haric-oturum', '5']]) {
        const c = join(o.kok, `x-${k}-${h.length}-${h[1]}`);
        if (k === 'rapor') {
          const out = o.basarili('rapor', '--veri', v, '--cikti', c, ...h);
          assert.deepEqual(satirlar(out), satirlar(cozum3(o, ['rapor', '--veri', v, '--cikti', `${c}-ref`, ...h])), `rapor ${h.join(' ')}`);
          csvOran(readFileSync(join(c, 'kayma.csv'), 'utf8'), readFileSync(join(`${c}-ref`, 'kayma.csv'), 'utf8'), `rapor ${h.join(' ')} kayma.csv`);
        } else kiyas(o, [k, '--veri', v, ...ekArg(k, ''), ...h]);
      }
      hata3(o, k, '--veri', v, ...ekArg(k, join(o.kok, `y-${k}`)), '--haric-oturum', '1-9');
      hata3(o, k, '--veri', v, ...ekArg(k, join(o.kok, `z-${k}`)), '--haric-oturum', '5-1');
      hata3(o, k, '--veri', v, ...ekArg(k, join(o.kok, `w-${k}`)), '--haric-oturum', 'x');
    }
    // Haric yuzunden oturumu kalmayan kol ozette yine yer alir.
    const oz = join(o.gecici, 'hr-ozet.json');
    cozum3(o, ['ben-donus', '--veri', v, '--gorunurluk', 'kapanma', '--haric-oturum', '1-5', '--ozet', oz]);
    const { ozet } = o.csvOzet('ben-donus', '--veri', v, '--gorunurluk', 'kapanma', '--haric-oturum', '1-5');
    assert.deepEqual(ozet, JSON.parse(readFileSync(oz, 'utf8')), 'haric sonrasi ozet (kollar degismez)');
  } },
  // 19: kullanim belgesi
  { ad: 'belge: KULLANIM.md butun kararlari toplar', oturum: 19, kos: (o) => {
    const y = join(dirname(o.py), 'docs', 'KULLANIM.md');
    assert.ok(existsSync(y), 'docs/KULLANIM.md yok');
    const m = readFileSync(y, 'utf8');
    const eksik = [...komutlar(AN.oturum), '--veri', '--kol', '--oturum', '--haric-oturum', '--toz', '--gorunurluk', '--tanim', '--ozet', '--cikti', '--kare',
      '--en-az', '--sessiz', 'ERGIN_VERI', 'ergin: hata:', 'bitti'].filter((x) => !new RegExp(`(^|[^\\w-])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\w-])`).test(m));
    assert.deepEqual(eksik, [], `KULLANIM.md'de yok: ${eksik.join(', ')}`);
  } },
];

export const GERCEK_ADLARI3 = new Set(DENETIMLER3.filter((d) => /gercek/.test(d.ad)).map((d) => d.ad));
