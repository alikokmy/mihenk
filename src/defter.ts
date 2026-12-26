// Defter cekirdegi: is kaydi ve durum makinesi. Kurallari metin degil bu dosya ve veritabani tetikleyicileri zorlar (Ilke 1).
//   - kayit acilmadan is baslamaz: kaydi olmayan ise kanit, karar, hukum yazilmaz;
//   - kaniti ajan beyan etmez: hukum_ver dogrulama komutunu burada kosar, sonucu kendisi yazar;
//   - dogrulama gecmeden is "gecti" diye kapanmaz; kapanan is degismez.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { atlananTestSayisi, gectiMi, ilkHataSatiri, komutuCalistir, komutuCoz, utf8Mi, VARSAYILAN_IZINLI } from './dogrulama.js';
import type { SampiyonDegisimi, SampiyonKaydi } from './sampiyon.js';
import { kurcalamaFarki, TEST_DOSYASI, testOzeti, type TestDosyasi } from './bekci.js';
import { degisenDosyalar, esdegerlikFarki, eskiKoddaKos, suAnkiCommit, kodDegisikligi, testAdiGeciyor } from './ters.js';
import { fotografCek, fotograflariBuda, geriAlinanIsler, nesneOku } from './geri.js';
import { ayarlariOku as ozellikleriOku } from './ayar.js';
import { projeYolu } from './proje-yolu.js';
import { sonradanHesapla, type SonradanGirdi, type SonradanSonuc } from './sonradan.js';
import { Ret } from './hata.js';
import { Log } from './log.js';
import { kisalt } from './sinir.js';
import { agacOzeti } from './arka-plan.js';

/** Dogrulama komutunun varsayilan ve en buyuk zaman asimi (saniye; mihenk.json ve is ezer, en buyugu asamaz). */
export const DOGRULAMA_ZAMAN_ASIMI_SN = 120;
/** Arka plan kosusu kalirken kod degistiyse kanitin basina yazilan not (Asama 83). */
export const AGAC_DEGISTI_NOTU = '[supheli: kod kosu sirasinda degisti; bu kalis kosu sirasindaki degisiklikten olabilir, kodun kendisine ait olmayabilir. Kod duragan iken yeniden kosun.]';
/** Eski kodda kosu (Asama 85) yalniz dogrulamasi bundan kisa surmus islerde yapilir: "gecti"nin maliyeti en fazla bu kadar artar. */
export const TERS_DENETIM_SURE_SINIRI_SN = 300;
export const EN_FAZLA_ZAMAN_ASIMI_SN = 3600;

export type Durum = 'acik' | 'gecti' | 'kaldi' | 'belirsiz';
export type Hukum = 'gecti' | 'kaldi' | 'belirsiz';
const HUKUMLER: readonly Hukum[] = ['gecti', 'kaldi', 'belirsiz'];
/** Surucunun actigi islerin istemci alani. */
export const SURUCU_ISTEMCISI = 'mihenk-surucu';
const DURUMLAR: readonly Durum[] = ['acik', 'gecti', 'kaldi', 'belirsiz'];

export interface Ayarlar {
  izinli_programlar: string[];
  /** Is kaydinda verilmezse kullanilan dogrulama zaman asimi. */
  zaman_asimi_sn: number;
  en_fazla_zaman_asimi_sn: number;
  /** Deftere yazilan dogrulama ciktisi ozetinin ust siniri (karakter). */
  ozet_siniri: number;
  /**
   * Arac maliyet bildirmiyorsa kullanilacak fiyatlar: model adi (ya da ajan adi) -> milyon token basina USD.
   * Varsayilan bos: fiyat uydurulmaz; abonelikle calisan aracta maliyet "bilinmiyor" kalir.
   */
  fiyatlar: Record<string, Fiyat>;
  /**
   * Abonelikle calisan ajanlar (Asama 27): ajan adi -> kota penceresi. Burada adi gecen ajanin maliyeti dolar degil kota payidir
   * (aracin bildirdigi dolar API karsiligidir, odenen degildir). kapasite: bir pencerede kullanilabilen kota birimi; verilmezse surucunun
   * gordugu kota hatalarindan alt sinir tahmin edilir. pencere_usd: bir tam pencerenin size dolar degeri (or. aylik ucret / aylik
   * pencere sayisi); verilirse kota payi dolarli ajanlarla karsilastirilir.
   */
  kota: Record<string, KotaAyari>;
}

export interface KotaAyari {
  pencere_saat: number;
  kapasite?: number;
  pencere_usd?: number;
}

/**
 * Kota birimi: agirlikli token. Agirliklar Anthropic fiyat oranlaridir (girdi 1, cikti 5, onbellekten okuma 0,1, onbellege yazma 1,25).
 * Saglayicilarin kota hesabi acik degildir; bu bir yaklasiktir ve butun ajanlara ayni uygulanir.
 */
export const KOTA_AGIRLIKLARI = { girdi: 1, cikti: 5, onbellek_okuma: 0.1, onbellek_yazma: 1.25 } as const;
export function kotaBirimi(k: { girdi: number; cikti: number; onbellek_okuma: number; onbellek_yazma: number }): number {
  const a = KOTA_AGIRLIKLARI;
  return Math.round(k.girdi * a.girdi + k.cikti * a.cikti + k.onbellek_okuma * a.onbellek_okuma + k.onbellek_yazma * a.onbellek_yazma);
}
const VARSAYILAN_PENCERE_SAAT = 5;

export interface Fiyat {
  girdi: number;
  cikti: number;
  onbellek_okuma?: number;
  onbellek_yazma?: number;
}

export const VARSAYILAN_AYARLAR: Ayarlar = {
  izinli_programlar: [...VARSAYILAN_IZINLI],
  zaman_asimi_sn: DOGRULAMA_ZAMAN_ASIMI_SN,
  en_fazla_zaman_asimi_sn: EN_FAZLA_ZAMAN_ASIMI_SN,
  ozet_siniri: 2000,
  fiyatlar: {},
  kota: {},
};

/** Ayarlar surec baslarken bir kez okunur: oturum icinde mihenk.json'u degistirmek calisan sunucuyu etkilemez. */
export function ayarlariOku(kok: string): Ayarlar {
  const yol = join(kok, 'mihenk.json');
  if (!existsSync(yol)) return { ...VARSAYILAN_AYARLAR };
  const ham = JSON.parse(readFileSync(yol, 'utf8')) as Partial<Ayarlar>;
  const a: Ayarlar = { ...VARSAYILAN_AYARLAR, fiyatlar: {}, kota: {} };
  if (Array.isArray(ham.izinli_programlar)) a.izinli_programlar = ham.izinli_programlar.map(String);
  if (Number.isInteger(ham.zaman_asimi_sn)) a.zaman_asimi_sn = ham.zaman_asimi_sn as number;
  if (Number.isInteger(ham.en_fazla_zaman_asimi_sn)) a.en_fazla_zaman_asimi_sn = ham.en_fazla_zaman_asimi_sn as number;
  if (Number.isInteger(ham.ozet_siniri)) a.ozet_siniri = ham.ozet_siniri as number;
  if (ham.fiyatlar && typeof ham.fiyatlar === 'object') {
    for (const [ad, f] of Object.entries(ham.fiyatlar)) {
      if (f && Number.isFinite(f.girdi) && Number.isFinite(f.cikti)) a.fiyatlar[ad] = f;
    }
  }
  if (ham.kota && typeof ham.kota === 'object') {
    const pozitif = (x: unknown): number | undefined => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : undefined);
    for (const [ad, k] of Object.entries(ham.kota as Record<string, Partial<KotaAyari>>)) {
      if (!k || typeof k !== 'object') continue;
      const kapasite = pozitif(k.kapasite), pencere_usd = pozitif(k.pencere_usd);
      a.kota[ad] = { pencere_saat: pozitif(k.pencere_saat) ?? VARSAYILAN_PENCERE_SAAT, ...(kapasite ? { kapasite } : {}), ...(pencere_usd ? { pencere_usd } : {}) };
    }
  }
  return a;
}

export interface IsGirdisi {
  tur: string;
  soru: string;
  beklenti: string;
  yanlissa: string;
  /** Hukum vitesinde zorunlu; komutsuz kesif isinde bos (Asama 34). */
  dogrulama_komutu?: string;
  ajan: string;
  model: string;
  zaman_asimi_sn?: number;
  /** Baglanan MCP istemcisinin kendi bildirdigi ad ve surum; sunucu doldurur. */
  istemci?: string;
  /** Is listesindeki kimlik; surucu doldurur. Kesilen liste bununla kaldigi yerden surer. */
  etiket?: string;
  /** Isin zorlugu (Asama 28): kolay, orta, zor. Istege bagli; listedeki deger ajaninkinden onceliklidir. */
  zorluk?: Zorluk;
  /**
   * Vites (Asama 34): "hukum" (varsayilan) tam yontem; "kesif" hafif kayit: dogrulama komutu istege bagli, komutsuz kesif "gecti" diye
   * kapanamaz, oneri kesif islerini dogrulanmis basari saymaz.
   */
  vites?: Vites;
  /**
   * Bilgi denetimi (Asama 37, iki takim): istege bagli ikinci komut (bicim, lint). Ana dogrulama gecer, bu kalirsa is yine "gecti" kapanir
   * ama kayda "bilgi denetimi kaldi" notu duser; is durmaz.
   */
  bilgi_komutu?: string;
  /** Is ailesi (Asama 33): birbirine bagli isler tek aile olarak yapilir; aile adi verilirse bolme plani zorunludur. */
  aile?: string;
  bolme_plani?: string;
  /** Bu kaydi doguran ust is (Asama 69): ana ajanin verdigi isten acilan alt ajan kaydi. */
  ust_is?: number;
  /**
   * Esdegerlik kipi (Asama 86; metamorfik OK-689): yeniden duzenleme / hizlandirma isi davranisi degistirmemeli. true ise hukum
   * dogrulamayi is acilirkenki kodda da kosar; suzulmus (sure, yol, zaman damgasi) ciktilar ayni degilse is "gecti" olmaz.
   */
  esdeger?: boolean;
  /**
   * Beklenti degisikligi (Asama 106; izlek #143): is yalniz test beklentisini degistirir (gevsetir), davranisi degil. true ise eski
   * kodda kosunun gecmesi istenen sonuctur ("testler isi olcmuyor" yazilmaz); kalirsa kusku yazilir. Test degisikligi notu kalir.
   */
  beklenti_degisikligi?: boolean;
}

export type Zorluk = 'kolay' | 'orta' | 'zor';
export type Vites = 'kesif' | 'hukum';
export const ZORLUKLAR: readonly Zorluk[] = ['kolay', 'orta', 'zor'];

export interface IsKaydi {
  id: number;
  tur: string;
  soru: string;
  beklenti: string;
  yanlissa: string;
  dogrulama_komutu: string;
  zaman_asimi_sn: number;
  ajan: string;
  model: string;
  istemci: string | null;
  etiket: string | null;
  zorluk: Zorluk | null;
  aile: string | null;
  bolme_plani: string | null;
  vites: Vites | null;
  bilgi_komutu: string | null;
  /** Bilgi denetimi kaldiysa kapanista dusulen not; gecti ya da yoksa null. */
  bilgi_notu: string | null;
  durum: Durum;
  baslangic: string;
  bitis: string | null;
  deneme_sayisi: number;
  gerekce: string | null;
  /** Is acilirken kod zaten degismisse o degisikligin ozeti (Asama 88); kapanista ayniysa is kayittan once yapilmistir. */
  baslangic_kod?: string | null;
  /** Kayit is yapildiktan sonra acildiysa kapanista dusulen not (Asama 88); supheli sayilmaz, kullanicidan bir sey istemez. */
  kayit_notu?: string | null;
  /** Acilistaki test dosyalari ozeti (JSON; bekci kapaliysa null). Rapora girmez. */
  testler_ozeti?: string | null;
  /** Is acilirkenki commit (Asama 85): eski kodda kosunun tabani. */
  baslangic_head?: string | null;
  /** Esdegerlik kipi (Asama 86): 1 ise hukum eski kodla ciktiyi karsilastirir. */
  esdeger?: number | null;
  /** Beklenti degisikligi (Asama 106): 1 ise eski kodda gecmek istenir. */
  beklenti_degisikligi?: number | null;
  /** Acilista dogrulama kosuldu mu: 1 gecti, 0 kaldi, null kosulmadi. */
  baslangic_dogrulama?: number | null;
  /** Bekcilerin "gecti" kapanisina dustugu notlar (JSON dizi) ya da null. */
  supheler?: string | null;
  /** Ust is (Asama 69); yoksa null. */
  ust_is?: number | null;
}

