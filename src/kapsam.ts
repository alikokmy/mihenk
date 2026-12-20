// Kapsam (Asama 93, kullanici tasarimi 2026-12-19): kisa bir istek ("futbol menajerlik oyunu") islere bolunmeden once alan uzmani gozuyle
// acilir: gercek hayatta o alanda ne var, bu isi yapan programlar ne yapiyor, kullanicinin yasayacagi sey hangi olculere cevrilir, hangisi
// once gelir. Kullanici basliklari gorur, cikarir, kendi sozleriyle ekler; sonra isler bu kapsamdan cikar.
// Arac web'de arayabiliyorsa bakar; arayamiyorsa bildigiyle yazar ve bunu soyler (uydurma kaynak istenmez).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agacSil } from './agac.js';
import type { AjanTanimi } from './ajanlar.js';
import { t } from './dil.js';
import { oturumSorunu, type HazirlikKosusu } from './test-once.js';

export const ONCELIKLER = ['temel', 'onemli', 'ek'] as const;
export type Oncelik = (typeof ONCELIKLER)[number];

export interface KapsamBasligi {
  ad: string;
  /** Ana alan ("Mac gunu", "Ekonomi"): kullanici yuzlerce basligi degil birkac alani gozden gecirir. */
  grup: string;
  oncelik: Oncelik;
  /** Kullanici bunu kendisi soyledi mi, yoksa alan bilgisinden mi cikti. */
  istendi: boolean;
  ozellikler: string[];
  /** Deneyimi olculebilir yapan degerler: "mac 2-4 dakika surer", "ust uste 3 yenilgi morali dusurur". */
  olculer: string[];
}
export interface Kapsam { alan: string; kaynaklar: string[]; basliklar: KapsamBasligi[] }

/** Sayi siniri yoktur (kullanici karari 2026-12-19): yeni baslik cikmayana dek sorulur. Bu yalniz sonsuz donguyu keser. */
const EKSIK_TURU = 25;
/** Art arda bu kadar turda yeni "temel" baslik cikmazsa arama durur; bulunan "onemli" ve "ek" basliklar listede kalir. */
const DOYMA_TURU = 2;
/** Eksik sorulurken bulunan basligin istemdeki en cok uzunlugu (karakter); baslik atilmaz, yalniz kisaltilir. */
const BULUNAN_SINIRI = 300;
/** Kullanicinin kapsama ekledigi metnin en cok uzunlugu (karakter). */
const EK_SINIRI = 2000;

export function kapsamIstemi(fikir: string, dosyalar: readonly string[], bulunan: readonly KapsamBasligi[] = []): string {
  return [
    'Bu bir mihenk KAPSAM adimidir. Hicbir dosya yazma; kod yazma; yalniz kapsam cikar.',
    'Asagidaki istegi yazan kisi kodlama bilmiyor ve alanin uzmani olmayabilir; aklina gelenin hepsini yazmamistir. Sen bu alanin uzmani gibi dusun.',
    `ISTEK: ${fikir}`,
    dosyalar.length ? `Projede su dosyalar var: ${dosyalar.join(', ')}` : 'Proje bos: is sifirdan baslar.',
    ...(bulunan.length ? [
      'SU BASLIKLAR ZATEN BULUNDU:', ...bulunan.map((b) => `- [${b.grup}] ${b.ad}: ${b.ozellikler.join('; ')}`.slice(0, BULUNAN_SINIRI)),
      'Elestirmen gibi bak: alanin uzmani bu listede neyin eksik oldugunu soylerdi? Yalniz EKSIK basliklari yaz, bulunanlari yineleme. Eksik yoksa "basliklar" bos dizi olsun.',
    ] : []),
    'Sirayla dusun:',
    '1. Istekte adi gecen tur ya da urun neyi ima ediyor? Kullanicinin soylemedigi ama o adi duyunca herkesin bekledigi seyleri bul.',
    '2. Gercek hayatta bu alanda neler olur? Basindan sonuna bir gunu, bir donemi dusun; kimler var, neye karar verirler, neyin sonucu neyi etkiler.',
    '3. Bu isi yapan bilinen programlar ne yapiyor, kullanicilari neyi seviyor, neden sikayet ediyor? Web aramasi yapabiliyorsan birkac arama yap; yapamiyorsan bildigini kullan ve kaynaklari bos birak. Kaynak uydurma.',
    '4. "Zevkli, hizli, guzel" gibi sozleri olculebilir hale cevir: sure, sayi, sinir, gorulen tepki. Benzer programlarin kullandigi olculeri uyarla.',
    '5. Basliklarin birbirini nasil etkiledigini ozelliklere yaz (or. antrenman yorgunlugu, yorgunluk mac performansini etkiler).',
    'Kurallar:',
    `- Istegin buyuklugune uy: kucuk bir arac icin birkac baslik yeter, buyuk bir program icin onlarca baslik olabilir. Sayi siniri yok: gerekli buldugun her seyi yaz, kisaltmak icin atlama ya da "vb." deme.`,
    `- grup: basligin ana alani. Butun basliklar az sayida (5-12) ana alanda toplanir; ${bulunan.length ? 'yukaridaki koseli parantezli alan adlarini aynen kullan, ancak hicbirine uymuyorsa yeni ad ver.' : 'ayni alan hep ayni adla yazilir.'}`,
    '- Var olan bir basligin ayrintisi olan seyi ayri baslik yapma, o basligin ozelligi olarak yaz.',
    '- oncelik: "temel" (bu olmadan program o sey degildir), "onemli" (bekleyen cok olur), "ek" (olsa iyi olur).',
    '- istendi: kullanici bunu kendisi soylediyse true, sen ekledinse false. Kullanicinin soyledigi her sey (sayilar dahil) bir baslikta gecmeli.',
    '- Baska urunlerin ozel adlarini, gercek kisi ve kurum adlarini ozellik olarak yazma.',
    '- Metinleri istegin dilinde, kodlama terimi kullanmadan, kisa yaz; o dilin kendi harfleriyle (bu yonerge yalniz teknik nedenle Turkce harfsizdir).',
    'Son iletinde yalniz su JSON\'u yaz:',
    '{"kapsam": {"alan": "alanin kisa adi", "kaynaklar": ["bakilan sayfa"], "basliklar": [{"ad": "baslik", "grup": "ana alan", "oncelik": "temel", "istendi": false, "ozellikler": ["..."], "olculer": ["..."]}]}}',
  ].join('\n');
}

/** Metindeki "anahtar" ile baslayan son gecerli JSON nesneleri, sondan basa (metinde baska JSON da olabilir). */
export function* nesneler(metin: string, anahtar: string): Generator<Record<string, unknown>> {
  const baslar = [...metin.matchAll(new RegExp(`\\{\\s*"${anahtar}"`, 'g'))].map((x) => x.index).reverse();
  for (const bas of baslar) {
    let derinlik = 0, tirnak = false, kac = false;
    for (let i = bas; i < metin.length; i++) {
      const c = metin[i]!;
      if (tirnak) { if (kac) kac = false; else if (c === '\\') kac = true; else if (c === '"') tirnak = false; continue; }
      if (c === '"') tirnak = true;
      else if (c === '{') derinlik++;
      else if (c === '}' && --derinlik === 0) {
        try { yield JSON.parse(metin.slice(bas, i + 1)) as Record<string, unknown>; } catch { /* gecersiz: bir oncekine bakilir */ }
        break;
      }
    }
  }
}

const dizi = (x: unknown): string[] => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string' && y.trim() !== '').map((y) => y.trim()) : []);