export interface AltIs {
  id: number;
  durum: Durum;
  istemci: string | null;
  ajan: string;
  soru: string;
}

export interface KanitKaydi {
  id: number;
  is_id: number;
  zaman: string;
  kaynak: 'ajan' | 'sunucu';
  icerik: string | null;
  komut: string | null;
  gecti: number | null;
  cikis_kodu: number | null;
  zaman_asimi: number | null;
  sure_ms: number | null;
  cikti_ozeti: string | null;
  cikti_dosyasi: string | null;
  /** Cikti dosyasi kullanim olcutuyle silindi (Asama 39); atif durur. */
  cikti_silindi?: boolean;
}

export interface KararKaydi {
  id: number;
  is_id: number;
  zaman: string;
  konu: string;
  secenekler: string[];
  secilen: string;
  karsi_gorus: string;
  /** Karar sira, on kosul ya da yeni basamak ekliyor mu (Asama 36, "kisit ekler"). */
  kisit_ekler: boolean;
}

export interface HukumSonucu {
  is_id: number;
  durum: Durum;
  kapandi: boolean;
  istenen: Hukum;
  deneme_sayisi: number;
  dogrulama: {
    komut: string;
    gecti: boolean;
    cikis_kodu: number | null;
    zaman_asimi: boolean;
    sure_ms: number;
    cikti_ozeti: string;
    cikti_dosyasi: string;
    baslatma_hatasi?: string;
  };
  /** Dogruluk bekcilerinin "gecti" kapanisina dustugu notlar (bos: suphe yok). */
  supheler: string[];
  mesaj: string;
}

/** Bir ajan oturumunun kullanimi. Token sayilari aracin bildirdigidir; girdi, onbellekten okunani icermez. */
export interface KullanimGirdisi {
  is_id: number;
  ajan: string;
  model?: string | null;
  oturum: number;
  sure_ms: number;
  girdi: number;
  onbellek_okuma: number;
  onbellek_yazma: number;
  cikti: number;
  /** Aracin bildirdigi maliyet; bildirmiyorsa null (fiyat tablosu varsa defter hesaplar). */
  maliyet_usd: number | null;
}

export interface KullanimKaydi extends Required<Omit<KullanimGirdisi, 'model'>> {
  id: number;
  zaman: string;
  model: string | null;
  maliyet_kaynagi: 'arac' | 'fiyat_tablosu' | null;
}

export interface KullanimToplami {
  oturum: number;
  ajan_sure_sn: number;
  girdi: number;
  onbellek_okuma: number;
  onbellek_yazma: number;
  cikti: number;
  /** Bilinen maliyetlerin toplami; hicbir oturumun maliyeti bilinmiyorsa null. */
  maliyet_usd: number | null;
  /** Maliyeti bilinmeyen oturum sayisi: 0 degilse maliyet_usd eksiktir. */
  maliyeti_bilinmeyen_oturum: number;
}

/** Kapanmis bir isin olculmus sonucu (oneri hesabinin birimi). */
export interface IsOlcumu {
  id: number;
  tur: string;
  ajan: string;
  model: string;
  durum: 'gecti' | 'kaldi' | 'belirsiz';
  sure_sn: number | null;
  deneme_sayisi: number;
  /** Isin butun oturumlarinin maliyeti; biri bile bilinmiyorsa null. */
  maliyet_usd: number | null;
  /** Is kapandiktan sonra degisiklikleri geri alindi mi (Asama 21): "gecti" ise oneri bunu basari saymaz. */
  geri_alindi?: boolean;
  /** Isin zorlugu (Asama 28); yazilmamissa null. */
  zorluk?: Zorluk | null;
  /** Vites (Asama 34); eski defterde null -> hukum. */
  vites?: Vites;
  /** Abonelikli ajan (Asama 27): mihenk.json "kota"da adi geciyor ya da dolar maliyeti bilinmiyor ama token biliniyor. */
  abonelik?: boolean;
  /** Butun oturumlarin kota birimi (agirlikli token); hic oturum olcumu yoksa null. */
  kota_birimi?: number | null;
  /** Bir kota penceresinin ne kadarini yedigi (0-1); kapasite bilinmiyorsa null. */
  kota_payi?: number | null;
  /** Kapasitenin kaynagi: kullanicinin ayari ya da kota hatalarindan alt sinir tahmini. */
  kota_kaynagi?: 'ayar' | 'tahmin' | null;
  /** Kota payinin dolar karsiligi (pencere_usd verilmisse). */
  kota_usd?: number | null;
}

/** Surucunun gordugu bir kota / hiz siniri hatasi ve o an pencere icinde bu projede olculen tuketim. */
export interface KotaSiniri {
  id: number;
  zaman: string;
  ajan: string;
  pencere_saat: number;
  tuketim: number;
}

/**
 * Hukum yapisi (Asama 43): "gecti / kaldi / belirsiz"in ve basari sayiminin anlami. Bu anlam degisirse (ornek: supheli is basari sayilmaz
 * olursa) sayi bir artar ve onceki isler oneriye katilmaz. Gecmis: 1 = surum 0.1 - 0.9 (supheli is "gecti" + not).
 */
export const HUKUM_YAPISI = 1;
/** Kaydi acan mihenk surumu (package.json). */
export const MIHENK_SURUMU: string = (() => {
  try {
    return (JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'package.json'), 'utf8')) as { version: string }).version;
  } catch {
    return 'bilinmiyor';
  }
})();

export type KisitTuru = 'gecici' | 'kalici' | 'gevsetir';
export const KISIT_TURLERI: readonly KisitTuru[] = ['gecici', 'kalici', 'gevsetir'];
/** Kalici kisitin budama adayi sayilacagi yas (gun). Kaynak: metamorfik "aylik kural budamasi"; tahmin. */
export const BUDAMA_GUN = 30;
export interface KisitKaydi {
  id: number;
  is_id: number;
  zaman: string;
  konu: string;
  secilen: string;
  kisit_turu: 'gecici' | 'kalici';
  kalkma_kosulu: string | null;
  budama_adayi: boolean;
}

/** Raporun ve dokumun gosterdigi is (test ozeti cikmis, supheler dizi). */
export type IsGorunumu = NonNullable<Rapor['is']>;

export interface Rapor {
  ozet: { toplam: number; acik: number; gecti: number; kaldi: number; belirsiz: number };
  /** Butun defterin kullanim toplami. */
  kullanim: KullanimToplami;
  is?: Omit<IsKaydi, 'testler_ozeti' | 'supheler'> & { supheler: string[]; sure_sn: number | null; kullanim_toplami: KullanimToplami };
  kanitlar?: KanitKaydi[];
  /** Kuskulu kapanisa ajanin yaniti (Asama 105). */
  kusku_yaniti?: { zaman: string; icerik: string } | null;
  kararlar?: KararKaydi[];
  kullanimlar?: KullanimKaydi[];
  /** Bu isten acilan alt isler (Asama 69). */
  alt_isler?: AltIs[];
  isler?: Array<Pick<IsKaydi, 'id' | 'tur' | 'durum' | 'ajan' | 'model' | 'deneme_sayisi'> & { soru: string; sure_sn: number | null; maliyet_usd: number | null; supheli: boolean }>;
}

const SEMA = `
CREATE TABLE IF NOT EXISTS isler (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tur TEXT NOT NULL,
  soru TEXT NOT NULL,
  beklenti TEXT NOT NULL,
  yanlissa TEXT NOT NULL,
  dogrulama_komutu TEXT NOT NULL,
  zaman_asimi_sn INTEGER NOT NULL,
  ajan TEXT NOT NULL,
  model TEXT NOT NULL,
  istemci TEXT,
  durum TEXT NOT NULL DEFAULT 'acik' CHECK (durum IN ('acik', 'gecti', 'kaldi', 'belirsiz')),
  baslangic TEXT NOT NULL,
  bitis TEXT,
  deneme_sayisi INTEGER NOT NULL DEFAULT 0,
  gerekce TEXT
);
CREATE TABLE IF NOT EXISTS kanitlar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  is_id INTEGER NOT NULL REFERENCES isler(id),
  zaman TEXT NOT NULL,
  kaynak TEXT NOT NULL CHECK (kaynak IN ('ajan', 'sunucu')),
  icerik TEXT,
  komut TEXT,
  gecti INTEGER,
  cikis_kodu INTEGER,
  zaman_asimi INTEGER,
  sure_ms INTEGER,
  cikti_ozeti TEXT,
  cikti_dosyasi TEXT
);
CREATE TABLE IF NOT EXISTS kullanim (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  is_id INTEGER NOT NULL REFERENCES isler(id),
  zaman TEXT NOT NULL,
  ajan TEXT NOT NULL,
  model TEXT,
  oturum INTEGER NOT NULL,
  sure_ms INTEGER NOT NULL CHECK (sure_ms >= 0),
  girdi INTEGER NOT NULL CHECK (girdi >= 0),
  onbellek_okuma INTEGER NOT NULL CHECK (onbellek_okuma >= 0),
  onbellek_yazma INTEGER NOT NULL CHECK (onbellek_yazma >= 0),
  cikti INTEGER NOT NULL CHECK (cikti >= 0),
  maliyet_usd REAL CHECK (maliyet_usd IS NULL OR maliyet_usd >= 0),
  maliyet_kaynagi TEXT CHECK (maliyet_kaynagi IS NULL OR maliyet_kaynagi IN ('arac', 'fiyat_tablosu'))
);
CREATE TABLE IF NOT EXISTS kullanici_onaylari (
  is_id INTEGER PRIMARY KEY REFERENCES isler(id),
  zaman TEXT NOT NULL
);
-- Kuskulu kapanisa ajanin tek yaniti (Asama 105): yalniz supheli notla kapanmis ise, bir kez, degismez.
CREATE TABLE IF NOT EXISTS kusku_yanitlari (
  is_id INTEGER PRIMARY KEY REFERENCES isler(id),
  zaman TEXT NOT NULL,
  icerik TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS kusku_yaniti_kuskulu_kapali_ise BEFORE INSERT ON kusku_yanitlari
WHEN (SELECT durum FROM isler WHERE id = NEW.is_id) IS 'acik' OR (SELECT supheler FROM isler WHERE id = NEW.is_id) IS NULL
BEGIN SELECT RAISE(ABORT, 'mihenk: kusku yaniti yalniz supheli notla kapanmis ise girer'); END;
CREATE TRIGGER IF NOT EXISTS kusku_yaniti_degismez BEFORE UPDATE ON kusku_yanitlari
BEGIN SELECT RAISE(ABORT, 'mihenk: kusku yaniti degismez'); END;
CREATE TABLE IF NOT EXISTS sampiyonlar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tur TEXT NOT NULL,
  ajan TEXT NOT NULL,
  model TEXT NOT NULL,
  zaman TEXT NOT NULL,
  gerekce TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS sampiyon_degismez BEFORE UPDATE ON sampiyonlar
BEGIN SELECT RAISE(ABORT, 'mihenk: sampiyon kaydi degismez; yeni satir yazilir'); END;
CREATE TRIGGER IF NOT EXISTS sampiyon_silinmez BEFORE DELETE ON sampiyonlar
BEGIN SELECT RAISE(ABORT, 'mihenk: sampiyon gecmisi silinmez'); END;
CREATE TABLE IF NOT EXISTS kota_sinirlari (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  zaman TEXT NOT NULL,
  ajan TEXT NOT NULL,
  pencere_saat REAL NOT NULL CHECK (pencere_saat > 0),
  tuketim INTEGER NOT NULL CHECK (tuketim >= 0)
);
CREATE TRIGGER IF NOT EXISTS kullanim_degismez BEFORE UPDATE ON kullanim
BEGIN SELECT RAISE(ABORT, 'mihenk: kullanim kaydi degismez'); END;
CREATE TABLE IF NOT EXISTS kararlar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  is_id INTEGER NOT NULL REFERENCES isler(id),
  zaman TEXT NOT NULL,
  konu TEXT NOT NULL,
  secenekler TEXT NOT NULL,
  secilen TEXT NOT NULL,
  karsi_gorus TEXT NOT NULL
);

-- Kurallar veritabaninda da durur: kodun cevresinden dolasan bir yazma da reddedilir.
CREATE TRIGGER IF NOT EXISTS is_acik_dogar BEFORE INSERT ON isler
WHEN NEW.durum <> 'acik' OR NEW.bitis IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'mihenk: is ancak acik durumda acilir'); END;

CREATE TRIGGER IF NOT EXISTS kapali_is_degismez BEFORE UPDATE ON isler
WHEN OLD.durum <> 'acik'
BEGIN SELECT RAISE(ABORT, 'mihenk: kapali is degismez'); END;

CREATE TRIGGER IF NOT EXISTS kayit_degismez BEFORE UPDATE OF tur, soru, beklenti, yanlissa, dogrulama_komutu, zaman_asimi_sn, baslangic ON isler
BEGIN SELECT RAISE(ABORT, 'mihenk: is kaydi acildiktan sonra degismez'); END;

CREATE TRIGGER IF NOT EXISTS kapanis_dogrulama_ister BEFORE UPDATE OF durum ON isler
WHEN NEW.durum <> 'acik' AND OLD.dogrulama_komutu <> '' AND NOT EXISTS (SELECT 1 FROM kanitlar WHERE is_id = NEW.id AND kaynak = 'sunucu')
BEGIN SELECT RAISE(ABORT, 'mihenk: sunucunun kostugu dogrulama olmadan is kapanmaz'); END;

CREATE TRIGGER IF NOT EXISTS gecti_gecen_dogrulama_ister BEFORE UPDATE OF durum ON isler
WHEN NEW.durum = 'gecti'
 AND COALESCE((SELECT gecti FROM kanitlar WHERE is_id = NEW.id AND kaynak = 'sunucu' ORDER BY id DESC LIMIT 1), 0) <> 1
BEGIN SELECT RAISE(ABORT, 'mihenk: son dogrulama gecmeden is gecti diye kapanmaz'); END;

CREATE TRIGGER IF NOT EXISTS kanit_acik_ise_girer BEFORE INSERT ON kanitlar
WHEN (SELECT durum FROM isler WHERE id = NEW.is_id) IS NOT 'acik'
BEGIN SELECT RAISE(ABORT, 'mihenk: kanit yalniz acik ise girer'); END;

CREATE TRIGGER IF NOT EXISTS karar_acik_ise_girer BEFORE INSERT ON kararlar
WHEN (SELECT durum FROM isler WHERE id = NEW.is_id) IS NOT 'acik'
BEGIN SELECT RAISE(ABORT, 'mihenk: karar yalniz acik ise girer'); END;
`;