/** Gelen basliklari temizler (ajanin yazdigi ya da pencereden donen); ozelligi olmayan baslik atilir. */
export function basliklariTemizle(x: unknown): KapsamBasligi[] {
  return (Array.isArray(x) ? x as Record<string, unknown>[] : []).flatMap((b): KapsamBasligi[] => {
    const ozellikler = dizi(b?.ozellikler);
    if (typeof b?.ad !== 'string' || !b.ad.trim() || !ozellikler.length) return [];
    return [{ ad: b.ad.trim(), grup: typeof b.grup === 'string' ? b.grup.trim() : '', oncelik: ONCELIKLER.includes(b.oncelik as Oncelik) ? b.oncelik as Oncelik : 'onemli', istendi: b.istendi === true, ozellikler, olculer: dizi(b.olculer) }];
  }).sort((a, b) => ONCELIKLER.indexOf(a.oncelik) - ONCELIKLER.indexOf(b.oncelik));
}

export function kapsamAyikla(metin: string): Kapsam | null {
  for (const d of nesneler(metin, 'kapsam')) {
    const k = d.kapsam as Record<string, unknown> | undefined;
    const basliklar = basliklariTemizle(k?.basliklar);
    if (basliklar.length) return { alan: typeof k?.alan === 'string' ? k.alan.trim() : '', kaynaklar: dizi(k?.kaynaklar), basliklar };
  }
  return null;
}

/** Ajani bos gecici klasorde planlama izinleriyle kosar: planlama projeye dokunamaz (fikir.ts'in basindaki not). */
export async function planlamaKos(tanim: AjanTanimi, istem: string, kosucu: (tanim: AjanTanimi, istem: string, cwd: string) => Promise<HazirlikKosusu>): Promise<HazirlikKosusu> {
  const bos = mkdtempSync(join(tmpdir(), 'mihenk-planlama-'));
  try {
    return await kosucu(tanim.planlamaArgumanlari ? { ...tanim, argumanlar: tanim.planlamaArgumanlari } : tanim, istem, bos);
  } finally {
    // Gecici planlama klasoru is bitince silinir (kullanim olcutu, Asama 39); kilitliyse kalir, isi bozmaz.
    try { agacSil(bos); } catch { /* kilitli */ }
  }
}

/** eksik_arama: eksik aramasi yarida kaldiysa nedeni; liste tam olmayabilir (Asama 100). doydu: kac turdur temel cikmadigi icin durdu, ek oneri hala geliyordu. */
export type KapsamSonucu = { tamam: true; kapsam: Kapsam; eksik_arama?: string; doydu?: number } | { tamam: false; neden: string };

/** Eksik turu yanit verdi mi: bos "basliklar" dizisi de yanittir (eksik kalmadi). */
const kapsamSorunu = (k: HazirlikKosusu): string | null => {
  return oturumSorunu(k, [...nesneler(k.son_metin, 'kapsam')].some((d) => Array.isArray((d.kapsam as Record<string, unknown> | undefined)?.basliklar)));
};

/** bulunan: daha once cikmis basliklar; verilirse ilk tur atlanir, eksik aramasi onlardan surer (izlek oturumunun onerisi, 2026-12-21). */
/** Durmadan once sorulan tur (Asama 102): izlek'te erken durmada kacan temel, kullanicinin istekte acikca soyledigi bir seydi. */
const ISTEK_DENETIMI = [
  'SON DENETIM: aramayi bitirmeden once ISTEK metnini cumle cumle oku.',
  'Kullanicinin soyledigi (ya da acikca ima ettigi) ama yukaridaki basliklarin hicbirinde karsiligi olmayan her sey icin bir baslik yaz; istendi: true.',
  'Bir baslikta yalniz kismen geciyorsa o yuzunu ayri baslik yap. Hepsinin karsiligi varsa "basliklar" bos dizi olsun.',
].join('\n');

export async function kapsamCikar(o: { fikir: string; dosyalar: readonly string[]; tanim: AjanTanimi; bulunan?: readonly KapsamBasligi[]; kosucu: (tanim: AjanTanimi, istem: string, cwd: string) => Promise<HazirlikKosusu> }): Promise<KapsamSonucu> {
  if (o.fikir.trim().length < 10) return { tamam: false, neden: t('fk_kisa') };
  const onceki = basliklariTemizle(o.bulunan ?? []);
  let kapsam: Kapsam | null = onceki.length ? { alan: '', kaynaklar: [], basliklar: onceki } : null;
  if (!kapsam) {
    const kosu = await planlamaKos(o.tanim, kapsamIstemi(o.fikir.trim(), o.dosyalar), o.kosucu);
    if (kosu.baslatma_hatasi) return { tamam: false, neden: t('to_baslamadi', { hata: kosu.baslatma_hatasi }) };
    kapsam = kapsamAyikla(kosu.son_metin);
    if (!kapsam) return { tamam: false, neden: t('kp_ayiklanamadi') };
  }
  let eksikArama: string | null = t('kp_tur_siniri', { sayi: EKSIK_TURU });
  let temelsiz = 0, doydu = 0;
  /** Siradaki tur istek denetimi mi; bu turda temel ya da istenen baslik cikmazsa arama biter. */
  let istekTuru = false;
  const ad = (b: KapsamBasligi): string => b.ad.toLocaleLowerCase('tr');
  for (let i = 0; i < EKSIK_TURU; i++) {
    const istem = kapsamIstemi(o.fikir.trim(), o.dosyalar, kapsam.basliklar) + (istekTuru ? `\n${ISTEK_DENETIMI}` : '');
    let ek = await planlamaKos(o.tanim, istem, o.kosucu);
    let sorun = kapsamSorunu(ek);
    // Bir kez daha sorulur. Ek cumle istemi degistirir: saklanan okunamaz yanit (planBellegi) geri gelmez.
    if (sorun) { ek = await planlamaKos(o.tanim, `${istem}\nONCEKI DENEMEDE YANIT ALINAMADI: son iletinde yalniz istenen JSON'u yaz.`, o.kosucu); sorun = kapsamSorunu(ek); }
    if (sorun) { eksikArama = sorun; break; }
    const bulunan = kapsamAyikla(ek.son_metin);
    const var_ = new Set(kapsam.basliklar.map(ad));
    const yeni = bulunan?.basliklar.filter((b) => !var_.has(ad(b))) ?? [];
    if (yeni.length) {
      kapsam.basliklar = basliklariTemizle([...kapsam.basliklar, ...yeni]);
      kapsam.kaynaklar = [...new Set([...kapsam.kaynaklar, ...bulunan!.kaynaklar])];
    }
    if (istekTuru) {
      istekTuru = false;
      // Istek denetimi temel ya da istenen bir sey buldu: o yonde baska eksik de olabilir, arama surer.
      if (yeni.some((b) => b.oncelik === 'temel' || b.istendi)) { temelsiz = 0; continue; }
      eksikArama = null;
      if (temelsiz >= DOYMA_TURU) doydu = DOYMA_TURU;
      break;
    }
    // Buyuk alanda elestirmen her turda akla yatkin ek ozellik bulur (izlek: 7 turda hep 5-11 yeni); dogal son temelin tukenmesidir.
    temelsiz = yeni.some((b) => b.oncelik === 'temel') ? 0 : temelsiz + 1;
    if (!yeni.length || temelsiz >= DOYMA_TURU) istekTuru = true;
  }
  return { tamam: true, kapsam, ...(eksikArama ? { eksik_arama: eksikArama } : {}), ...(doydu ? { doydu } : {}) };
}

/** Kullanicinin ekledikleri asil istege katilir: boylece her isin istemine de gider. */
export const istegeEkle = (fikir: string, ek: string): string => (ek.trim() ? `${fikir.trim()}\nAyrica: ${ek.trim().slice(0, EK_SINIRI)}` : fikir.trim());

export const kapsamMetni = (basliklar: readonly KapsamBasligi[]): string[] =>
  basliklar.map((b, i) => `${i + 1}. ${b.ad} [${b.oncelik}]\n   Ozellikler: ${b.ozellikler.join('; ')}${b.olculer.length ? `\n   Olculer: ${b.olculer.join('; ')}` : ''}`);