/** Is kaydinin alan sinirlari (karakter). */
export const SINIRLAR = { kisa: 100, kayit: 4000, komut: 500, kanit: 4000 } as const;
const TUR_BICIMI = /^[a-z0-9][a-z0-9_-]{0,39}$/;

function dolu(ad: string, deger: unknown, enUzun: number): string {
  if (typeof deger !== 'string' || deger.trim() === '') throw new Ret('EKSIK_ALAN', `${ad} bos olamaz.`);
  const d = deger.trim();
  if (d.length > enUzun) {
    throw new Ret('COK_UZUN', `${ad} en fazla ${enUzun} karakter olabilir (${d.length} geldi). Kayit kisa tutulur.`);
  }
  return d;
}

/** Asama 88 metinleri: ajanin hukumden sonra okudugu tek yer donen mesajdir; ne yapacagini orada soyler. */
export const BASARILI_DEGIL = 'Bu is dogrulanmadi: son yanitinizda BASARILI / bitti demeyin; neyin kaldigini yazin.';
export const GEC_KAYIT_NOTU = 'kayit is yapildiktan sonra acilmis: kod, kayit acildigindan beri degismedi';
const GEC_KAYIT_YOLU = 'Isi zaten yaptiysaniz yine acin: beklenti alanina istekteki kurallari tek tek yazin, dogrulama_komutu onlari sinayan testleri kossun (eksik testi once ekleyin).';
export const kapsamSorusuMetni = (komut: string): string =>
  `Bu hukum yalniz "${komut}" ciktisini kanitlar. Bitti demeden once istekteki kurallari tek tek sayin (sinir durumlari ve dolayli kullanimlar dahil): ` +
  'hangisini hicbir test sinamiyor? Varsa testini ekleyin, kalirsa duzeltin ve yeni kayitla dogrulayin.';

/** Rapora ve dokume giden hali: buyuk test ozeti cikar, supheler diziye cevrilir. */
function disaAcik(is: IsKaydi): Omit<IsKaydi, 'testler_ozeti' | 'supheler'> & { supheler: string[] } {
  const { testler_ozeti: _ozet, baslangic_kod: _kod, supheler, ...geri } = is;
  return { ...geri, supheler: supheler ? (JSON.parse(supheler) as string[]) : [] };
}

function sureSn(is: IsKaydi): number | null {
  if (!is.bitis) return null;
  return Math.round((Date.parse(is.bitis) - Date.parse(is.baslangic)) / 100) / 10;
}

export class Defter {
  readonly kok: string;
  readonly dizin: string;
  readonly ayarlar: Ayarlar;
  private readonly db: DatabaseSync;
  private readonly log: Log;
  private readonly ozellikler: ReturnType<typeof ozellikleriOku>;

  constructor(kok: string, ayarlar?: Ayarlar) {
    this.kok = kok;
    this.dizin = projeYolu(kok, '.mihenk', 'dizin');
    mkdirSync(projeYolu(kok, '.mihenk/ciktilar', 'dizin'), { recursive: true });
    this.ayarlar = ayarlar ?? ayarlariOku(kok);
    this.ozellikler = ozellikleriOku(kok);
    this.log = new Log(projeYolu(kok, '.mihenk/log.jsonl', 'dosya'));
    for (const ek of ['-wal', '-shm', '-journal']) projeYolu(kok, `.mihenk/defter.db${ek}`, 'dosya');
    this.db = new DatabaseSync(projeYolu(kok, '.mihenk/defter.db', 'dosya'));
    // Birden cok surec (her ajan araci kendi sunucusunu baslatir) ayni dosyaya yazar.
    this.db.exec('PRAGMA busy_timeout = 10000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.db.exec(SEMA);
    // Gocu (Asama 34): komutsuz kesif isi sunucu dogrulamasi olmadan kapanabilir (gecti haric: gecti_gecen_dogrulama_ister korur).
    // Eski defterde tetikleyicinin eski hali durur; bir kez yeniden kurulur.
    const tetik = this.db.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'kapanis_dogrulama_ister'").get() as { sql?: string } | undefined;
    if (tetik?.sql && !tetik.sql.includes('OLD.dogrulama_komutu')) {
      const yeni = SEMA.slice(SEMA.indexOf('CREATE TRIGGER IF NOT EXISTS kapanis_dogrulama_ister'));
      this.db.exec('BEGIN IMMEDIATE');
      try {
        this.db.exec('DROP TRIGGER IF EXISTS kapanis_dogrulama_ister;');
        this.db.exec(yeni.slice(0, yeni.indexOf('END;') + 4));
        this.db.exec('COMMIT');
      } catch (e) {
        this.db.exec('ROLLBACK');
        if (!String(e).includes('already exists')) throw e;
      }
    }
    // Sema gocu: etiket (Asama 3), bekci sutunlari (Asama 10) sonradan eklendi; eski defterler acilirken tamamlanir.
    // Kararlar gocu (Asama 36): kisit_ekler sutunu.
    if (!(this.db.prepare('PRAGMA table_info(kararlar)').all() as Array<{ name: string }>).some((s) => s.name === 'kisit_ekler')) {
      try {
        this.db.exec('ALTER TABLE kararlar ADD COLUMN kisit_ekler INTEGER NOT NULL DEFAULT 0');
      } catch (e) {
        if (!String(e).includes('duplicate column')) throw e;
      }
    }
    // Kisit yasam dongusu gocu (Asama 42): tur (gecici / kalici / gevsetir), kalkma kosulu, gevsettigi karar. Eski "kisit ekler" -> gecici.
    const kararSutunlari = (this.db.prepare('PRAGMA table_info(kararlar)').all() as Array<{ name: string }>).map((s) => s.name);
    for (const [ad, tur] of [['kisit_turu', 'TEXT'], ['kalkma_kosulu', 'TEXT'], ['gevsettigi', 'INTEGER']] as const) {
      if (kararSutunlari.includes(ad)) continue;
      try {
        this.db.exec(`ALTER TABLE kararlar ADD COLUMN ${ad} ${tur}`);
      } catch (e) {
        if (!String(e).includes('duplicate column')) throw e;
      }
    }
    this.db.exec("UPDATE kararlar SET kisit_turu = 'gecici' WHERE kisit_ekler = 1 AND kisit_turu IS NULL");
    const sutunlar = this.db.prepare('PRAGMA table_info(isler)').all() as Array<{ name: string }>;
    for (const [ad, tur] of [['etiket', 'TEXT'], ['testler_ozeti', 'TEXT'], ['baslangic_dogrulama', 'INTEGER'], ['supheler', 'TEXT'], ['zorluk', 'TEXT'], ['aile', 'TEXT'], ['bolme_plani', 'TEXT'], ['vites', 'TEXT'], ['bilgi_komutu', 'TEXT'], ['bilgi_notu', 'TEXT'], ['mihenk_surumu', 'TEXT'], ['hukum_yapisi', 'INTEGER'], ['ust_is', 'INTEGER'], ['agac', 'TEXT'], ['baslangic_head', 'TEXT'], ['esdeger', 'INTEGER'], ['beklenti_degisikligi', 'INTEGER'], ['baslangic_kod', 'TEXT'], ['kayit_notu', 'TEXT']] as const) {
      if (sutunlar.some((s) => s.name === ad)) continue;
      try {
        this.db.exec(`ALTER TABLE isler ADD COLUMN ${ad} ${tur}`);
      } catch (e) {
        // Ayni anda acilan ikinci surec sutunu eklemis olabilir.
        if (!String(e).includes('duplicate column')) throw e;
      }
    }
    // Bekcinin kaydi da sonradan degistirilemez: test ozeti acilista yazilir; baslangic dogrulamasi bir kez yazilir.
    this.db.exec(`CREATE TRIGGER IF NOT EXISTS test_ozeti_degismez BEFORE UPDATE OF testler_ozeti ON isler
      BEGIN SELECT RAISE(ABORT, 'mihenk: test ozeti acilista yazilir, degismez'); END;
      CREATE TRIGGER IF NOT EXISTS baslangic_dogrulama_bir_kez BEFORE UPDATE OF baslangic_dogrulama ON isler
      WHEN OLD.baslangic_dogrulama IS NOT NULL
      BEGIN SELECT RAISE(ABORT, 'mihenk: baslangic dogrulamasi bir kez yazilir'); END;`);
    this.db.exec(`CREATE TRIGGER IF NOT EXISTS etiket_degismez BEFORE UPDATE OF etiket ON isler
      BEGIN SELECT RAISE(ABORT, 'mihenk: is kaydi acildiktan sonra degismez'); END;`);
  }

  /** Is listesindeki kimligiyle acilmis en son isi doner; yoksa undefined. */
  etiketleBul(etiket: string): IsKaydi | undefined {
    // Asama 107: gecmis kayit varsa o doner; ajanin ayni etiketle fazladan acip biraktigi kayit isi yeniden actirmaz.
    return this.db.prepare("SELECT * FROM isler WHERE etiket = ? ORDER BY (durum = 'gecti') DESC, id DESC LIMIT 1").get(etiket) as unknown as IsKaydi | undefined;
  }

  /** Isin dogrulamasinin gecen son kosusu ne kadar surdu (ms)? */
  gecisSuresi(isId: number): number | undefined {
    const s = this.db.prepare("SELECT sure_ms FROM kanitlar WHERE is_id = ? AND kaynak = 'sunucu' AND gecti = 1 AND sure_ms IS NOT NULL ORDER BY id DESC LIMIT 1").get(isId) as { sure_ms: number } | undefined;
    return s?.sure_ms;
  }

  kapat(): void {
    this.db.close();
  }

  /** Bir MCP istemcisinin baglandigini loga yazar: hangi aracin deftere ulastigi logdan okunur. */
  baglantiKaydet(istemci: string | undefined): void {
    this.log.olay('baglanti', { istemci: istemci ?? 'bilinmiyor' });
  }

  // ---- islemler ----

  isAc(g: IsGirdisi): IsKaydi {
    return this.log.sar('is_ac', g, () => {
      const tur = dolu('tur', g.tur, SINIRLAR.kisa);
      if (!TUR_BICIMI.test(tur)) {
        throw new Ret('GECERSIZ_DEGER', `tur kucuk harf, rakam, alt cizgi ve tireden olusan kisa bir etikettir (or. hata_duzeltme, ozellik, belge); gelen: ${JSON.stringify(tur)}.`);
      }
      const soru = dolu('soru', g.soru, SINIRLAR.kayit);
      const beklenti = dolu('beklenti', g.beklenti, SINIRLAR.kayit);
      const yanlissa = dolu('yanlissa', g.yanlissa, SINIRLAR.kayit);
      const vites: Vites = g.vites ?? 'hukum';
      if (vites !== 'kesif' && vites !== 'hukum') throw new Ret('GECERSIZ_DEGER', `vites kesif ya da hukum olmalidir; gelen: ${JSON.stringify(vites)}.`);
      // Kesif vitesi hafif kayittir: komut verilmeyebilir (duman, log okumasi). Hukum vitesinde komut zorunlu.
      const komutsuzKesif = vites === 'kesif' && (g.dogrulama_komutu === undefined || String(g.dogrulama_komutu).trim() === '');
      const komut = komutsuzKesif ? '' : dolu('dogrulama_komutu', g.dogrulama_komutu, SINIRLAR.komut);
      const ajan = dolu('ajan', g.ajan, SINIRLAR.kisa);
      const model = dolu('model', g.model, SINIRLAR.kisa);
      if (!komutsuzKesif) komutuCoz(komut, this.ayarlar.izinli_programlar);
      const bilgiKomutu = g.bilgi_komutu === undefined || String(g.bilgi_komutu).trim() === '' ? null : dolu('bilgi_komutu', g.bilgi_komutu, SINIRLAR.komut);
      if (bilgiKomutu !== null) komutuCoz(bilgiKomutu, this.ayarlar.izinli_programlar);
      const etiket = g.etiket === undefined ? null : dolu('etiket', g.etiket, SINIRLAR.kisa);
      const zorluk = g.zorluk === undefined || g.zorluk === null ? null : g.zorluk;
      // Is ailesi (K10): aile adi verilirse sonuc kotu cikarsa ikiye bolme plani da yazilir.
      const aile = g.aile === undefined || g.aile === null || String(g.aile).trim() === '' ? null : dolu('aile', g.aile, SINIRLAR.kisa);
      const bolmePlani = g.bolme_plani === undefined || g.bolme_plani === null || String(g.bolme_plani).trim() === '' ? null : dolu('bolme_plani', g.bolme_plani, SINIRLAR.kayit);
      if (aile !== null && bolmePlani === null) {
        throw new Ret('EKSIK_ALAN', 'aile kaydi bolme plani ister: sonuc kotu cikarsa aileyi hangi iki parcaya boleceginizi bolme_plani alanina yazin.');
      }
      if (zorluk !== null && !ZORLUKLAR.includes(zorluk)) {
        throw new Ret('GECERSIZ_DEGER', `zorluk kolay, orta ya da zor olmalidir; gelen: ${JSON.stringify(zorluk)}.`);
      }
      // Ust is (Asama 69): var olan bir kayit olmali.
      const ustIs = g.ust_is === undefined || g.ust_is === null ? null : g.ust_is;
      if (ustIs !== null && (!Number.isInteger(ustIs) || !this.db.prepare('SELECT 1 FROM isler WHERE id = ?').get(ustIs))) {
        throw new Ret('KAYIT_YOK', `ust_is ${JSON.stringify(ustIs)} defterde yok: ust is var olan bir is_id olmalidir.`);
      }
      const zamanAsimi = g.zaman_asimi_sn ?? this.ayarlar.zaman_asimi_sn;
      if (!Number.isInteger(zamanAsimi) || zamanAsimi < 1 || zamanAsimi > this.ayarlar.en_fazla_zaman_asimi_sn) {
        // Asama 66 (izlek): tavan bir ayardir; hata nerede degistigini soyler.
        throw new Ret('GECERSIZ_DEGER', `zaman_asimi_sn 1 ile ${this.ayarlar.en_fazla_zaman_asimi_sn} arasinda tam sayi olmalidir. ` +
          'Daha uzun dogrulama gerekiyorsa tavan proje kokundeki mihenk.json dosyasinda "en_fazla_zaman_asimi_sn" ile (ya da pencerede Gelismis bolumunde) yukseltilir; bunu kullanici yapar.');
      }
      const basCommit = suAnkiCommit(this.kok);
      if (g.esdeger === true && (basCommit === null || komut === '')) {
        throw new Ret('GECERSIZ_DEGER', 'esdeger: true icin dogrulama komutu ve en az bir commit iceren git deposu gerekir (eski kodun ciktisi is acilirkenki committen alinir).');
      }
      if (g.beklenti_degisikligi === true && (basCommit === null || komut === '')) {
        throw new Ret('GECERSIZ_DEGER', 'beklenti_degisikligi: true icin dogrulama komutu ve en az bir commit iceren git deposu gerekir (degisen test is acilirkenki kodda da kosulur).');
      }
      const sonuc = this.db
        .prepare(
          `INSERT INTO isler (tur, soru, beklenti, yanlissa, dogrulama_komutu, zaman_asimi_sn, ajan, model, istemci, etiket, zorluk, aile, bolme_plani, vites, bilgi_komutu, baslangic, testler_ozeti, mihenk_surumu, hukum_yapisi, ust_is)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(tur, soru, beklenti, yanlissa, komut, zamanAsimi, ajan, model, g.istemci ?? null, etiket, zorluk, aile, bolmePlani, vites, bilgiKomutu, new Date().toISOString(),
          this.ozellikler.bekci_test_kurcalama === false ? null : JSON.stringify(testOzeti(this.kok)), MIHENK_SURUMU, HUKUM_YAPISI, ustIs);
      // Eski kodda kosunun tabani (Asama 85): is acilirkenki commit; ajan sonradan commit'lese de degisiklik bununla ayrilir.
      this.db.prepare('UPDATE isler SET baslangic_head = ?, esdeger = ?, beklenti_degisikligi = ?, baslangic_kod = ? WHERE id = ?')
        .run(basCommit, g.esdeger === true ? 1 : null, g.beklenti_degisikligi === true ? 1 : null, kodDegisikligi(this.kok, basCommit)?.ozet ?? null, Number(sonuc.lastInsertRowid));
      const is = this.isGetir(Number(sonuc.lastInsertRowid));
      this.fotograf(is.id, 'bas');
      this.dokumYaz();
      return is;
    }, (is) => ({ is_id: is.id }));
  }

  kanitEkle(g: { is_id: number; icerik: string }): { kanit_id: number | null; is_id: number; kaynak: 'ajan'; kusku_yaniti?: boolean } {
    return this.log.sar('kanit_ekle', g, () => {
      // Kuskulu kapanisa yanit (Asama 105; izlek #143): supheli notla kapanan ise ajan bir kez yanit yazabilir. Kapali is ve
      // kanitlari degismez; yanit ayri tabloya girer, hukum ve dikkat isareti degismez, kullanici pencereden okuyup kabul eder.
      const is = this.isGetir(g.is_id);
      const icerik = dolu('icerik', g.icerik, SINIRLAR.kanit);
      if (is.durum !== 'acik') {
        if (is.supheler == null) this.acikIs(g.is_id);
        if (this.kuskuYaniti(is.id)) throw new Ret('IS_KAPALI', `is ${is.id} kapali ve kuskuya yanit zaten yazildi; ikinci yanit girmez. Yeni calisma icin is_ac ile yeni kayit acin.`);
        this.db.prepare('INSERT INTO kusku_yanitlari (is_id, zaman, icerik) VALUES (?, ?, ?)').run(is.id, new Date().toISOString(), icerik);
        this.dokumYaz();
        return { kanit_id: null, is_id: is.id, kaynak: 'ajan' as const, kusku_yaniti: true };
      }
      const sonuc = this.db
        .prepare(`INSERT INTO kanitlar (is_id, zaman, kaynak, icerik) VALUES (?, ?, 'ajan', ?)`)
        .run(g.is_id, new Date().toISOString(), icerik);
      this.dokumYaz();
      return { kanit_id: Number(sonuc.lastInsertRowid), is_id: g.is_id, kaynak: 'ajan' as const };
    });
  }

  kararYaz(g: { is_id: number; konu: string; secenekler: string[]; secilen: string; karsi_gorus: string; kisit_ekler?: boolean;
    kisit?: KisitTuru; kalkma_kosulu?: string; gevsettigi?: number }): { karar_id: number; is_id: number } {
    return this.log.sar('karar_yaz', g, () => {
      this.acikIs(g.is_id);
      const konu = dolu('konu', g.konu, SINIRLAR.kayit);
      if (!Array.isArray(g.secenekler) || g.secenekler.length < 2) {
        throw new Ret('EKSIK_ALAN', 'secenekler en az iki secenek icerir: tek secenekli bir sey karar degildir.');
      }
      const secenekler = g.secenekler.map((s, i) => dolu(`secenekler[${i}]`, s, SINIRLAR.kayit));
      const secilen = dolu('secilen', g.secilen, SINIRLAR.kayit);
      const karsi = dolu('karsi_gorus', g.karsi_gorus, SINIRLAR.kayit);
      // Kisit yasam dongusu (Asama 42; metamorfik, kullanici 2026-12-05): kalici kisit kalkma kosulunu yazar; gevseten karar hangi kisiti
      // gevsettigini soyleyebilir. Amac: gereksiz kisit birikmesin (kullanici dongude en az).
      const kisit: KisitTuru | null = g.kisit ?? (g.kisit_ekler === true ? 'gecici' : null);
      if (kisit !== null && !KISIT_TURLERI.includes(kisit)) throw new Ret('EKSIK_ALAN', `kisit su degerlerden biri olur: ${KISIT_TURLERI.join(', ')}`);
      const kosul = g.kalkma_kosulu?.trim() ? dolu('kalkma_kosulu', g.kalkma_kosulu, SINIRLAR.kayit) : null;
      if (kisit === 'kalici' && !kosul) {
        throw new Ret('EKSIK_ALAN', 'kalici kisit kalkma_kosulu ister: hangi olcum ya da gozlem onu gereksiz kilar? Bilinmiyorsa kisit "gecici" yazilir.');
      }
      if (g.gevsettigi !== undefined) {
        if (kisit !== 'gevsetir') throw new Ret('EKSIK_ALAN', 'gevsettigi yalniz kisit "gevsetir" iken yazilir');
        if (!this.db.prepare("SELECT 1 FROM kararlar WHERE id = ? AND kisit_turu IN ('gecici', 'kalici')").get(g.gevsettigi)) {
          throw new Ret('EKSIK_ALAN', `gevsettigi: ${g.gevsettigi} numarali kisit karari yok`);
        }
      }
      const sonuc = this.db
        .prepare(`INSERT INTO kararlar (is_id, zaman, konu, secenekler, secilen, karsi_gorus, kisit_ekler, kisit_turu, kalkma_kosulu, gevsettigi) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(g.is_id, new Date().toISOString(), konu, JSON.stringify(secenekler), secilen, karsi, kisit === 'gecici' || kisit === 'kalici' ? 1 : 0, kisit, kosul, g.gevsettigi ?? null);
      this.dokumYaz();
      return { karar_id: Number(sonuc.lastInsertRowid), is_id: g.is_id };
    });
  }

  /** Geri alma fotografi (Asama 13). Alinamamasi isi durdurmaz; loga yazilir. Ayarla kapatilabilir. */
  private fotograf(isId: number, an: 'bas' | 'son'): void {
    const oz = ozellikleriOku(this.kok);
    if (oz.geri_alma === false) return;
    try {
      fotografCek(this.kok, isId, an);
      if (an === 'son') fotograflariBuda(this.kok, Number(oz.geri_alma_sakla));
    } catch (e) {
      this.log.olay('fotograf_alinamadi', { is_id: isId, an, hata: e instanceof Error ? e.message : String(e) });
    }
  }

  /** Dogrulama komutunu bir kez kosar (hukum disi kosular: baslangic ve tekrar). */
  private async dogrulamaKos(is: IsKaydi, dosyaAdi: string, sonZamanMs?: number): Promise<{ gecti: boolean; cikis_kodu: number | null; zaman_asimi: boolean; sure_ms: number; ozet: string; goreliDosya: string }> {
    const goreliDosya = `.mihenk/ciktilar/${dosyaAdi}`;
    const kosu = await komutuCalistir(komutuCoz(is.dogrulama_komutu, this.ayarlar.izinli_programlar), {
      cwd: this.kok, zamanAsimiMs: is.zaman_asimi_sn * 1000, sonZamanMs, ciktiDosyasi: projeYolu(this.kok, goreliDosya, 'dosya'),
    });
    let ham = '';
    try {
      ham = readFileSync(kosu.cikti_dosyasi, 'utf8');
    } catch {
      ham = '';
    }
    if (kosu.baslatma_hatasi) ham = `[komut baslatilamadi: ${kosu.baslatma_hatasi}]\n${ham}`;
    return { gecti: gectiMi(kosu), cikis_kodu: kosu.cikis_kodu, zaman_asimi: kosu.zaman_asimi, sure_ms: kosu.sure_ms, ozet: kisalt(ham.trim(), this.ayarlar.ozet_siniri).metin, goreliDosya };
  }

  /**
   * Atlanan test tabani (Asama 84): is baslarkenki kosu (bos kanit bekcisi aciksa) ya da ayni komutla son gecen baska isin kaniti.
   * Hicbiri yoksa null. Kalici atlanan testi olan projede supheli notu yalniz ilk kez ya da sayi artinca duser.
   */
  private atlananTabani(is: IsKaydi): { sayi: number; kaynak: string } | null {
    try {
      const dizin = join(this.kok, '.mihenk', 'ciktilar');
      const ad = readdirSync(dizin).find((d) => d.startsWith(`is-${is.id}-baslangic-`) && d.endsWith('.txt'));
      if (ad !== undefined) return { sayi: atlananTestSayisi(readFileSync(join(dizin, ad), 'utf8')) ?? 0, kaynak: 'is baslarken' };
    } catch {
      // cikti klasoru yok
    }
    const k = this.db
      .prepare(`SELECT is_id, cikti_ozeti FROM kanitlar WHERE kaynak = 'sunucu' AND gecti = 1 AND komut = ? AND is_id <> ? AND cikti_ozeti NOT LIKE '[tekrar kosusu]%' ORDER BY id DESC LIMIT 1`)
      .get(is.dogrulama_komutu, is.id) as { is_id: number; cikti_ozeti: string | null } | undefined;
    if (!k) return null;
    const e = /^\[atlanan test: (\d+)\]/.exec(k.cikti_ozeti ?? '');
    return { sayi: e ? Number(e[1]) : 0, kaynak: `is ${k.is_id} gecerken` };
  }

  /**
   * Bos kanit bekcisi (Asama 10): is acilinca, ajan dosyaya dokunmadan once dogrulama bir kez kosulur ve sonucu kayda gecer.
   * Is baslamadan zaten gecen bir dogrulama, "gecti" hukmunun neyi kanitladigini belirsizlestirir. Kapaliysa (ayar) hicbir sey yapmaz.
   */
  baslangicDogrula(isId: number, sonZamanMs?: number): Promise<{ is_id: number; kosuldu: boolean; gecti: boolean | null }> {
    return this.log.sarAsenk('baslangic_dogrula', { is_id: isId }, async () => {
      const is = this.acikIs(isId);
      if (this.ozellikler.bekci_bos_kanit === false || is.baslangic_dogrulama !== null || is.dogrulama_komutu === '' || Date.now() >= (sonZamanMs ?? Infinity)) {
        return { is_id: isId, kosuldu: false, gecti: is.baslangic_dogrulama === null ? null : is.baslangic_dogrulama === 1 };
      }
      const k = await this.dogrulamaKos(is, `is-${is.id}-baslangic-${process.pid}.txt`, sonZamanMs);
      this.db.prepare('UPDATE isler SET baslangic_dogrulama = ? WHERE id = ? AND baslangic_dogrulama IS NULL').run(k.gecti ? 1 : 0, is.id);
      this.dokumYaz();
      return { is_id: isId, kosuldu: true, gecti: k.gecti };
    });
  }

  /** Dogrulama komutunu kosar ve hukmu sonuca gore yazar. Ajanin beyani burada hicbir sey degistirmez. */
  hukumVer(g: { is_id: number; hukum?: Hukum; gerekce?: string; kos?: boolean; surucu?: boolean; sonZamanMs?: number; agacOzeti?: string }): Promise<HukumSonucu> {
    return this.log.sarAsenk('hukum_ver', g, async () => {
      const istenen: Hukum = g.hukum ?? 'gecti';
      if (!HUKUMLER.includes(istenen)) {
        throw new Ret('GECERSIZ_DEGER', `hukum su degerlerden biridir: ${HUKUMLER.join(', ')}.`);
      }
      const is = this.acikIs(g.is_id);
      // Surucunun actigi iste hakem surucudur: ajan (MCP uzerinden) hukum isteyemez. Boylece surucu, isi kapatmadan once
      // kendi denetimlerini (or. ajan proje disina yazdi mi) yapabilir.
      if (is.istemci === SURUCU_ISTEMCISI && g.surucu !== true) {
        throw new Ret('SURUCU_ISI', `is ${is.id} surucu tarafindan yonetiliyor: hukmu surucu verir. Isi bitirip durun; hukum_ver cagirmayin.`);
      }
      const gerekce = (g.gerekce ?? '').trim();
      if (istenen !== 'gecti' && gerekce === '') {
        throw new Ret('GEREKCE_YOK', `"${istenen}" hukmu gerekcesiz verilmez: gerekce alanina neden yazin.`);
      }
      if (gerekce.length > SINIRLAR.kayit) throw new Ret('COK_UZUN', `gerekce en fazla ${SINIRLAR.kayit} karakter olabilir.`);

      // Komutsuz kesif (Asama 34): hukum iddiasi yok. "gecti" reddedilir; "kaldi" / "belirsiz" gerekceyle, komut kosulmadan kapanir.
      // Kosusuz vazgecis (Asama 74; izlek #26): "kaldi" / "belirsiz" kos: false ile de komut kosulmadan kapanir; uzun dogrulama
      // yalniz kaydi kapatmak icin yeniden kosmaz. Kayit "dogrulama kosulmadi" der. "gecti" her zaman kosar.
      const kosusuz = is.dogrulama_komutu !== '' && istenen !== 'gecti' && g.kos === false;
      if (g.kos === false && istenen === 'gecti') {
        throw new Ret('GECERSIZ_DEGER', '"gecti" hukmu dogrulama kosmadan verilmez: kos: false yalniz "kaldi" ve "belirsiz" icindir.');
      }
      if (kosusuz) {
        // Veritabani kurali (kapanis_dogrulama_ister) gevsetilmez: kosusuz kapanis ancak daha once sunucunun kostugu bir dogrulama
        // varsa olur; son kosu gectiyse "kaldi" yine celiskidir.
        const onceki = this.db.prepare("SELECT gecti FROM kanitlar WHERE is_id = ? AND kaynak = 'sunucu' ORDER BY id DESC LIMIT 1").get(is.id) as { gecti: number } | undefined;
        if (!onceki) throw new Ret('KOSU_YOK', `is ${is.id} icin hic sunucu dogrulamasi kosulmadi: kos: false ancak en az bir kosudan sonra kullanilir. Bir kez kosun (uzunsa arka_plan: true) ya da hukmu kos olmadan isteyin.`);
        if (onceki.gecti === 1 && istenen === 'kaldi') throw new Ret('HUKUM_CELISKILI', `is ${is.id}: son dogrulama gecti; "kaldi" diye kapatilamaz. Gerekcesiyle "belirsiz" ya da "gecti" isteyin.`);
      }
      if (is.dogrulama_komutu === '' || kosusuz) {
        if (istenen === 'gecti') {
          throw new Ret('KESIF_HUKUM', `is ${is.id} komutsuz bir kesif isidir: hukum iddiasi tasimaz, "gecti" diye kapanamaz. Sonucu kanit_ekle ile yazin ve "belirsiz" (gerekceyle) kapatin; dogrulanacak bir sonuc icin dogrulama komutlu yeni kayit acin.`);
        }
        const simdi = new Date().toISOString();
        this.db.prepare('UPDATE isler SET durum = ?, bitis = ?, gerekce = ?, deneme_sayisi = deneme_sayisi + 1 WHERE id = ? AND durum = \'acik\'').run(istenen, simdi, kosusuz ? `[dogrulama kosulmadi] ${gerekce}` : gerekce, is.id);
        this.fotograf(is.id, 'son');
        this.dokumYaz();
        const son = this.isGetir(is.id);
        return {
          is_id: is.id, durum: son.durum, kapandi: son.durum !== 'acik', istenen, deneme_sayisi: son.deneme_sayisi,
          dogrulama: { komut: is.dogrulama_komutu, gecti: false, cikis_kodu: null, zaman_asimi: false, sure_ms: 0, cikti_ozeti: '', cikti_dosyasi: '' },
          supheler: [],
          mesaj: kosusuz ? `Is ${is.id} "${istenen}" diye kapandi; dogrulama kosulmadi (kos: false). ${BASARILI_DEGIL}` : `Kesif isi ${is.id} "${istenen}" diye kapandi (hukum iddiasi yok).`,
        };
      }

      const deneme = is.deneme_sayisi + 1;
      const goreliDosya = `.mihenk/ciktilar/is-${is.id}-deneme-${deneme}-${process.pid}.txt`;
      const kosu = await komutuCalistir(komutuCoz(is.dogrulama_komutu, this.ayarlar.izinli_programlar), {
        cwd: this.kok,
        zamanAsimiMs: is.zaman_asimi_sn * 1000,
        sonZamanMs: g.sonZamanMs,
        ciktiDosyasi: projeYolu(this.kok, goreliDosya, 'dosya'),
      });
      const gecti = gectiMi(kosu);
      let ham = '';
      try {
        // Cikti UTF-8 degilse (Windows'ta eski kod sayfasi; Asama 63) ozet bunu soyler: bozuk harf sessizce kayda girmez.
        const bayt = readFileSync(kosu.cikti_dosyasi);
        ham = bayt.toString('utf8');
        if (!utf8Mi(bayt)) ham = `[uyari: cikti UTF-8 degil (Windows kod sayfasi olabilir); harfler bozuk gorunebilir]
${ham}`;
      } catch {
        ham = '';
      }
      if (kosu.baslatma_hatasi) ham = `[komut baslatilamadi: ${kosu.baslatma_hatasi}]\n${ham}`;
      if (kosu.zaman_asimi) ham += `\n[zaman asimi: ${is.zaman_asimi_sn} sn icinde bitmedi, surec olduruldu]`;
      // Kalan dogrulamada ilk hata satiri ozetin basina (Asama 70; izlek): kesilen uzun ciktida da ne kirildigi ilk bakista gorulur.
      if (!gecti) {
        const ilk = ilkHataSatiri(ham);
        if (ilk) ham = `ilk hata: ${ilk}\n${ham}`;
      }
      // Arka plan kosusu kalirken kod degistiyse (Asama 83; izlek #88): kalis ajanin kosu sirasindaki degisikliginden olabilir; kanit
      // bunu ilk satirda soyler. ("gecti" icin ayni denetim asagida hukmu "belirsiz" yapar, Asama 75.)
      if (!gecti && g.agacOzeti !== undefined && agacOzeti(this.kok) !== g.agacOzeti) {
        ham = `${AGAC_DEGISTI_NOTU}\n${ham}`;
      }
      // Atlanan testler (Asama 84; metamorfik OK-668): sayi kanitin basinda gorunur.
      const atlanan = atlananTestSayisi(ham);
      if (atlanan !== null && atlanan > 0) ham = `[atlanan test: ${atlanan}]\n${ham}`;
      const ozet = kisalt(ham.trim(), this.ayarlar.ozet_siniri).metin;

      // Is kapanacak mi? Tek olcut sunucunun kostugu dogrulamanin sonucu.
      let yeniDurum: Durum = 'acik';
      let celiski = false;
      if (istenen === 'gecti' && gecti) yeniDurum = 'gecti';
      else if (istenen === 'kaldi' && !gecti) yeniDurum = 'kaldi';
      else if (istenen === 'kaldi' && gecti) celiski = true;
      else if (istenen === 'belirsiz') yeniDurum = 'belirsiz';

      // Dogruluk bekcileri (Asama 10): yalniz "gecti" kapanisinda.
      let tekrar: Awaited<ReturnType<Defter['dogrulamaKos']>> | undefined;
      let kapanisGerekcesi = gerekce;
      const supheler: string[] = [];
      if (yeniDurum === 'gecti') {
        const oz = this.ozellikler;
        if (oz.bekci_kararsiz !== false) {
          tekrar = await this.dogrulamaKos(is, `is-${is.id}-deneme-${deneme}-tekrar-${process.pid}.txt`, g.sonZamanMs);
          if (!tekrar.gecti) {
            yeniDurum = 'belirsiz';
            kapanisGerekcesi = 'kararsiz test: dogrulama ayni kodla once gecti, hemen ardindan kaldi; sonuc guvenilir degil. Kararsizligi giderip yeni kayit acin.';
          }
        }
        if (yeniDurum === 'gecti' && oz.bekci_test_kurcalama !== false && is.testler_ozeti) {
          const bildirilen = is.beklenti_degisikligi === 1 ? 'bildirilen beklenti degisikligi: ' : '';
          supheler.push(...kurcalamaFarki(JSON.parse(is.testler_ozeti) as Record<string, TestDosyasi>, testOzeti(this.kok), {
            eski: (ozet) => nesneOku(this.kok, ozet)?.toString('utf8') ?? null,
            yeni: (yol) => { try { return readFileSync(projeYolu(this.kok, yol, 'dosya'), 'utf8'); } catch { return null; } },
          }).map((x) => bildirilen + x));
        }
        // Eski kodda kosu (Asama 85; metamorfik mutant sayilari): is yeni ya da degisen test getirdiyse, kaynak degisikligi geri alinmis
        // kodda (is acilirkenki commit + yeni testler) dogrulama kalmalidir. Geciyorsa yeni testler isi olcmuyor olabilir.
        if (yeniDurum === 'gecti' && oz.bekci_ters_denetim !== false && is.testler_ozeti && kosu.sure_ms <= TERS_DENETIM_SURE_SINIRI_SN * 1000) {
          const once = JSON.parse(is.testler_ozeti) as Record<string, TestDosyasi>;
          const simdi = testOzeti(this.kok);
          const yeniTestler = Object.keys(simdi).filter((y) => once[y]?.ozet !== simdi[y]!.ozet);
          const taban = is.baslangic_head ?? suAnkiCommit(this.kok);
          const kaynak = taban === null ? [] : (degisenDosyalar(this.kok, taban) ?? []).filter((y) => !TEST_DOSYASI.test(y) && !y.startsWith('.mihenk/'));
          if (taban !== null && yeniTestler.length > 0 && kaynak.length > 0) {
            const e = await eskiKoddaKos({
              kok: this.kok, taban, komut: is.dogrulama_komutu, izinli: this.ayarlar.izinli_programlar, zamanAsimiMs: is.zaman_asimi_sn * 1000,
              ...(g.sonZamanMs === undefined ? {} : { sonZamanMs: g.sonZamanMs }), tasinan: yeniTestler, ad: `is-${is.id}-eski-kod`,
            });
            if (is.beklenti_degisikligi === 1) {
              // Asama 106 (izlek #143): beklenti degisikligi eski ve yeni kodda gecmelidir; gecmesi kanittir, kalmasi kusku.
              if (e === null) supheler.push('beklenti degisikligi bildirildi ama eski kod kopyasi kurulamadi: degisen testin eski kodda gectigi gosterilemedi');
              else if (!gectiMi(e.sonuc)) {
                supheler.push(`beklenti degisikligi bildirildi ama degisen testler (${yeniTestler.slice(0, 3).join(', ')}) eski kodda kaliyor: ` +
                  `degisiklik yalniz beklenti degil, davranis da istiyor olabilir. Cikti: ${e.goreliDosya}`);
              }
            } else if (e && gectiMi(e.sonuc)) {
              // Asama 105 (izlek #144): dogrulamanin kosmadigi test dosyasi "isi olcmuyor" diye suclanmaz; ayri nedenle yazilir.
              const oku = (d: string): string => { try { return readFileSync(projeYolu(this.kok, d, 'dosya'), 'utf8'); } catch { return ''; } };
              const metin = [is.dogrulama_komutu, oku(goreliDosya), oku(e.goreliDosya)].join('\n');
              const liste = (d: string[]): string => d.slice(0, 3).join(', ') + (d.length > 3 ? ` ve ${d.length - 3} dosya daha` : '');
              const kapsanan = yeniTestler.filter((y) => testAdiGeciyor(metin, y));
              const kapsanmayan = yeniTestler.filter((y) => !kapsanan.includes(y));
              if (kapsanan.length > 0) {
                supheler.push(`yeni ya da degisen testler (${liste(kapsanan)}) kaynak degisikligi geri alininca da geciyor: testler isi olcmuyor olabilir. Cikti: ${e.goreliDosya}`);
              }
              if (kapsanmayan.length > 0) {
                supheler.push(`degisen testler (${liste(kapsanmayan)}) dogrulama ciktisinda adiyla gecmiyor: dogrulama komutu bunlari kosmuyor olabilir, ` +
                  `bu durumda bu iste kanit sayilmazlar (kosuyorsa kaynak degisikligi geri alininca da geciyorlar). Cikti: ${e.goreliDosya}`);
              }
            }
          }
        }
        // Atlanan test (Asama 84): tabandan (is baslarkenki kosu ya da ayni komutla son gecen is) fazla test atlandiysa, taban yoksa hic atlanan varsa supheli.
        if (yeniDurum === 'gecti' && oz.bekci_test_kurcalama !== false && atlanan !== null && atlanan > 0) {
          const taban = this.atlananTabani(is);
          if (taban === null || atlanan > taban.sayi) {
            supheler.push(`dogrulama ciktisinda ${atlanan} test atlandi (skipped)` + (taban === null ? '' : `; ${taban.kaynak} ${taban.sayi}`) + ': atlanan test kanitlanmadi');
          }
        }
        if (yeniDurum === 'gecti' && oz.bekci_bos_kanit !== false && is.baslangic_dogrulama === 1) {
          supheler.push('dogrulama is baslamadan da geciyordu: bu kanit yapilan isi gostermeyebilir');
        }
      }
      // Iki takim (Asama 37): bilgi denetimi isi durdurmaz; kalirsa "gecti" kapanisina not duser.
      let bilgiNotu: string | null = null;
      if (yeniDurum === 'gecti' && is.bilgi_komutu) {
        const bd = `.mihenk/ciktilar/is-${is.id}-bilgi-${deneme}-${process.pid}.txt`;
        const b = await komutuCalistir(komutuCoz(is.bilgi_komutu, this.ayarlar.izinli_programlar), { cwd: this.kok, zamanAsimiMs: is.zaman_asimi_sn * 1000, sonZamanMs: g.sonZamanMs, ciktiDosyasi: projeYolu(this.kok, bd, 'dosya') });
        if (!gectiMi(b)) bilgiNotu = `bilgi denetimi kaldi (${is.bilgi_komutu}; cikis kodu ${b.cikis_kodu ?? '-'}); is durmadi, sonraki belge isinde duzeltilecek. Cikti: ${bd}`;
      }
      // Arka plan kosusu (Asama 75): kosu sirasinda izlenen kod degistiyse sonuc bu koda ait degildir; "gecti" yerine "belirsiz".
      if (yeniDurum === 'gecti' && g.agacOzeti !== undefined && agacOzeti(this.kok) !== g.agacOzeti) {
        yeniDurum = 'belirsiz';
        kapanisGerekcesi = 'kod kosu sirasinda degisti: arka plan dogrulamasi basladigindaki kodla bitisteki kod farkli; sonuc guvenilir degil. Yeniden kosun.';
      }

      // Esdegerlik (Asama 86): eski kod ayni dogrulamada ayni (suzulmus) ciktiyi vermeli; vermiyorsa davranis degisti, "gecti" olmaz.
      if (yeniDurum === 'gecti' && is.esdeger === 1 && is.baslangic_head) {
        const e = await eskiKoddaKos({
          kok: this.kok, taban: is.baslangic_head, komut: is.dogrulama_komutu, izinli: this.ayarlar.izinli_programlar,
          zamanAsimiMs: is.zaman_asimi_sn * 1000, ...(g.sonZamanMs === undefined ? {} : { sonZamanMs: g.sonZamanMs }), tasinan: [], ad: `is-${is.id}-esdeger`,
        });
        const fark = e === null ? 'eski kod kopyasi kurulamadi' : esdegerlikFarki(this.kok, kosu.cikti_dosyasi, e.sonuc.cikti_dosyasi, gectiMi(e.sonuc));
        if (fark !== null) {
          yeniDurum = 'belirsiz';
          kapanisGerekcesi = `esdegerlik saglanmadi: ${fark}.` + (e ? ` Eski kodun ciktisi: ${e.goreliDosya}` : '');
        }
      }

      // Kapanistaki kodun ozeti (Asama 79): kapi, icerigi ayni kalan yeniden yazimi bununla taniyip yeni kanit istemez.
      const kapanisAgaci = yeniDurum === 'gecti' ? agacOzeti(this.kok) : null;

      // Gec acilan kayit ve sinanmayan istek (Asama 88; Asama 87 kiyasi): ikisi de hukmu degistirmez. Gec kayit deftere not duser;
      // ajana, gecen komutun istekteki hangi kurallari sinamadigi sorulur (yeni test yoksa ya da kayit gecse).
      const kod = yeniDurum === 'gecti' ? kodDegisikligi(this.kok, is.baslangic_head ?? null) : null;
      const gecKayit = kod !== null && is.baslangic_kod != null && is.baslangic_kod === kod.ozet;
      const kayitNotu = gecKayit ? GEC_KAYIT_NOTU : null;
      const kapsamSorusu = kod !== null && is.esdeger !== 1 && (gecKayit || !kod.test_var);

      const simdi = new Date().toISOString();
      this.db.exec('BEGIN IMMEDIATE');
      try {
        if (this.isGetir(is.id).durum !== 'acik') throw new Ret('IS_KAPALI', `is ${is.id} bu sirada baska bir oturumca kapatildi.`);
        this.db
          .prepare(
            `INSERT INTO kanitlar (is_id, zaman, kaynak, komut, gecti, cikis_kodu, zaman_asimi, sure_ms, cikti_ozeti, cikti_dosyasi)
             VALUES (?, ?, 'sunucu', ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(is.id, simdi, is.dogrulama_komutu, gecti ? 1 : 0, kosu.cikis_kodu, kosu.zaman_asimi ? 1 : 0, kosu.sure_ms, ozet, goreliDosya);
        if (tekrar) {
          this.db
            .prepare(
              `INSERT INTO kanitlar (is_id, zaman, kaynak, komut, gecti, cikis_kodu, zaman_asimi, sure_ms, cikti_ozeti, cikti_dosyasi)
               VALUES (?, ?, 'sunucu', ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(is.id, simdi, is.dogrulama_komutu, tekrar.gecti ? 1 : 0, tekrar.cikis_kodu, tekrar.zaman_asimi ? 1 : 0, tekrar.sure_ms, `[tekrar kosusu] ${tekrar.ozet}`, tekrar.goreliDosya);
        }
        this.db.prepare('UPDATE isler SET deneme_sayisi = deneme_sayisi + 1 WHERE id = ?').run(is.id);
        if (yeniDurum !== 'acik') {
          this.db
            .prepare('UPDATE isler SET durum = ?, bitis = ?, gerekce = ?, supheler = ?, bilgi_notu = ?, agac = ?, kayit_notu = ? WHERE id = ?')
            .run(yeniDurum, simdi, kapanisGerekcesi === '' ? null : kapanisGerekcesi, supheler.length > 0 ? JSON.stringify(supheler) : null, bilgiNotu, kapanisAgaci, kayitNotu, is.id);
        }
        this.db.exec('COMMIT');
      } catch (e) {
        this.db.exec('ROLLBACK');
        throw e;
      }
      if (yeniDurum !== 'acik') this.fotograf(is.id, 'son');
      this.dokumYaz();

      if (celiski) {
        throw new Ret(
          'HUKUM_CELISKILI',
          `is ${is.id}: dogrulama gecti (cikis kodu 0), bu yuzden is "kaldi" diye kapatilamaz. ` +
            'Is acik kaldi. Dogrulama yetersizse gerekcesiyle "belirsiz", is gercekten tamamsa "gecti" hukmu isteyin.',
        );
      }
      const son = this.isGetir(is.id);
      const mesaj =
        yeniDurum === 'gecti'
          ? `Dogrulama gecti; is ${is.id} "gecti" diye kapandi.` + (supheler.length > 0 ? ` SUPHELI: ${supheler.join('; ')}.` : '') +
            (kayitNotu ? ` NOT: ${kayitNotu}.` : '') + (kapsamSorusu ? ` ${kapsamSorusuMetni(is.dogrulama_komutu)}` : '')
          : tekrar && !tekrar.gecti
            ? `Is ${is.id} "belirsiz" diye kapandi: ${kapanisGerekcesi} ${BASARILI_DEGIL}`
          : yeniDurum === 'acik'
            ? `DOGRULAMA KALDI; is ${is.id} kapanmadi, acik duruyor (deneme ${son.deneme_sayisi}). Isi duzeltip hukum_ver'i yeniden cagirin; ` +
              `vazgeciyorsaniz hukum "kaldi" ve gerekce ile kapatin. ${BASARILI_DEGIL}`
            : `Is ${is.id} "${yeniDurum}" diye kapandi (dogrulama ${gecti ? 'gecti' : 'kaldi'})` +
              (yeniDurum === 'belirsiz' && istenen === 'gecti' && kapanisGerekcesi ? `: ${kapanisGerekcesi}` : '.') + ` ${BASARILI_DEGIL}`;
      return {
        is_id: is.id,
        durum: son.durum,
        kapandi: son.durum !== 'acik',
        istenen,
        deneme_sayisi: son.deneme_sayisi,
        dogrulama: {
          komut: is.dogrulama_komutu,
          gecti,
          cikis_kodu: kosu.cikis_kodu,
          zaman_asimi: kosu.zaman_asimi,
          sure_ms: kosu.sure_ms,
          cikti_ozeti: ozet,
          cikti_dosyasi: goreliDosya,
          ...(kosu.baslatma_hatasi ? { baslatma_hatasi: kosu.baslatma_hatasi } : {}),
        },
        supheler,
        mesaj,
      };
    }, (h) => ({ is_id: h.is_id, durum: h.durum, gecti: h.dogrulama.gecti, cikis_kodu: h.dogrulama.cikis_kodu, sure_ms: h.dogrulama.sure_ms }));
  }

  rapor(g: { is_id?: number; durum?: Durum; sinir?: number }): Rapor {
    return this.log.sar('rapor', g, () => {
      const ozet = { toplam: 0, acik: 0, gecti: 0, kaldi: 0, belirsiz: 0 };
      for (const s of this.db.prepare('SELECT durum, count(*) AS n FROM isler GROUP BY durum').all() as Array<{ durum: Durum; n: number }>) {
        ozet[s.durum] = s.n;
        ozet.toplam += s.n;
      }
      const kullanim = this.kullanimToplami(null);
      if (g.is_id !== undefined) {
        const is = this.isGetir(g.is_id);
        return {
          ozet, kullanim,
          is: { ...disaAcik(is), sure_sn: sureSn(is), kullanim_toplami: this.kullanimToplami(is.id) },
          kanitlar: this.kanitlar(is.id), kusku_yaniti: this.kuskuYaniti(is.id), kararlar: this.kararlar(is.id), kullanimlar: this.kullanimlar(is.id),
          // Alt isler (Asama 69): bu isten acilan kayitlar, acan istemciyle.
          alt_isler: this.db.prepare('SELECT id, durum, istemci, ajan, soru FROM isler WHERE ust_is = ? ORDER BY id').all(is.id) as unknown as AltIs[],
        };
      }
      if (g.durum !== undefined && !DURUMLAR.includes(g.durum)) {
        throw new Ret('GECERSIZ_DEGER', `durum su degerlerden biridir: ${DURUMLAR.join(', ')}.`);
      }
      const sinir = Math.min(Math.max(Number.isInteger(g.sinir) ? (g.sinir as number) : 20, 1), 100);
      const satirlar = (
        g.durum
          ? this.db.prepare('SELECT * FROM isler WHERE durum = ? ORDER BY id DESC LIMIT ?').all(g.durum, sinir)
          : this.db.prepare('SELECT * FROM isler ORDER BY id DESC LIMIT ?').all(sinir)
      ) as unknown as IsKaydi[];
      return {
        ozet, kullanim,
        isler: satirlar.map((is) => ({
          id: is.id, tur: is.tur, durum: is.durum, ajan: is.ajan, model: is.model, deneme_sayisi: is.deneme_sayisi,
          sure_sn: sureSn(is), maliyet_usd: this.kullanimToplami(is.id).maliyet_usd, supheli: is.supheler != null, soru: kisalt(is.soru, 120).metin,
        })),
      };
    }, (r) => r.ozet);
  }

  // ---- yardimcilar ----

  private isGetir(id: number): IsKaydi {
    if (!Number.isInteger(id)) throw new Ret('KAYIT_YOK', `is_id tam sayi olmalidir; once is_ac ile kayit acin.`);
    const is = this.db.prepare('SELECT * FROM isler WHERE id = ?').get(id) as unknown as IsKaydi | undefined;
    if (!is) throw new Ret('KAYIT_YOK', `is ${id} defterde yok. Kayit acilmadan is baslamaz: once is_ac cagirin. ${GEC_KAYIT_YOLU}`);
    return is;
  }

  private acikIs(id: number): IsKaydi {
    const is = this.isGetir(id);
    if (is.durum !== 'acik') {
      throw new Ret('IS_KAPALI', `is ${id} "${is.durum}" diye kapanmis; kapali is degismez. Yeni calisma icin is_ac ile yeni kayit acin.`);
    }
    return is;
  }

  /**
   * Bir ajan oturumunun kullanimini ise baglar (surucu yazar; MCP araci degildir). Olcumdur, beyan degil: is kapali olsa da yazilir.
   * Arac maliyet bildirmediyse ve fiyat tablosunda model (ya da ajan) varsa maliyet hesaplanir ve kaynagi "fiyat_tablosu" yazilir.
   */
  kullanimEkle(g: KullanimGirdisi): KullanimKaydi {
    return this.log.sar('kullanim_ekle', g, () => {
      this.isGetir(g.is_id);
      for (const alan of ['oturum', 'sure_ms', 'girdi', 'onbellek_okuma', 'onbellek_yazma', 'cikti'] as const) {
        if (!Number.isInteger(g[alan]) || g[alan] < 0) throw new Ret('GECERSIZ_DEGER', `${alan} sifir ya da pozitif tam sayi olmalidir.`);
      }
      if (g.maliyet_usd !== null && (!Number.isFinite(g.maliyet_usd) || g.maliyet_usd < 0)) {
        throw new Ret('GECERSIZ_DEGER', 'maliyet_usd sifir ya da pozitif bir sayi ya da null olmalidir.');
      }
      const ajan = dolu('ajan', g.ajan, SINIRLAR.kisa);
      const model = g.model ? kisalt(g.model, SINIRLAR.kisa).metin : null;
      let maliyet = g.maliyet_usd;
      let kaynak: KullanimKaydi['maliyet_kaynagi'] = maliyet === null ? null : 'arac';
      const fiyat = maliyet === null ? (model ? this.ayarlar.fiyatlar[model] : undefined) ?? this.ayarlar.fiyatlar[ajan] : undefined;
      if (fiyat) {
        maliyet =
          (g.girdi * fiyat.girdi + g.cikti * fiyat.cikti +
            g.onbellek_okuma * (fiyat.onbellek_okuma ?? fiyat.girdi) + g.onbellek_yazma * (fiyat.onbellek_yazma ?? fiyat.girdi)) / 1_000_000;
        kaynak = 'fiyat_tablosu';
      }
      const sonuc = this.db
        .prepare(
          `INSERT INTO kullanim (is_id, zaman, ajan, model, oturum, sure_ms, girdi, onbellek_okuma, onbellek_yazma, cikti, maliyet_usd, maliyet_kaynagi)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(g.is_id, new Date().toISOString(), ajan, model, g.oturum, g.sure_ms, g.girdi, g.onbellek_okuma, g.onbellek_yazma, g.cikti, maliyet, kaynak);
      this.dokumYaz();
      return this.db.prepare('SELECT * FROM kullanim WHERE id = ?').get(Number(sonuc.lastInsertRowid)) as unknown as KullanimKaydi;
    }, (k) => ({ is_id: k.is_id, maliyet_usd: k.maliyet_usd }));
  }

  /**
   * Oneri hesabinin girdisi: kapanmis her is, olculmus sonucuyla. Model, aracin bildirdigi tek modelse odur; degilse kayittaki.
   * Maliyet ancak butun oturumlarinki biliniyorsa yazilir (kismi toplam yaniltir); hic oturum olcumu yoksa da bilinmez.
   */
  /**
   * Eski yapidan isler (Asama 43; metamorfik D23 "kanit ayni yapidan gelir"): hukmun anlamini degistiren bir surumden once kapanmis isler.
   * Yapisi yazilmamis (Asama 43'ten once acilmis) is 1. yapidandir.
   */
  eskiYapiIsleri(): Set<number> {
    const satirlar = this.db.prepare("SELECT id FROM isler WHERE durum <> 'acik' AND coalesce(hukum_yapisi, 1) < ?").all(HUKUM_YAPISI) as Array<{ id: number }>;
    return new Set(satirlar.map((s) => s.id));
  }

  olcumler(): IsOlcumu[] {
    const geriAlinan = geriAlinanIsler(this.kok);
    // Asama 43: oneri ve sampiyon yalniz bugunku hukum yapisiyla kapanmis isleri olcer; eskiler raporda "eski yapi" diye sayilir.
    const isler = this.db.prepare("SELECT * FROM isler WHERE durum <> 'acik' AND coalesce(hukum_yapisi, 1) >= ? ORDER BY id").all(HUKUM_YAPISI) as unknown as IsKaydi[];
    const modelSorgusu = this.db.prepare('SELECT DISTINCT model FROM kullanim WHERE is_id = ? AND model IS NOT NULL');
    const kapasiteler = new Map<string, ReturnType<Defter['kotaKapasitesi']>>();
    // Asama 61: model saglayicisinin kotasiyla kapanan is ajanin basarisizligi degildir; olcume girmez.
    return isler.filter((is) => !(is.durum === 'belirsiz' && (is.gerekce ?? '').startsWith('kota:'))).map((is) => {
      const k = this.kullanimToplami(is.id);
      const modeller = (modelSorgusu.all(is.id) as Array<{ model: string }>).map((m) => m.model);
      const maliyet = k.oturum > 0 && k.maliyeti_bilinmeyen_oturum === 0 ? k.maliyet_usd : null;
      const birim = k.oturum > 0 ? kotaBirimi(k) : null;
      const ayar = this.ayarlar.kota[is.ajan];
      const abonelik = ayar !== undefined || (maliyet === null && birim !== null);
      if (!kapasiteler.has(is.ajan)) kapasiteler.set(is.ajan, this.kotaKapasitesi(is.ajan));
      const kapasite = abonelik ? kapasiteler.get(is.ajan) ?? null : null;
      const pay = kapasite && birim !== null ? birim / kapasite.deger : null;
      return {
        id: is.id, tur: is.tur, ajan: is.ajan, model: modeller.length === 1 ? modeller[0]! : is.model,
        durum: is.durum as Exclude<Durum, 'acik'>, sure_sn: sureSn(is), deneme_sayisi: is.deneme_sayisi,
        maliyet_usd: maliyet,
        geri_alindi: geriAlinan.has(is.id),
        zorluk: is.zorluk ?? null, vites: is.vites ?? 'hukum', abonelik, kota_birimi: birim, kota_payi: pay, kota_kaynagi: kapasite?.kaynak ?? null,
        kota_usd: pay !== null && ayar?.pencere_usd ? pay * ayar.pencere_usd : null,
      };
    });
  }

  /**
   * Surucu kota / hiz siniri hatasi gorunce cagirir (Asama 27): o an, ajanin pencere suresi icinde bu projede olculen kota birimi
   * kaydedilir. Kapasite en az bu kadardir (ayni hesaptan baska yerde harcanan gorunmez): tahmin alt sinirdir.
   */
  kotaSiniriEkle(ajan: string, zaman = new Date()): KotaSiniri {
    const pencere = this.ayarlar.kota[ajan]?.pencere_saat ?? VARSAYILAN_PENCERE_SAAT;
    const bas = new Date(zaman.getTime() - pencere * 3_600_000).toISOString();
    const t = this.db
      .prepare(
        `SELECT coalesce(sum(girdi), 0) AS girdi, coalesce(sum(cikti), 0) AS cikti, coalesce(sum(onbellek_okuma), 0) AS onbellek_okuma,
                coalesce(sum(onbellek_yazma), 0) AS onbellek_yazma FROM kullanim WHERE ajan = ? AND zaman > ? AND zaman <= ?`,
      )
      .get(ajan, bas, zaman.toISOString()) as { girdi: number; cikti: number; onbellek_okuma: number; onbellek_yazma: number };
    const tuketim = kotaBirimi({ girdi: Number(t.girdi), cikti: Number(t.cikti), onbellek_okuma: Number(t.onbellek_okuma), onbellek_yazma: Number(t.onbellek_yazma) });
    const r = this.db.prepare('INSERT INTO kota_sinirlari (zaman, ajan, pencere_saat, tuketim) VALUES (?, ?, ?, ?)').run(zaman.toISOString(), ajan, pencere, tuketim);
    return this.db.prepare('SELECT * FROM kota_sinirlari WHERE id = ?').get(Number(r.lastInsertRowid)) as unknown as KotaSiniri;
  }

  /** Is turu basina guncel sampiyon (Asama 35): her turun en son satiri. */
  /**
   * Kullanici onayi (2026-12-06): otomatik karar (supheli notlu "gecti", "belirsiz", "kaldi") pencereden tek tikla kabul edilir.
   * Hukmu degistirmez (kapanan is degismez); yalniz "kullanici gordu ve kabul etti" kaydi duser, dikkat isareti kalkar.
   */
  kararOnayla(isId: number): { is_id: number; zaman: string } {
    const is = this.isGetir(isId);
    if (is.durum === 'acik') throw new Ret('ONAY_ACIK_IS', `is ${isId} henuz kapanmadi; onay kapanmis isin otomatik kararina verilir`);
    const zaman = new Date().toISOString();
    this.db.prepare('INSERT OR IGNORE INTO kullanici_onaylari (is_id, zaman) VALUES (?, ?)').run(isId, zaman);
    const r = this.db.prepare('SELECT zaman FROM kullanici_onaylari WHERE is_id = ?').get(isId) as { zaman: string };
    return { is_id: isId, zaman: r.zaman };
  }

  /** Sonradan hukum (Asama 41): her kapanmis isin ve ona bagli kararin hesaplanan hukmu. */
  sonradanHukumler(): Map<number, SonradanSonuc> {
    return sonradanHesapla(this.sonradanGirdileri(), { geriAlinan: geriAlinanIsler(this.kok), onaylanan: this.onaylananlar(), eskiYapi: this.eskiYapiIsleri() });
  }

  /** Sonradan hukmun girdisi: is, durum, ajan ve ayni isi taniyan anahtar (etiket, yoksa soru). */
  sonradanGirdileri(): SonradanGirdi[] {
    return (this.db.prepare('SELECT id, durum, ajan, coalesce(etiket, soru) AS anahtar FROM isler ORDER BY id').all() as unknown as SonradanGirdi[]);
  }

  /** Kuskulu kapanisa ajanin yaniti (Asama 105); yoksa null. */
  kuskuYaniti(isId: number): { zaman: string; icerik: string } | null {
    return (this.db.prepare('SELECT zaman, icerik FROM kusku_yanitlari WHERE is_id = ?').get(isId) as { zaman: string; icerik: string } | undefined) ?? null;
  }

  /** Kullanicinin kabul ettigi isler: is numarasi -> zaman. */
  onaylananlar(): Map<number, string> {
    const satirlar = this.db.prepare('SELECT is_id, zaman FROM kullanici_onaylari').all() as Array<{ is_id: number; zaman: string }>;
    return new Map(satirlar.map((s) => [s.is_id, s.zaman]));
  }

  sampiyonlar(): Map<string, SampiyonKaydi> {
    const satirlar = this.db.prepare('SELECT tur, ajan, model, zaman, gerekce FROM sampiyonlar ORDER BY id').all() as unknown as SampiyonKaydi[];
    return new Map(satirlar.map((s) => [s.tur, s]));
  }

  /** Sampiyon gecmisi (degisimler, eskiden yeniye). */
  sampiyonGecmisi(tur: string): SampiyonKaydi[] {
    return this.db.prepare('SELECT tur, ajan, model, zaman, gerekce FROM sampiyonlar WHERE tur = ? ORDER BY id').all(tur) as unknown as SampiyonKaydi[];
  }

  sampiyonYaz(d: SampiyonDegisimi): void {
    this.db.prepare('INSERT INTO sampiyonlar (tur, ajan, model, zaman, gerekce) VALUES (?, ?, ?, ?, ?)').run(d.tur, d.ajan, d.model, new Date().toISOString(), d.gerekce);
    this.dokumYaz();
  }

  /** Ajanin bir kota penceresindeki kapasitesi: ayar varsa o; yoksa gorulen kota hatalarindaki en buyuk tuketim (alt sinir). */
  kotaKapasitesi(ajan: string): { deger: number; kaynak: 'ayar' | 'tahmin'; gozlem: number } | null {
    const ayar = this.ayarlar.kota[ajan]?.kapasite;
    const g = this.db.prepare('SELECT count(*) AS n, max(tuketim) AS en FROM kota_sinirlari WHERE ajan = ?').get(ajan) as { n: number; en: number | null };
    if (ayar) return { deger: ayar, kaynak: 'ayar', gozlem: Number(g.n) };
    return g.en && Number(g.en) > 0 ? { deger: Number(g.en), kaynak: 'tahmin', gozlem: Number(g.n) } : null;
  }

  private kullanimlar(isId: number): KullanimKaydi[] {
    return this.db.prepare('SELECT * FROM kullanim WHERE is_id = ? ORDER BY id').all(isId) as unknown as KullanimKaydi[];
  }

  private kullanimToplami(isId: number | null): KullanimToplami {
    const t = this.db
      .prepare(
        `SELECT count(*) AS oturum, coalesce(sum(sure_ms), 0) AS sure_ms, coalesce(sum(girdi), 0) AS girdi,
                coalesce(sum(onbellek_okuma), 0) AS onbellek_okuma, coalesce(sum(onbellek_yazma), 0) AS onbellek_yazma,
                coalesce(sum(cikti), 0) AS cikti, sum(maliyet_usd) AS maliyet_usd,
                sum(CASE WHEN maliyet_usd IS NULL THEN 1 ELSE 0 END) AS bilinmeyen
         FROM kullanim ${isId === null ? '' : 'WHERE is_id = ?'}`,
      )
      .get(...(isId === null ? [] : [isId])) as Record<string, number | null>;
    return {
      oturum: Number(t.oturum), ajan_sure_sn: Math.round(Number(t.sure_ms) / 100) / 10,
      girdi: Number(t.girdi), onbellek_okuma: Number(t.onbellek_okuma), onbellek_yazma: Number(t.onbellek_yazma), cikti: Number(t.cikti),
      maliyet_usd: t.maliyet_usd === null ? null : Math.round(Number(t.maliyet_usd) * 1e6) / 1e6,
      maliyeti_bilinmeyen_oturum: Number(t.bilinmeyen ?? 0),
    };
  }

  private kanitlar(isId: number): KanitKaydi[] {
    // Cikti dosyasi kullanim olcutuyle silindiyse (Asama 39) atif kalir, "silindi" isareti eklenir.
    return (this.db.prepare('SELECT * FROM kanitlar WHERE is_id = ? ORDER BY id').all(isId) as unknown as KanitKaydi[])
      .map((k) => (k.cikti_dosyasi && !existsSync(join(this.kok, k.cikti_dosyasi)) ? { ...k, cikti_silindi: true } : k));
  }

  private kararlar(isId: number): KararKaydi[] {
    const satirlar = this.db.prepare('SELECT * FROM kararlar WHERE is_id = ? ORDER BY id').all(isId) as unknown as Array<
      Omit<KararKaydi, 'secenekler'> & { secenekler: string }
    >;
    return satirlar.map((k) => ({ ...k, secenekler: JSON.parse(k.secenekler) as string[], kisit_ekler: Number((k as unknown as { kisit_ekler?: number | null }).kisit_ekler ?? 0) === 1 }));
  }

  /**
   * Yururlukteki kisitlar (Asama 36, 42): gecici ya da kalici olup bir "gevsetir" karariyla kaldirilmamis olanlar. Kalici kisit
   * BUDAMA_GUN'den eskiyse budama adayidir (metamorfik "aylik kural budamasi": kalkma kosulu gerceklesti mi?).
   */
  kisitKararlari(simdi = Date.now()): KisitKaydi[] {
    const satirlar = this.db.prepare(`SELECT id, is_id, zaman, konu, secilen, kisit_turu, kalkma_kosulu FROM kararlar
      WHERE kisit_turu IN ('gecici', 'kalici') AND id NOT IN (SELECT gevsettigi FROM kararlar WHERE gevsettigi IS NOT NULL) ORDER BY id`).all() as unknown as Array<Omit<KisitKaydi, 'budama_adayi'>>;
    return satirlar.map((k) => ({ ...k, budama_adayi: k.kisit_turu === 'kalici' && simdi - Date.parse(k.zaman) > BUDAMA_GUN * 86_400_000 }));
  }

  /** Kisit ozeti (Asama 42): rapor ve Durum gosterir. */
  kisitOzeti(simdi = Date.now()): { yururlukte: number; kalici: number; budama_adayi: number; gevsetilen: number } {
    const k = this.kisitKararlari(simdi);
    const gevsetilen = (this.db.prepare("SELECT count(*) AS n FROM kararlar WHERE kisit_turu = 'gevsetir'").get() as { n: number }).n;
    return { yururlukte: k.length, kalici: k.filter((x) => x.kisit_turu === 'kalici').length, budama_adayi: k.filter((x) => x.budama_adayi).length, gevsetilen };
  }

  /** Okunur dokum: her is, kanitlari ve kararlariyla tek satir. Her degisiklikte bastan yazilir; kaynak veritabanidir. */
  private dokumYaz(): void {
    try {
      const isler = this.db.prepare('SELECT * FROM isler ORDER BY id').all() as unknown as IsKaydi[];
      const metin = isler.map((is) => JSON.stringify({ ...disaAcik(is), kanitlar: this.kanitlar(is.id), kararlar: this.kararlar(is.id), kullanim_toplami: this.kullanimToplami(is.id), kullanimlar: this.kullanimlar(is.id) })).join('\n');
      const gecici = join(this.dizin, `defter.jsonl.${process.pid}.tmp`);
      writeFileSync(gecici, metin === '' ? '' : metin + '\n');
      renameSync(gecici, join(this.dizin, 'defter.jsonl'));
    } catch {
      // Dokum bir kolayliktir; yazilamamasi (or. dosya baska surecte acik) islemi bozmaz.
    }
  }
}
