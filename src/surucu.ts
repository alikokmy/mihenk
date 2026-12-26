// Surucu (dis dongu): is listesini sirayla ajanlara verir ve liste bitene dek surdurur (Ilke 2).
//   - her is temiz bir bassiz oturumda baslar; isin durumu baglamda degil defterdedir;
//   - isin bittigine ajan degil surucu karar verir: dogrulama komutunu defter kosar;
//   - ajan takilirsa, cokerse ya da baglami sisirirse oturum kapatilir, yenisi devir notuyla acilir;
//   - sinirli denemeden sonra is "takildi" diye kapatilir ve siradakine gecilir: liste tek is yuzunden durmaz;
//   - ajan yalniz kendisine verilen proje klasorunde calisir; baska yerde degisiklik gorulurse is gecersiz sayilir.
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { statfsSync } from 'node:fs';
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync, writeSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AJANLAR, istemiYerlestir, saglayiciHatasi, UCRETSIZ_YEDEK, ucretsizKotaMi, type AjanTanimi } from './ajanlar.js';
import { Defter, SURUCU_ISTEMCISI, type Durum, type IsGorunumu, type Zorluk } from './defter.js';
import { agaciOldur, gectiMi, komutuCalistir, komutuCoz } from './dogrulama.js';
import { Ret } from './hata.js';
import { depoDurumu, gonderimHedefi, sakla, saklamaBasi, saklamaSonu, SAKLAMA_KIPLERI, type SaklamaKipi } from './saklama.js';
import { etkilenenler } from './secim.js';
import { ayarlariOku } from './ayar.js';
import { t } from './dil.js';
import { bildir } from './bildirim.js';
import { ajanSec, ONERI_AJANI, VARSAYILAN_KESIF_ORANI } from './kesif.js';
import { projeOneriAyarlari } from './oneri.js';
import { projeOnerisi } from './proje-onerisi.js';
import { raporYaz } from './rapor.js';
import { baglantiOlc } from './mcp-olcum.js';
import { ciktilariTemizle } from './temizlik.js';
import { oturumSorunu, testOnceYazdir, type TestOnceSonucu } from './test-once.js';
import { projeYolu } from './proje-yolu.js';
import { doktor } from './doktor.js';
import { kur } from './kur.js';
import { kisalt } from './sinir.js';
import { sinirliEkle } from './sinirli-gunluk.js';
import { beklenenAcik, isKimligi } from './liste-kimlik.js';
import { EKRAN_BETIGI, EKRAN_MODULU, EKRAN_ZAMAN_ASIMI_SN, ekranBulgulari, girisSayfasi, hataOzu, type EkranSonucu } from './ekran.js';
import { butunMetni, ekranIsi, isleriAyikla, kapsamOku } from './fikir.js';
import { denetciIstemi, EKRAN_TEST_KOPRUSU, eksikleriAyikla, ekIsleriOku, ekIsYaz, kabulIstemi, kabulParcalari, kalanKomutlar, onarimDerinligi, onarimMi, parcalamaIstemi, PARALEL_TEST, testCiktisi, testKomutlari, testleriTopla, yayilmaIstemi, type EkIs } from './denetci.js';
import { planlamaKos } from './kapsam.js';
import { yardimciOturum, yarimYardimciyiGeriAl } from './devam.js';
import { fotograflariBirak, fotografTut, geriAl } from './geri.js';
import { uyarla, uyarlamaIstemi, type EskiIs } from './uyarla.js';
import { ekranNedeni, etkiAnalizi, etkiMetni, isOncesi, isOncesindeKos, testNedeni, yalnizTestDegisti } from './neden.js';
import { bekleyenProgramlar, istekAl, izinliProgramlari, KURULUM_ISTEGI, KURULUM_YASAGI, kuruluProgramlar, yeniProgramlar } from './kurulum.js';

export interface ListeIsi {
  /** Listedeki kalici kimlik; verilmezse soru ve dogrulama komutundan turetilir. */
  kimlik?: string;
  tur: string;
  soru: string;
  beklenti: string;
  yanlissa: string;
  /** Bos ya da yoksa is "komutsuz"dur (Asama 32): ajan once kabul testini yazar, kayit o testin komutuyla acilir. */
  dogrulama_komutu?: string;
  ajan?: string;
  zaman_asimi_sn?: number;
  /** Isin zorlugu (Asama 28): kolay, orta, zor. Oneri ajanlari ayni zorluk karisiminda karsilastirir. */
  zorluk?: Zorluk;
  /** Bilgi denetimi (Asama 37): kalirsa is durmaz, kayda not duser. */
  bilgi_komutu?: string;
  /** Bilinen bir kusuru gideren is (Asama 34, "once kusur"): listede nerede olursa olsun once yurutulur. */
  kusur?: boolean;
  /** Is ailesi (Asama 33) ve sonuc kotu cikarsa ikiye bolme plani (aile verilirse zorunlu). */
  aile?: string;
  bolme_plani?: string;
  /** Kullanicinin varligini isteyen adim (push, yayimlama, odeme; Asama 57): surucu baslatmaz, kuyruk kurali beklemez. */
  insan?: boolean;
  /** Bu is, kimligi verilen is "gecti" kapanmadan siraya girmez (Asama 77). */
  bekler?: string;
  /** Isin ciktigi fikir (Asama 92): ajan asil istegi ve kardes isleri gorur; program her denemeden sonra ekranda denenir. */
  fikir?: string;
}

export interface IsListesi {
  ajan?: string;
  saklama?: SaklamaKipi;
  uyanik_tut?: boolean;
  /** Projenin butun test takimi (gerileme tabani, Asama 11). Yoksa package.json'da test betigi varsa "npm test". */
  gerileme_komutu?: string;
  gerileme_zaman_asimi_sn?: number;
  /**
   * Tavanlar (Asama 12). Is tavani asilinca is "belirsiz (butce)" kapanir, liste surer; liste tavani asilinca liste durur (yeniden
   * baslatilinca kaldigi yerden surer). Her ajan oturumundan once denetlenir. Dolar tavani yalniz maliyeti bilinen oturumlari sayar.
   */
  butce_usd?: number;
  is_butce_usd?: number;
  sure_tavani_dk?: number;
  is_sure_tavani_dk?: number;
  /** Model saglayicisi hiz siniri / kota hatasi verince bekleme (dakika, varsayilan 15) ve en cok kac kez beklenecegi (varsayilan 4). */
  kota_bekleme_dk?: number;
  kota_bekleme_sayisi?: number;
  /** Bir is icin en fazla kac ajan oturumu (dogrulama kaldikca); varsayilan 3. Komut satirinda --deneme. */
  deneme_siniri?: number;
  /** Baglam esigi yuzunden en fazla kac devir; varsayilan 3. */
  devir_siniri?: number;
  /** Tek ajan oturumunun en uzun suresi (dakika); varsayilan 15. Komut satirinda --oturum-sn. */
  oturum_dk?: number;
  /** Oturum baglami bu kadar token'i asarsa devredilir; varsayilan 120000. Komut satirinda --baglam-esigi. */
  baglam_esigi?: number;
  isler: ListeIsi[];
}

/** Listenin ayar alanlari: pencerenin "Liste ayarlari" bolumu bunlardan cizilir (Asama 30). Bos: varsayilan / Ayarlar sekmesi. */
export interface ListeAlani {
  ad: Exclude<keyof IsListesi, 'isler' | 'ajan'>;
  tur: 'sayi' | 'ondalik' | 'metin' | 'secim' | 'evet_hayir';
  en_az?: number;
  en_cok?: number;
  secenekler?: readonly string[];
}
export const LISTE_ALANLARI: readonly ListeAlani[] = [
  { ad: 'butce_usd', tur: 'ondalik', en_az: 0 },
  { ad: 'is_butce_usd', tur: 'ondalik', en_az: 0 },
  { ad: 'sure_tavani_dk', tur: 'sayi', en_az: 1, en_cok: 100_000 },
  { ad: 'is_sure_tavani_dk', tur: 'sayi', en_az: 1, en_cok: 100_000 },
  { ad: 'deneme_siniri', tur: 'sayi', en_az: 1, en_cok: 20 },
  { ad: 'devir_siniri', tur: 'sayi', en_az: 0, en_cok: 20 },
  { ad: 'oturum_dk', tur: 'sayi', en_az: 1, en_cok: 1440 },
  { ad: 'baglam_esigi', tur: 'sayi', en_az: 10_000, en_cok: 10_000_000 },
  { ad: 'kota_bekleme_dk', tur: 'sayi', en_az: 1, en_cok: 1440 },
  { ad: 'kota_bekleme_sayisi', tur: 'sayi', en_az: 0, en_cok: 100 },
  { ad: 'gerileme_komutu', tur: 'metin' },
  { ad: 'gerileme_zaman_asimi_sn', tur: 'sayi', en_az: 10, en_cok: 86_400 },
  { ad: 'saklama', tur: 'secim', secenekler: SAKLAMA_KIPLERI },
  { ad: 'uyanik_tut', tur: 'evet_hayir' },
];

/** Bir liste alaninin degerini dogrular; gecersizse hata metni, gecerliyse null. */
export function listeAlaniDenetle(a: ListeAlani, d: unknown): string | null {
  if (a.tur === 'metin') return typeof d === 'string' && d.trim() !== '' ? null : 'metin';
  if (a.tur === 'evet_hayir') return typeof d === 'boolean' ? null : 'evet_hayir';
  if (a.tur === 'secim') return typeof d === 'string' && (a.secenekler ?? []).includes(d) ? null : 'secim';
  if (typeof d !== 'number' || !Number.isFinite(d)) return 'sayi';
  if (a.tur === 'sayi' && !Number.isInteger(d)) return 'tam_sayi';
  if ((a.en_az !== undefined && d < a.en_az) || (a.en_cok !== undefined && d > a.en_cok)) return 'aralik';
  return null;
}

/** Disk tabani (Asama 45; metamorfik KP7): bos alan bunun altindaysa yeni is acilmaz. Kaynak: tahmin; guvenlik tavanidir, soru degildir. */
export const DISK_TABANI = 1024 * 1024 * 1024;
/** Bir is icin en cok deneme ve oturum devri (liste ayari ezer). */
export const DENEME_SINIRI = 3;
export const DEVIR_SINIRI = 3;
/** Ajan oturumunun varsayilan en uzun suresi (saniye; liste "oturum_dk" ezer) ve hic cikti gelmezse asili sayilma suresi. */
export const AJAN_ZAMAN_ASIMI_SN = 7200;
export const AJAN_SESSIZLIK_SN = 900;
/** Baglam bu kadar tokena ulasinca oturum devredilir (liste "baglam_esigi" ezer). */
export const BAGLAM_ESIGI = 120000;
/** Model saglayicisi hatasinda (kota, hiz siniri) en cok bekleme sayisi ve bekleme suresi (dakika). */
export const KOTA_BEKLEME_SAYISI = 672;
export const KOTA_BEKLEME_DK = 15;
/** Takilan is kac kez daha kucuge bolunebilir; son kabulun bulduklari kac tur is olarak doner. */
export const BOLME_DERINLIGI = 2;
export const KABUL_TURU = 3;
/** Onarimdan dogan onarim en cok bu kadar derine iner (plan isinin onarimi 1); daha derindeki yalniz not edilir. */
export const ONARIM_DERINLIGI = 2;
/** Onceki islerin testleri bu sureden kisaysa her isten sonra hepsi kosar; uzunsa aralikli kosar (ms). */
export const ONCEKI_TEST_UCUZ_MS = 60_000;
/** Aralikli kosuda iki tam kosunun arasi, tam kosunun suresinin en az bu kati; arada yalniz son islerin testleri kosar. */
export const ONCEKI_TEST_ARALIK = 3;
export const ONCEKI_TEST_SON = 20;
/** Butun testler (gerileme) komutunun varsayilan zaman asimi (saniye). */
export const GERILEME_ZAMAN_ASIMI_SN = 600;
/** Gerileme denetimi listenin bu payindan ve bu sureden fazlasini aldiysa seyreltme onerilir. */
export const GERILEME_ONERI_ESIGI = { enAzMs: 120000, oran: 0.25 };

/** Proje diskindeki bos alan (bayt); olculemezse sonsuz (durdurmaz). */
export function diskBosAlani(kok: string): number {
  try {
    const s = statfsSync(kok);
    return Number(s.bavail) * Number(s.bsize);
  } catch {
    return Infinity;
  }
}

export interface SurucuSecenekleri {
  /** Ekran denetimi (testler sahtesini verir); varsayilan: kurulu tarayicida gezinti (ekran.ts). */
  ekranKos?: (kok: string, giris: string, uzun: boolean, sonZamanMs: number) => Promise<EkranSonucu>;
  /** Bos disk olcumu (testler sahtesini verir). */
  diskBos?: (kok: string) => number;
  /** Butun testler pahaliysa oneri esigi (varsayilan: en az 2 dakika ve listenin %25'i). Testler kisaltir. */
  gerilemeOneriEsigi?: { enAzMs: number; oran: number };
  /** Liste sonunda Windows bildirimi (ayar "bildirim" de acik olmali). Komut satiri acar; testler kapali birakir. */
  bildirim?: boolean;
  /** Kota beklemesinin suresi (ms); testler kisaltir. Verilmezse listedeki kota_bekleme_dk. */
  kotaBeklemeMs?: number;
  kok: string;
  liste: IsListesi;
  ajanlar?: Readonly<Record<string, AjanTanimi>>;
  varsayilanAjan?: string;
  saklama?: SaklamaKipi;
  /** Bir is icin en fazla kac kez ajan calistirilir (dogrulama kaldikca). */
  denemeSiniri?: number;
  /** Bir is icin en fazla kac kez baglam esigi yuzunden oturum devredilir. */
  devirSiniri?: number;
  /** Tek bir ajan oturumunun en uzun suresi. */
  ajanZamanAsimiSn?: number;
  /** Oturumun baglami bu kadar token'i asarsa oturum kapatilir ve devredilir. Baslangic degeri oneridir. */
  baglamEsigi?: number;
  /** Ajanin dokunmamasi gereken git depolari; kosudan once ve sonra karsilastirilir. */
  korunanDizinler?: string[];
  /** Kurulu programlarin listesi (Asama 103); testler sahtesini verir. Varsayilan: Windows kayit defteri. */
  programlariOku?: () => Set<string> | null;
  /** Kullaniciya giden kisa iletiler. */
  yaz?: (satir: string) => void;
}

export interface IsSonucu {
  kimlik: string;
  is_id: number;
  durum: Durum;
  /** Onceki bir kosuda kapanmisti, bu kosuda dokunulmadi. */
  atlandi: boolean;
  deneme: number;
  devir: number;
  gecersiz: boolean;
  not: string;
}

export interface SurucuRaporu {
  /** Liste tavan yuzunden durduysa nedeni; kalan isler baslatilmadi. */
  durdu?: string;
  isler: IsSonucu[];
  ozet: { toplam: number; gecti: number; kaldi: number; belirsiz: number; acik: number };
}

const MIHENK_DEPOSU = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Is listesi dosyasini okur; hata iletileri kodlama bilmeyen kullanici icin yazilmistir. */
export function listeOku(dosya: string): IsListesi {
  if (!existsSync(dosya)) throw new Error(t('liste_bulunamadi', { yol: dosya }));
  let ham: unknown;
  try {
    ham = JSON.parse(readFileSync(dosya, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new Error(t('liste_json_degil', { yol: dosya, hata: e instanceof Error ? e.message : '' }));
  }
  const liste = (Array.isArray(ham) ? { isler: ham } : ham) as IsListesi;
  if (!liste || !Array.isArray(liste.isler)) throw new Error(t('liste_isler_yok', { yol: dosya }));
  if (liste.saklama !== undefined && !SAKLAMA_KIPLERI.includes(liste.saklama)) {
    throw new Error(t('liste_saklama', { gecerli: SAKLAMA_KIPLERI.join(', ') }));
  }
  return liste;
}

export { isKimligi } from './liste-kimlik.js';

/** Deftere sigmayan uzun tarif isi dusurmez, kisaltilir (Asama 94). */
const kisaltAlan = (x: string): string => (typeof x === 'string' && x.length > 3900 ? kisalt(x, 3900).metin : x);

/** Ileti ve commit basligi icin: tek satir, en fazla n karakter. */
function tekSatir(metin: string, n: number): string {
  const duz = metin.replace(/\s+/g, ' ').trim();
  return duz.length <= n ? duz : `${duz.slice(0, n - 3)}...`;
}

/** Projeye yazilan kisa kopru: dogrulama komutu ve ajan mihenk'in yolunu bilmeden (yolda bosluk, parantez olsa da) calistirir. */
const EKRAN_KOPRUSU = '.mihenk/ekran.mjs';
function ekranKoprusuYaz(kok: string): void {
  writeFileSync(projeYolu(kok, EKRAN_KOPRUSU, 'dosya'), `// mihenk ekran denetimi (surucu yazar)\nawait import(${JSON.stringify(pathToFileURL(EKRAN_BETIGI).href)});\n`);
  writeFileSync(projeYolu(kok, EKRAN_TEST_KOPRUSU, 'dosya'), `// mihenk: testler programi bununla acar (surucu yazar)\nexport { programAc } from ${JSON.stringify(pathToFileURL(EKRAN_MODULU).href)};\n`);
}
const ekranKomutu = (giris: string): string => `node ${EKRAN_KOPRUSU} --denet "${giris}"`;

async function ekraniGez(kok: string, giris: string, uzun: boolean, sonZamanMs: number): Promise<EkranSonucu> {
  const dosya = projeYolu(kok, '.mihenk/ciktilar/ekran.txt', 'dosya');
  mkdirSync(dirname(dosya), { recursive: true });
  ekranKoprusuYaz(kok);
  const k = await komutuCalistir({ program: 'node', argumanlar: [EKRAN_KOPRUSU, '--json', giris, ...(uzun ? ['--uzun'] : [])] },
    { cwd: kok, zamanAsimiMs: EKRAN_ZAMAN_ASIMI_SN * 1000, sonZamanMs, ciktiDosyasi: dosya });
  const bos = { denetlendi: false, hatalar: [], etkisiz: [], bagsiz: [], tiklanan: 0 };
  try {
    return JSON.parse(okuSessiz(dosya).split('\n').find((x) => x.startsWith('{')) ?? '') as EkranSonucu;
  } catch {
    return { ...bos, neden: k.zaman_asimi ? 'ekran denetimi suresi doldu' : k.baslatma_hatasi ?? `ekran denetimi calismadi (cikis ${k.cikis_kodu})` };
  }
}

function istemYaz(is: IsGorunumu, devirNotu: string | null, butun: readonly string[] = [], giris: string | null = null, kurulumIzni: readonly string[] = []): string {
  const satirlar = [
    `Bu bir mihenk is kaydidir (is_id=${is.id}). Yalniz bu isi yap.`,
    `Is turu: ${is.tur}`,
    `Yapilacak: ${is.soru}`,
    `Beklenti: ${is.beklenti}`,
    `Yanlissa ne gorulur: ${is.yanlissa}`,
    `Isin bittigini gosteren komut: ${is.dogrulama_komutu}`,
    ...(is.aile ? [`Is ailesi: ${is.aile}. Bagli degisiklikler birlikte yapilir; sonuc kotuyse bolme plani: ${is.bolme_plani ?? ''}`] : []),
    ...butun,
    ...(butun.length ? [
      'Parcani programa bagla: kullanici programin giris ekranindan ona ulasabilmeli. Var olan dosyalari once oku, ayni seyi ikinci kez yazma. Listedeki oteki isleri yapma.',
      `Surucu programi her denemeden sonra gercek tarayicida acip dugmelere basar; ekranda hata cikarsa is gecmez. Kendin de boyle dene: node ${EKRAN_KOPRUSU} --dene "${giris ?? 'index.html'}" --tikla "Dugme adi" --tikla "Sonraki dugme" --goruntu .mihenk/ciktilar/ekran.png`,
    ] : []),
    'Kurallar: Bu komutu surucu kendisi kosacak; "bitti" demen yetmez, komut gecmeli. Hukmu surucu verir: hukum_ver cagirma (reddedilir); not icin kanit_ekle, karar icin karar_yaz kullanabilirsin.',
    'Yalniz bu proje klasorunde calis; disindaki hicbir dosyayi degistirme. Commit ya da push yapma, saklamayi surucu yapar.',
    'Karar gereken yerde onerdigin secenegi uygula ve devam et; soru sorma. Is bitince dur.',
    KURULUM_YASAGI,
    KURULUM_ISTEGI,
    ...(kurulumIzni.length ? [`Kullanici su programlarin kurulmasina izin verdi: ${kurulumIzni.join(', ')}. Yalniz bunlari kurabilirsin.`] : []),
  ];
  if (devirNotu) satirlar.push(`DEVIR NOTU (onceki oturumdan): ${devirNotu}`);
  return satirlar.join('\n');
}

export interface AjanKosusu {
  cikis_kodu: number | null;
  zaman_asimi: boolean;
  esik_asildi: boolean;
  baglam: number;
  son_metin: string;
  /** Oturum basindan ilk ciktiya dek gecen sure (MCP baglanti olcumu icin); cikti yoksa null. */
  ilk_cikti_ms?: number | null;
  /** Oturumun kullanimi (aracin bildirdigi); maliyet_usd null: arac bildirmedi. */
  kullanim: { girdi: number; onbellek_okuma: number; onbellek_yazma: number; cikti: number; maliyet_usd: number | null; model: string | null };
  sure_ms: number;
  baslatma_hatasi?: string;
}

/** Ajani bassiz kipte calistirir; ciktisini satir satir izler (kullanim, son ileti), dosyaya yazar. */
export function ajaniKostur(
  tanim: AjanTanimi,
  istem: string,
  o: { cwd: string; zamanAsimiMs: number; baglamEsigi: number; ciktiDosyasi: string; surucuIsareti?: boolean; defterKapali?: boolean; sessizlikMs?: number; iptal?: AbortSignal },
): Promise<AjanKosusu> {
  const t0 = Date.now();
  const sonuc: AjanKosusu = {
    cikis_kodu: null, zaman_asimi: false, esik_asildi: false, baglam: 0, son_metin: '', sure_ms: 0,
    kullanim: { girdi: 0, onbellek_okuma: 0, onbellek_yazma: 0, cikti: 0, maliyet_usd: null, model: null },
  };
  if (o.zamanAsimiMs <= 0) return Promise.resolve({ ...sonuc, zaman_asimi: true, baslatma_hatasi: 'sure siniri doldu, ajan baslatilmadi' });
  const komut = tanim.komutBul();
  if (!komut) return Promise.resolve({ ...sonuc, baslatma_hatasi: `"${tanim.ad}" araci bu bilgisayarda bulunamadi` });

  const yerlesim = istemiYerlestir(tanim, komut, istem, o.cwd);
  if ('hata' in yerlesim) return Promise.resolve({ ...sonuc, baslatma_hatasi: yerlesim.hata });

  // cwd tek basina yetmez: bazi araclar calisma klasorunu miras kalan PWD degiskeninden alir (OpenCode'da yasandi).
  // MIHENK_SURUCU: isi surucu kapatir ve dogrular; aracin kapi kancasi bu oturumda karismaz (kapi-bin.ts).
  const ortam: Record<string, string | undefined> = { ...process.env, PWD: o.cwd, MIHENK_SURUCU: '1' };
  if (o.surucuIsareti === false) delete ortam.MIHENK_SURUCU;
  if (o.defterKapali) ortam.MIHENK_DEFTER = 'kapali';
  Object.assign(ortam, tanim.ortam?.(o.cwd) ?? {});
  delete ortam.OLDPWD;
  delete ortam.INIT_CWD;
  delete ortam.NODE_TEST_CONTEXT; // ajanin kostugu "node --test" cagiranin test kosucusuna baglanmasin

  return new Promise<AjanKosusu>((coz) => {
    const fd = openSync(o.ciktiDosyasi, 'w');
    let bitti = false;
    let tampon = '';
    let bayt = 0;
    let olculenBaglam: number | undefined;
    let zamanlayici: NodeJS.Timeout | undefined;
    let pay: NodeJS.Timeout | undefined;
    let sessizlik: NodeJS.Timeout | undefined;
    // Calisan oturum suresi uzun diye kesilmez; hic cikti vermeyen oturum asili sayilir.
    const sesVar = (): void => {
      clearTimeout(sessizlik);
      sessizlik = setTimeout(() => { sonuc.zaman_asimi = true; agaciOldur(cocuk); }, o.sessizlikMs ?? AJAN_SESSIZLIK_SN * 1000);
    };

    const bitir = (kod: number | null, hata?: string): void => {
      if (bitti) return;
      bitti = true;
      clearTimeout(zamanlayici);
      clearTimeout(pay);
      clearTimeout(sessizlik);
      closeSync(fd);
      coz({ ...sonuc, cikis_kodu: kod, baglam: olculenBaglam ?? Math.round(bayt / 4), sure_ms: Date.now() - t0, ...(hata ? { baslatma_hatasi: hata } : {}) });
    };

    let cocuk: ChildProcess;
    try {
      cocuk = spawn(komut.program, yerlesim.argumanlar, {
        cwd: o.cwd, env: ortam, stdio: [yerlesim.stdin === null ? 'ignore' : 'pipe', 'pipe', 'pipe'], windowsHide: true, detached: process.platform !== 'win32',
      });
      // Istemi okumadan kapanan arac (EPIPE) cikis koduyla anlasilir.
      cocuk.stdin?.on('error', () => undefined);
      cocuk.stdin?.end(yerlesim.stdin);
    } catch (e) {
      bitir(null, e instanceof Error ? e.message : String(e));
      return;
    }

    o.iptal?.addEventListener('abort', () => { if (!bitti) agaciOldur(cocuk); }, { once: true });

    const satirIsle = (satir: string): void => {
      if (satir.trim() === '') return;
      let cozulmus: unknown = satir;
      try {
        cozulmus = JSON.parse(satir);
      } catch {
        // JSON olmayan satir ham metin olarak kalir.
      }
      const katki = tanim.kullanimKatkisi?.(cozulmus);
      if (katki) {
        const k = sonuc.kullanim;
        const alanlar = ['girdi', 'onbellek_okuma', 'onbellek_yazma', 'cikti'] as const;
        if (katki.tur === 'toplam') {
          for (const a of alanlar) k[a] = katki[a] ?? 0;
          if (katki.maliyet_usd !== undefined) k.maliyet_usd = katki.maliyet_usd;
        } else {
          for (const a of alanlar) k[a] += katki[a] ?? 0;
          if (katki.maliyet_usd !== undefined) k.maliyet_usd = (k.maliyet_usd ?? 0) + katki.maliyet_usd;
        }
        if (katki.model) k.model = katki.model;
      }
      const kullanim = tanim.kullanimOku(cozulmus);
      if (kullanim?.baglam !== undefined) olculenBaglam = kullanim.baglam;
      const metin = tanim.metinOku(cozulmus);
      if (metin) sonuc.son_metin = metin;
      // Arac baglami bildirmiyorsa cikti hacminden tahmin edilir (yaklasik 4 bayt = 1 token).
      if (!sonuc.esik_asildi && (olculenBaglam ?? Math.round(bayt / 4)) > o.baglamEsigi) {
        sonuc.esik_asildi = true;
        agaciOldur(cocuk);
      }
    };

    cocuk.stdout?.on('data', (parca: Buffer) => {
      if (bitti) return;
      sesVar();
      if (sonuc.ilk_cikti_ms === undefined || sonuc.ilk_cikti_ms === null) sonuc.ilk_cikti_ms = Date.now() - t0;
      bayt += parca.length;
      writeSync(fd, parca);
      tampon += parca.toString('utf8');
      const satirlar = tampon.split('\n');
      tampon = satirlar.pop() ?? '';
      for (const s of satirlar) satirIsle(s);
    });
    cocuk.stderr?.on('data', (parca: Buffer) => {
      if (!bitti) writeSync(fd, parca);
    });
    cocuk.on('error', (e) => bitir(null, e.message));
    cocuk.on('exit', (kod) => {
      // Arkada boruyu acik tutan surec kalirsa 'close' gelmez: kisa paydan sonra sonuc verilir.
      pay = setTimeout(() => {
        cocuk.stdout?.destroy();
        cocuk.stderr?.destroy();
        bitir(kod);
      }, 1000);
    });
    cocuk.on('close', (kod) => {
      if (tampon !== '') satirIsle(tampon);
      bitir(kod);
    });
    sesVar();
    zamanlayici = setTimeout(() => {
      sonuc.zaman_asimi = true;
      agaciOldur(cocuk);
    }, o.zamanAsimiMs);
  });
}

/** Saklama kipi: komut satiri, sonra is listesi, sonra projenin ayari (mihenk.json "saklama"; varsayilan "yerel"). */
export function saklamaKipiSec(o: { bayrak?: SaklamaKipi | undefined; liste: IsListesi; kok: string }): SaklamaKipi {
  return o.bayrak ?? o.liste.saklama ?? (ayarlariOku(o.kok).saklama as SaklamaKipi);
}

/** Uyanik tutma: komut satiri ya da is listesi acikca istediyse; liste bir sey demiyorsa projenin ayari ("uyanik_tut"). */
export function uyanikIstendiMi(o: { bayrak: boolean; liste: IsListesi; kok: string }): boolean {
  return o.bayrak || o.liste.uyanik_tut === true || (o.liste.uyanik_tut === undefined && ayarlariOku(o.kok).uyanik_tut === true);
}

/**
 * Gerileme tabani (Asama 11): listenin basinda projenin butun test takimi bir kez kosulur. Gecerse, her isin "gecti" hukmunden once
 * yeniden kosulur; kalirsa o deneme basarisizdir. Taban zaten kaliyorsa denetim bu listede yapilamaz (cikis koduyla calisir; hangi
 * testin onceden kaldigini ayirt etmez) ve bu soylenir. Komut yoksa, bekci kapaliysa ya da izinsizse null.
 */
async function gerilemeTabani(kok: string, liste: IsListesi, kip: SaklamaKipi, defter: Defter, yaz: (s: string) => void, listeSonu: number):
  Promise<{ komut: string; kip: 'her_iste' | 'liste_sonunda' | 'gonderirken'; kos(ad: string, sonZamanMs?: number): Promise<{ gecti: boolean; ozet: string; dosya: string; sureMs: number }>; harcananMs(): number } | null> {
  const kipi = ayarlariOku(kok).gerileme;
  if (kipi === 'kapali') return null;
  if (kipi === 'gonderirken' && kip !== 'yerel_gonder') return null;
  let komut = liste.gerileme_komutu?.trim();
  if (!komut) {
    try {
      const paket = JSON.parse(readFileSync(join(kok, 'package.json'), 'utf8')) as { scripts?: Record<string, string> };
      if (paket.scripts?.test && !/no test specified/.test(paket.scripts.test)) komut = 'npm test';
    } catch {
      // package.json yok ya da okunamadi
    }
  }
  if (!komut) {
    // Fikirden cikan listede biten islerin testleri zaten her isten sonra kosar (Asama 94).
    if (!liste.isler.some((x) => x.fikir?.trim())) yaz(t('gerileme_yok_komut'));
    return null;
  }
  let parcalar: ReturnType<typeof komutuCoz>;
  try {
    parcalar = komutuCoz(komut, defter.ayarlar.izinli_programlar);
  } catch (e) {
    yaz(t('gerileme_yok_izin', { komut, hata: e instanceof Error ? e.message : String(e) }));
    return null;
  }
  const zamanAsimiMs = (liste.gerileme_zaman_asimi_sn ?? GERILEME_ZAMAN_ASIMI_SN) * 1000;
  const kos = async (ad: string, sonZamanMs = listeSonu): Promise<{ gecti: boolean; ozet: string; dosya: string; sureMs: number; baslatmaHatasi?: string }> => {
    const dosya = projeYolu(kok, `.mihenk/ciktilar/gerileme-${ad}.txt`, 'dosya');
    const k = await komutuCalistir(parcalar, { cwd: kok, zamanAsimiMs, sonZamanMs, ciktiDosyasi: dosya });
    let ham = '';
    try {
      ham = readFileSync(dosya, 'utf8');
    } catch {
      ham = k.baslatma_hatasi ?? '';
    }
    return { gecti: gectiMi(k), ozet: kisalt(ham.trim(), 800).metin, dosya: goreli(kok, dosya), sureMs: k.sure_ms, baslatmaHatasi: k.baslatma_hatasi };
  };
  const taban = await kos('taban');
  if (!taban.gecti) {
    // Komut hic baslamadiysa (program yok) "kaliyor" denmez; neden soylenir (2026-12-06: Node'suz bilgisayarda npm yoktu).
    yaz(taban.baslatmaHatasi ? t('gerileme_baslamadi', { komut, hata: taban.baslatmaHatasi }) : t('gerileme_yok_taban', { komut, dosya: taban.dosya }));
    return null;
  }
  const ne = t(kipi === 'her_iste' ? 'gerileme_ne_her_iste' : kipi === 'liste_sonunda' ? 'gerileme_ne_liste_sonunda' : 'gerileme_ne_gonderirken');
  yaz(t('gerileme_taban', { komut, ne }));
  // Butun testlere harcanan sure (taban dahil): pahaliysa liste sonunda kullaniciya oneri yapilir.
  let harcananMs = taban.sureMs;
  const olcerek = async (ad: string, sonZamanMs?: number) => { const r = await kos(ad, sonZamanMs); harcananMs += r.sureMs; return r; };
  return { komut, kos: olcerek, kip: kipi as 'her_iste' | 'liste_sonunda' | 'gonderirken', harcananMs: () => harcananMs };
}

const round6 = (x: number): number => Math.round(x * 1e6) / 1e6;

function okuSessiz(dosya: string): string {
  try {
    return readFileSync(dosya, 'utf8');
  } catch {
    return '';
  }
}

/** Dogrulama ciktisinin hata imzasi: sure, sayi ve yol farklarini atar; ayni hata ayni imzayi verir. */
export function hataImzasi(cikti: string): string {
  return cikti
    .replace(/\d+(\.\d+)?\s*(ms|s|sn)\b/g, '')
    .replace(/[A-Za-z]:\\[^\s'"]*|\/[^\s'"]*\//g, '')
    .replace(/\b\d+\b/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(-600);
}

const goreli = (kok: string, yol: string): string => yol.slice(kok.length + 1).replace(/\\/g, '/');

function gitignoreSagla(kok: string): void {
  // Defter klasoru projeyle birlikte commit edilmez.
  const yol = join(kok, '.gitignore');
  const eski = existsSync(yol) ? readFileSync(yol, 'utf8') : '';
  if (!/^\.mihenk\/?\s*$/m.test(eski)) writeFileSync(yol, `${eski}${eski === '' || eski.endsWith('\n') ? '' : '\n'}.mihenk/\n`);
}

/**
 * Bekcinin kendi bozuklugu sessiz gecmez (Asama 44; metamorfik KANCA_ONKAYIT 28). Kurulumun yazdigi defter baglantisi ve kapi kancasi
 * paketteki programi mutlak yolla cagirir; mihenk klasoru tasinir ya da silinirse kapi sessizce acik kalir. Liste baslarken Durum
 * denetimi okunur; bozuksa kurulum yeniden yazilir (yalniz mihenk'in kendi dosyalari). Kullaniciya soru yok, liste durmaz; sonuc yazilir.
 */
export function bekciOnar(kok: string, yaz: (s: string) => void, olay: (ad: string, veri: Record<string, unknown>) => void): void {
  if (!existsSync(join(kok, '.mihenk', 'kurulum.json'))) return;
  // Yalniz "kayit var, cagirdigi program yok": araci hic kurulmamis olan ya da kullanicinin kapattigi arac onarim sayilmaz.
  const bozuklar = (): string[] => doktor(kok).filter((x) => x.program_yok === true).map((x) => x.kimlik);
  const once = bozuklar();
  if (once.length === 0) return;
  try {
    kur(kok, { esitle: true });
  } catch (e) {
    olay('bekci_onarim', { bozuk: once, hata: e instanceof Error ? e.message : String(e) });
  }
  const kalan = bozuklar();
  olay('bekci_onarim', { bozuk: once, kalan });
  yaz(kalan.length === 0 ? t('bekci_onarildi', { liste: once.join(', ') }) : t('bekci_onarilamadi', { liste: kalan.join(', ') }));
}

export async function listeyiYurut(s: SurucuSecenekleri): Promise<SurucuRaporu> {
  const kok = realpathSync.native(resolve(s.kok));
  const yol = projeYolu(kok, '.mihenk/surucu-kilit.db', 'dosya');
  mkdirSync(dirname(yol), { recursive: true });
  const kilit = new DatabaseSync(yol);
  try {
    try {
      // SQLite kilidi işletim sistemi tutar. Süreç kapatılırsa geride kalan dosya yeni koşuyu engellemez.
      kilit.exec('PRAGMA busy_timeout = 0; BEGIN IMMEDIATE');
    } catch (e) {
      if ((e as { errcode?: number }).errcode === 5) throw new Error(t('sur_kilitli'));
      throw e;
    }
    return await kilitliListeyiYurut(s, kok);
  } finally {
    kilit.close();
  }
}

async function kilitliListeyiYurut(s: SurucuSecenekleri, kok: string): Promise<SurucuRaporu> {
  const ajanlar = s.ajanlar ?? AJANLAR;
  const kip = saklamaKipiSec({ bayrak: s.saklama, liste: s.liste, kok });
  const onayliHedef = kip === 'yerel_gonder' ? gonderimHedefi(kok) : null;
  // Oncelik: komut satiri, sonra listenin kendi ayari (pencerede "Liste ayarlari"), sonra varsayilan.
  const denemeSiniri = s.denemeSiniri ?? s.liste.deneme_siniri ?? DENEME_SINIRI;
  const devirSiniri = s.devirSiniri ?? s.liste.devir_siniri ?? DEVIR_SINIRI;
  const ajanZamanAsimiSn = s.ajanZamanAsimiSn ?? (s.liste.oturum_dk !== undefined ? s.liste.oturum_dk * 60 : AJAN_ZAMAN_ASIMI_SN);
  const ajanZamanAsimiMs = ajanZamanAsimiSn * 1000;
  const baglamEsigi = s.baglamEsigi ?? s.liste.baglam_esigi ?? BAGLAM_ESIGI;
  const yaz = s.yaz ?? ((satir: string) => console.log(satir));
  // Varsayilan koruma: mihenk'in kendi deposu (proje o deponun kendisi degilse).
  const korunan = (s.korunanDizinler ?? (MIHENK_DEPOSU === kok ? [] : [MIHENK_DEPOSU])).map((d) => resolve(d));
  const programlariOku = s.programlariOku ?? kuruluProgramlar;

  const defter = new Defter(kok);
  const surucuLogu = projeYolu(kok, '.mihenk/surucu.jsonl', 'dosya');
  const olay = (ad: string, veri: Record<string, unknown>): void => {
    try {
      sinirliEkle(surucuLogu, JSON.stringify({ zaman: new Date().toISOString(), olay: ad, ...veri }) + '\n');
    } catch {
      // Log yazilamamasi isi durdurmaz.
    }
  };
  const surucuNotu = (isId: number, metin: string): void => {
    try {
      defter.kanitEkle({ is_id: isId, icerik: kisalt(`[surucu] ${metin}`, 3900).metin });
    } catch {
      // Is bu arada kapanmis olabilir; not yazilamamasi akisi bozmaz.
    }
  };
  if (kip !== 'yok') gitignoreSagla(kok);

  const sonuclar: IsSonucu[] = [];
  let durdu = '';
  let gerilemeSonu = '';
  let gerilemeKaldi = false;
  let gerilemeOnerisi = '';
  const listeSonu = s.liste.sure_tavani_dk === undefined ? Infinity : Date.now() + s.liste.sure_tavani_dk * 60_000;
  try {
    olay('liste_basla', { is_sayisi: s.liste.isler.length, saklama: kip, baglam_esigi: baglamEsigi });
    bekciOnar(kok, yaz, olay);
    const yarim = yarimYardimciyiGeriAl(kok);
    if (yarim.length) { olay('yarim_yardimci', { dosyalar: yarim }); yaz(t('dv_yardimci', { dosyalar: yarim.slice(0, 5).join(', ') })); }
    const gerileme = await gerilemeTabani(kok, s.liste, kip, defter, yaz, listeSonu);
    olay('gerileme_tabani', { komut: gerileme?.komut ?? null, etkin: gerileme !== null });
    const bekciler = ayarlariOku(kok);
    const listeBasi = Date.now();
    const listeIsleri: number[] = [];
    let kurulu: string[] | undefined;
    /** Ucretsiz kotasi bu kosuda dolan araclar (Asama 61): sonraki isler oteki ucretsiz araca gider. */
    const kotasiDolan = new Set<string>();
    const ucretsizYedek = (ad: string): string | null => {
      const y = UCRETSIZ_YEDEK[ad];
      return y && ajanlar[y] && !kotasiDolan.has(y) && ajanlar[y]!.komutBul() != null ? y : null;
    };
    const oneriSirasi = new Map<string, number>();
    const maliyet = (idler: number[]): number => idler.reduce((t, id) => t + (defter.rapor({ is_id: id }).is?.kullanim_toplami.maliyet_usd ?? 0), 0);
    if (s.liste.butce_usd !== undefined || s.liste.is_butce_usd !== undefined) {
      yaz(t('dolar_tavani_notu'));
    }
    const listeTavaniNe = (): string =>
      Date.now() >= listeSonu
        ? `liste sure tavani (${s.liste.sure_tavani_dk} dk) doldu`
        : s.liste.butce_usd !== undefined && maliyet(listeIsleri) >= s.liste.butce_usd
          ? `liste dolar tavani (${s.liste.butce_usd} USD) doldu (harcanan ${round6(maliyet(listeIsleri))} USD)` : '';
    // Once kusur (Asama 34): "kusur" isaretli isler once, kendi aralarinda ve otekiler kendi aralarinda liste sirasiyla.
    const sirali = [...s.liste.isler.filter((x) => x.kusur === true), ...s.liste.isler.filter((x) => x.kusur !== true)];
    const listedekiler = new Set(s.liste.isler.map((x) => isKimligi(x)));
    const ekranli = sirali.some((x) => x.fikir?.trim());
    const ekranKos = s.ekranKos ?? ekraniGez;
    let ekranNotuYazildi = false;
    /** Programi ekranda dener; giris sayfasi yoksa ya da tarayici acilamiyorsa null (neden bir kez yazilir, is kalmaz). */
    const ekranaBak = async (uzun: boolean, son = listeSonu): Promise<EkranSonucu | null> => {
      const giris = ekranli ? girisSayfasi(kok) : null;
      if (!giris || Date.now() >= son) return null;
      const e = await ekranKos(kok, giris, uzun, son);
      olay('ekran_denetimi', { giris, uzun, ...e });
      if (e.denetlendi) return e;
      if (!ekranNotuYazildi) yaz(t('ekran_yok', { neden: e.neden ?? '' }));
      ekranNotuYazildi = true;
      return null;
    };
    const butunu = (x: ListeIsi): string[] => butunMetni(x, sirali, (i) => defter.etiketleBul(isKimligi(sirali[i]!))?.durum === 'gecti');
    /** Son bilinen ekran hatalari: yalniz bu isin getirdigi hata isi kaldirir. Oncekiler liste sonu denetimine kalir. */
    let bilinenHatalar = new Set<string>();
    if (ekranli) {
      ekranKoprusuYaz(kok);
      if (sirali.some((x) => defter.etiketleBul(isKimligi(x))?.durum !== 'gecti')) bilinenHatalar = new Set((await ekranaBak(false))?.hatalar.map(hataOzu) ?? []);
    }
    let toplamIs = sirali.length;
    const izinli = defter.ayarlar.izinli_programlar;
    /** Hazirlik, denetci, bolme ve son kabul oturumlari: kullanim siniri dolunca acilmasi beklenir, is bosa yakilmaz. */
    const kotaliKostur = async (ta: AjanTanimi, istem: string, ciktiDosyasi: string, son: number, cwd = kok): Promise<AjanKosusu> => {
      for (let n = 1; ; n++) {
        // Bu oturumlarin kaydini surucu tutar; ajan ayrica kayit acarsa defter siskin, oturum uzun olur (94 denemesinde goruldu).
        const k = await ajaniKostur(ta, `${istem}\nBu oturumda mihenk defteri kapali: is kaydi acma, kapatma.\n${KURULUM_YASAGI}`, { cwd, defterKapali: true, zamanAsimiMs: Math.min(ajanZamanAsimiMs, Math.max(0, son - Date.now())), baglamEsigi, ciktiDosyasi });
        const hata = k.baslatma_hatasi ? undefined : saglayiciHatasi(okuSessiz(ciktiDosyasi));
        if (!hata || n > (s.liste.kota_bekleme_sayisi ?? KOTA_BEKLEME_SAYISI) || Date.now() >= son) return k;
        const ms = Math.max(0, Math.min(s.kotaBeklemeMs ?? (s.liste.kota_bekleme_dk ?? KOTA_BEKLEME_DK) * 60_000, son - Date.now()));
        yaz(t('parantez', { metin: `model saglayicisi hatasi (${tekSatir(hata, 120)}); ${Math.round(ms / 1000)} sn beklenip yeniden denenecek` }));
        olay('kota_bekleme', { is_id: null, bekleme_ms: ms, sayi: n, hata });
        await new Promise((c) => setTimeout(c, ms));
      }
    };
    /** Denetci oturumu: yalniz kalan bir test birakabilir (test-once.ts kurallari); bulamazsa ya da gosteremezse komut yoktur. */
    const denetle = async (ta: AjanTanimi, ad: string, istem: string, son: number) => {
      const cikti = projeYolu(kok, `.mihenk/ciktilar/denetci-${ad}.txt`, 'dosya');
      ekranKoprusuYaz(kok);
      const d = await yardimciOturum(kok, () => testOnceYazdir({
        kok, tanim: ta, is: { tur: 'denetim', soru: '', beklenti: '', yanlissa: '' }, istem, izinli, ciktiDosyasi: cikti,
        dogrulamaCiktisi: projeYolu(kok, `.mihenk/ciktilar/denetci-${ad}-test.txt`, 'dosya'), geriAlmaDizini: projeYolu(kok, `.mihenk/ciktilar/denetci-${ad}-geri`, 'dizin'),
        sonZamanMs: son, kosucu: (x, i) => kotaliKostur(x, i, cikti, son),
      }));
      const eksikler = eksikleriAyikla(d.kosu?.son_metin ?? '');
      // "Bakamadim" ile "eksik yok" ayni sey degildir (Asama 100).
      const bakamadi = d.tamam || eksikler.length ? null : oturumSorunu(d.kosu, /"eksikler"\s*:\s*\[/.test(d.kosu?.son_metin ?? ''));
      olay('denetci', { ad, eksikler, komut: d.komut ?? null, neden: d.tamam ? null : d.neden ?? null, bakamadi });
      return { ...d, eksikler, bakamadi };
    };
    const ajanBul = (ad?: string): AjanTanimi | undefined => [ad, s.liste.ajan, s.varsayilanAjan, ...Object.keys(ajanlar)].flatMap((x) => (x && ajanlar[x] && !kotasiDolan.has(x) && ajanlar[x]!.komutBul() != null ? [ajanlar[x]!] : []))[0];
    /** Bu listede "gecti" kapanan islerin ve denetcinin komutlari: sonraki is bunlari bozamaz (Asama 94). */
    let gecenKomutlar = new Set<string>();
    /** Gecen testin hangi isi olctugu ve gecerken ne kadar surdugu (Asama 97). */
    const testinIsi = new Map<string, EskiIs>();
    const testSureleri = new Map<string, number>();
    const gecenTest = (toplu: string, isId: number, x: ListeIsi, suresi = true): void => {
      const tekler = testKomutlari(toplu);
      // Toplu onarimin testleri yine tek tek izlenir: biri kalirsa yalniz o bildirilir (Asama 109).
      if (tekler.length > 1) { for (const k of tekler) gecenTest(k, isId, x, false); return; }
      const komut = toplu;
      gecenKomutlar.add(komut);
      testinIsi.set(komut, { is_id: isId, soru: x.soru, beklenti: x.beklenti, yanlissa: x.yanlissa });
      const ms = suresi && !testSureleri.has(komut) ? defter.gecisSuresi(isId) : undefined;
      if (ms !== undefined) testSureleri.set(komut, ms);
    };
    const kalanlar = (d: string, k: readonly string[], son: number, zamanAsimiSn = GERILEME_ZAMAN_ASIMI_SN): Promise<string[]> => kalanKomutlar(d, k, izinli, { zamanAsimiSn, sonZamanMs: son, sureler: testSureleri });
    let sonTamKosu = 0;
    /** Son bakista kalanlar: duzeldigi gorulene dek her kosuda yeniden denenir. */
    const kalmisti = new Set<string>();
    const oncekileriKos = async (son: number, o: { haric?: string; hepsi?: boolean } = {}): Promise<string[]> => {
      let k = [...gecenKomutlar].filter((x) => x !== o.haric);
      if (!k.length || ayarlariOku(kok).gerileme === 'kapali' || Date.now() >= son) return [];
      // Uzun listede testler isin kendisinden uzun surmesin: tam kosu aralikli yapilir. Arada kacan bozulma sonraki tam kosuda cikar;
      // o an ki is suclanmaz (neden adimi "onceden" der) ve ayri is acilir.
      const hepsi = k.length;
      const sonuncular = new Set(k.slice(-ONCEKI_TEST_SON));
      // Son gectiginden beri ugradigi hicbir islev degismeyen test kosmaz (Asama 112); liste sonundaki son kabul yine hepsini kosar.
      if (!o.hepsi) k = etkilenenler(kok, k);
      const ilgili = k.length;
      const tahmin = k.reduce((t0, x) => t0 + (testSureleri.get(x) ?? 0), 0) / PARALEL_TEST;
      const tam = o.hepsi || tahmin < ONCEKI_TEST_UCUZ_MS || Date.now() - sonTamKosu >= tahmin * ONCEKI_TEST_ARALIK;
      // Ertelenen test etkilenmis kalir: izi yenilenmedigi icin sonraki tam kosuda secilir.
      if (!tam) k = k.filter((x) => sonuncular.has(x) || kalmisti.has(x));
      olay('test_secimi', { hepsi, ilgili, kosulan: k.length });
      if (hepsi > k.length) yaz(t('test_secimi', { hepsi, ilgili, kosulan: k.length }));
      if (!k.length) return [];
      const kalan = await kalanlar(kok, k, son);
      if (tam) sonTamKosu = Date.now();
      for (const x of k) { if (kalan.includes(x)) kalmisti.add(x); else kalmisti.delete(x); }
      return kalan;
    };
    if (ekranli) {
      for (const x of [...sirali, ...ekIsleriOku(kok)]) {
        const k = defter.etiketleBul(isKimligi(x));
        if (x.fikir && k?.durum === 'gecti' && k.dogrulama_komutu) gecenTest(k.dogrulama_komutu, k.id, x);
      }
      // Yarida kesilen is varsa kalan testi o bozmus olabilir: burada unutulmaz, o isin kendi denetiminde nedeni aranir (Asama 97).
      if (![...sirali, ...ekIsleriOku(kok)].some((x) => defter.etiketleBul(isKimligi(x))?.durum === 'acik')) {
        const kalan = await oncekileriKos(listeSonu);
        gecenKomutlar = new Set([...gecenKomutlar].filter((k) => !kalan.includes(k)));
      }
    }
    /** Bozulan eski test yalniz istenen akis degisikligi yuzunden mi kaliyor? Oyleyse ayri oturum uyarlar, surucu sinar (Asama 97). */
    const testleriUyarla = async (ta: AjanTanimi, x: ListeIsi, isId: number, komutlar: readonly string[], etki: readonly string[], son: number) => {
      const bozulan = komutlar.map((komut) => ({ komut, eski: testinIsi.get(komut)!, cikti: okuSessiz(testCiktisi(kok, komut)).slice(-1500) }));
      const cikti = projeYolu(kok, `.mihenk/ciktilar/denetci-uyarla-${isId}.txt`, 'dosya');
      ekranKoprusuYaz(kok);
      const u = await yardimciOturum(kok, () => uyarla({
        kok, bozulan, yedek: projeYolu(kok, `.mihenk/ciktilar/denetci-uyarla-${isId}-geri`, 'dizin'), kalanlar: (d, k) => kalanlar(d, k, son),
        oturum: async () => {
          const k = await kotaliKostur(ta, uyarlamaIstemi(x, bozulan, izinli, etki), cikti, son);
          try { defter.kullanimEkle({ is_id: isId, ajan: ta.ad, ...k.kullanim, oturum: 0, sure_ms: k.sure_ms }); } catch { /* kullanim yazilamamasi isi durdurmaz */ }
          return k;
        },
      }));
      olay('uyarlama', { is_id: isId, sonuc: u });
      return u;
    };
    /** Onceki isleri bozup kalan is: degisiklikleri geri alinir, program isten onceki haline doner (Asama 110). Is numaralari. */
    const geriAlinan = new Set<number>();
    /** Kalan isin bozdugu testler varsa isi geri alir; hala kalan testleri doner. Isten sonra baska el degmisse hicbir sey geri alinmaz. */
    const bozaniGeriAl = async (isId: number, baslik: string, kalan: string[]): Promise<string[]> => {
      const once = kalan.length ? isOncesi(kok, isId) : null;
      if (!once) return kalan;
      const sinif = await testNedeni(kok, once, kalan, (d, k) => kalanlar(d, k, listeSonu));
      const bozdugu = kalan.filter((k) => sinif.get(k) === 'yeni');
      const oteki = kalan.filter((k) => sinif.get(k) === 'onceden');
      if (!bozdugu.length) return oteki;
      try {
        const d = geriAl(kok, isId, { deneme: true });
        if (d.cakisan.length || d.atlanan.length) { surucuNotu(isId, t('gb_olmadi', { liste: [...d.cakisan, ...d.atlanan].slice(0, 5).join(', ') })); return [...bozdugu, ...oteki]; }
        fotografTut(kok, isId);
        const g = geriAl(kok, isId);
        geriAlinan.add(isId);
        const n = t('gb_alindi', { testler: bozdugu.length, sayi: g.geri_yuklenen.length + g.silinen.length + g.geri_getirilen.length });
        surucuNotu(isId, `${n} ${bozdugu.join('; ')}`);
        yaz(t('satir_not', { baslik, not: n }));
        olay('bozan_geri_alindi', { is_id: isId, bozdugu, dosyalar: g });
      } catch (e) {
        surucuNotu(isId, t('gb_olmadi', { liste: (e as Error).message }));
        return [...bozdugu, ...oteki];
      }
      return [...await kalanlar(kok, bozdugu, listeSonu), ...oteki];
    };
    /** Bitirilemeyen fikir isi kucuk parcalara bolunur; parcalar onun hemen ardindan yapilir. */
    const parcala = async (x: ListeIsi): Promise<void> => {
      const k = isKimligi(x), sonuc = sonuclar.at(-1);
      if (durdu || !x.fikir || onarimMi(k) || k.split('/p').length > BOLME_DERINLIGI || !sonuc || sonuc.kimlik !== k || sonuc.atlandi || sonuc.durum === 'gecti') return;
      const neden = sonuc.is_id ? (defter.rapor({ is_id: sonuc.is_id }).is?.gerekce ?? '') : sonuc.not;
      const ta = ajanBul(x.ajan);
      if (!/^(takildi|test once)/.test(neden) || !ta) return;
      const cikti = projeYolu(kok, '.mihenk/ciktilar/parcalama.txt', 'dosya');
      const kosu = await planlamaKos(ta, parcalamaIstemi(x, geriAlinan.has(sonuc.is_id) ? `${neden}\n(Bu denemenin degisiklikleri geri alindi; program isten onceki halinde ve onceki testler geciyor. Bozulan testleri onaran ayri parca acma, her parca onlari bozmadan ilerlesin.)` : neden, butunu(x)), (y, i, cwd) => kotaliKostur(y, i, cikti, listeSonu, cwd));
      const parcalar = isleriAyikla(kosu.son_metin) ?? [];
      olay('parcalama', { kimlik: k, sayi: parcalar.length });
      if (parcalar.length < 2) return;
      ekIsYaz(kok, parcalar.map((p, i) => ({ ...p, kimlik: `${k}/p${i + 1}`, fikir: x.fikir!, ust: k })));
      yaz(t('satir_not', { baslik: '', not: t('pb_bolundu', { sayi: parcalar.length }) }));
    };
    const kusurIsi = (ne: string, fikir: string, komut?: string): EkIs => ({
      kimlik: `kusur-${createHash('sha1').update(hataOzu(ne)).digest('hex').slice(0, 10)}`, tur: 'hata_duzeltme', fikir, soru: kisalt(t('nd_is', { ne }), 3900).metin,
      beklenti: t('nd_is_beklenti'), yanlissa: t('nd_is_yanlissa', { ne: tekSatir(ne, 600) }), ...(komut ? { dogrulama_komutu: komut } : {}),
    });
    /** Birlikte kalan eski testler tek onarim isi olur: cogu kez tek bozulmanin belirtileridir (Asama 109). Liste surerken onarimi acilmis test
     *  yeniden acilmaz; son kabulde kalan her test yeniden denenir. */
    const testKusurlari = (komutlar: readonly string[], fikir: string, sonda = false): EkIs[] => {
      const acilmis = new Set((sonda ? [] : ekIsleriOku(kok)).filter((e) => e.kimlik.startsWith('kusur-') && e.dogrulama_komutu).flatMap((e) => testKomutlari(e.dogrulama_komutu!)));
      return testleriTopla(komutlar.filter((k) => !acilmis.has(k))).map((komut) => {
        const sayi = testKomutlari(komut).length;
        return sayi > 1 ? { ...kusurIsi(t('nd_testler', { sayi, komut }), fikir, komut), zaman_asimi_sn: GERILEME_ZAMAN_ASIMI_SN } : kusurIsi(t('nd_test', { komut }), fikir, komut);
      });
    };
    /** Bulunup duzeltilen kusur baska yerde de var mi (etki analizi)? Varsa hemen ardindan yapilacak is olur. */
    const yayilmaBak = async (x: ListeIsi, ta: AjanTanimi, isId: number, kusurlar: readonly string[]): Promise<void> => {
      if (!kusurlar.length || Date.now() >= listeSonu || onarimDerinligi(isKimligi(x), ekIsleriOku(kok)) >= ONARIM_DERINLIGI) return;
      // Yalniz testleri degistiren is programda bir kusur duzeltmemistir; yeni is dogurmaz (Asama 108).
      if (yalnizTestDegisti(kok, isOncesi(kok, isId))) return;
      const d = await denetle(ta, `yayilma-${isId}`, yayilmaIstemi(kusurlar, izinli, butunu(x)), listeSonu);
      if (!d.tamam || !d.komut) return;
      const liste = kisalt(d.eksikler.join('; ') || kusurlar.join('; '), 3500).metin;
      ekIsYaz(kok, [{ ...kusurIsi(liste, x.fikir!, d.komut), kimlik: `yayilma-${createHash('sha1').update(liste).digest('hex').slice(0, 10)}`, ust: isKimligi(x) }]);
      yaz(t('satir_not', { baslik: '', not: t('yy_bulundu', { liste: tekSatir(liste, 300) }) + (onarimMi(isKimligi(x)) ? ` ${t('on_sona')}` : '') }));
    };
    /** Eski testleri onaran is, sirasi gelene dek onceki onarimla duzelmisse baslatilmaz (Asama 111: buyuk grup birkac ise bolunur, nedeni ortaktir). */
    const zatenDuzeldi = async (x: ListeIsi): Promise<boolean> => {
      if (durdu || !x.dogrulama_komutu || !/^kusur-[0-9a-f]+$/.test(isKimligi(x)) || defter.etiketleBul(isKimligi(x))) return false;
      const testler = testKomutlari(x.dogrulama_komutu);
      if ((await kalanlar(kok, testler, listeSonu)).length) return false;
      for (const k of testler) gecenKomutlar.add(k);
      yaz(t('satir_not', { baslik: '', not: t('nd_duzelmis', { sayi: testler.length }) }));
      return true;
    };
    const verilen = new Set<string>();
    const dal = async function* (x: ListeIsi): AsyncGenerator<ListeIsi> {
      verilen.add(isKimligi(x));
      if (await zatenDuzeldi(x)) return;
      yield x;
      await parcala(x);
      // Onarimdan dogan is plandaki isin onune gecmez; liste sonunda yapilir (Asama 108: zincir 10 kat inip plani 14 saat durdurmustu).
      for (const y of ekIsleriOku(kok).filter((e) => e.ust === isKimligi(x) && !verilen.has(e.kimlik) && !(onarimMi(isKimligi(x)) && onarimMi(e.kimlik)))) { toplamIs += 1; yield* dal(y); }
    };
    /** Sona birakilan onarimlar. Yeniden baslayan listede eski surumden kalan zincir de buraya duser. */
    const ertelenenler = async function* (): AsyncGenerator<ListeIsi> {
      const siradaki = (): EkIs | undefined => ekIsleriOku(kok).find((e) => e.ust && onarimMi(e.kimlik) && !verilen.has(e.kimlik) && sirali.some((y) => y.fikir === e.fikir));
      for (let x = siradaki(); x && !durdu; x = siradaki()) { toplamIs += 1; yield* dal(x); }
    };
    /** Butun programin uzun gezintisi; sorun varsa onarim isi (Asama 92). */
    const ekranOnarimi = async (): Promise<ListeIsi | null> => {
      const e = await ekranaBak(true);
      const bulgular = e ? ekranBulgulari(e) : [];
      if (e) yaz(bulgular.length ? t('ekran_sorun', { sayi: bulgular.length }) : t('ekran_temiz', { sayi: e.tiklanan }));
      if (!bulgular.length) return null;
      return {
        kimlik: ekranIsi(s.liste.isler, (k) => defter.etiketleBul(k)?.durum ?? null).yeni, tur: 'hata_duzeltme', fikir: sirali.find((x) => x.fikir?.trim())!.fikir!,
        soru: kisalt(`${t('ekran_is')} ${bulgular.join('; ')}`, 3900).metin, beklenti: t('ekran_is_beklenti'), yanlissa: t('ekran_is_yanlissa'),
        dogrulama_komutu: ekranKomutu(girisSayfasi(kok)!), zaman_asimi_sn: EKRAN_ZAMAN_ASIMI_SN,
      };
    };
    /** Listenin isleri; fikirden cikan listede sonda program ekranda ve plana gore denenir, eksikler yeni is olur (Asama 92, 94). */
    const akis = async function* (): AsyncGenerator<ListeIsi> {
      for (const x of sirali) yield* dal(x);
      for (const x of ekIsleriOku(kok).filter((e) => !e.ust && !verilen.has(e.kimlik) && sirali.some((y) => y.fikir === e.fikir))) { toplamIs += 1; yield* dal(x); }
      yield* ertelenenler();
      if (!ekranli) return;
      const calisildi = sonuclar.some((x) => !x.atlandi);
      const fikirler = [...new Set(sirali.flatMap((x) => (x.fikir?.trim() ? [x.fikir] : [])))];
      let parcalar = calisildi ? fikirler.flatMap((f) => kabulParcalari(kapsamOku(kok, f)).map((basliklar) => ({ f, basliklar }))) : [];
      for (let tur = 1; tur <= KABUL_TURU && !durdu; tur++) {
        const onarim = await ekranOnarimi();
        if (onarim) { toplamIs += 1; yield onarim; yield* ertelenenler(); }
        // Aralikli kosuda kacan bozulma liste kapanmadan bulunur.
        const bozuk: EkIs[] = testKusurlari(calisildi ? await oncekileriKos(listeSonu, { hepsi: true }) : [], fikirler[0]!, true);
        if (bozuk.length) { ekIsYaz(kok, bozuk); for (const x of bozuk) { for (const k of testKomutlari(x.dogrulama_komutu!)) gecenKomutlar.delete(k); toplamIs += 1; yield* dal(x); } yield* ertelenenler(); }
        const ta = ajanBul();
        if (!parcalar.length || !ta || durdu) { if (onarim && tur === 1) return; break; }
        yaz(t('kb_basliyor', { sayi: parcalar.length }));
        const eksikParcalar: typeof parcalar = [];
        const yeni: EkIs[] = [];
        for (const [i, p] of parcalar.entries()) {
          if (Date.now() >= listeSonu) break;
          const d = await denetle(ta, `kabul-${tur}-${i + 1}`, kabulIstemi(p.f, p.basliklar, izinli), listeSonu);
          if (!d.tamam || !d.komut) { if (d.bakamadi) yaz(t('parantez', { metin: t('dn_parca_bakamadi', { liste: kisalt(p.basliklar.map((b) => b.ad).join(', '), 300).metin, neden: d.bakamadi }) })); else if (d.eksikler.length) yaz(t('parantez', { metin: t('dn_atlandi', { neden: d.neden ?? '' }) })); continue; }
          const liste = kisalt(d.eksikler.join('; ') || p.basliklar.map((b) => b.ad).join('; '), 3500).metin;
          eksikParcalar.push(p);
          yeni.push({ kimlik: `kabul-${createHash('sha1').update(`${d.komut}\n${liste}`).digest('hex').slice(0, 10)}`, tur: 'ozellik', fikir: p.f,
            soru: t('kb_is', { liste }), beklenti: t('kb_beklenti', { liste }), yanlissa: t('kb_yanlissa'), dogrulama_komutu: d.komut });
        }
        yaz(yeni.length ? t('kb_eksik', { sayi: yeni.length }) : t('kb_temiz'));
        if (!yeni.length) break;
        ekIsYaz(kok, yeni);
        for (const x of yeni) { toplamIs += 1; yield* dal(x); }
        yield* ertelenenler();
        parcalar = eksikParcalar;
      }
    };
    let sira = -1;
    for await (const listeIsi of akis()) {
      sira += 1;
      if (!durdu) durdu = listeTavaniNe(); // tavan dolduysa yeni is acilmaz
      if (!durdu) {
        // Disk tabani: once isi biten ciktilar silinir; yine yer yoksa liste temiz durur (gece listesi diski doldurup cokmez).
        const olc = s.diskBos ?? diskBosAlani;
        if (olc(kok) < DISK_TABANI) {
          ciktilariTemizle(kok);
          const bos = olc(kok);
          if (bos < DISK_TABANI) {
            durdu = `diskte yer kalmadi (${Math.floor(bos / 1048576)} MB bos; en az ${DISK_TABANI / 1048576} MB gerekir)`;
            olay('disk_tabani', { bos, taban: DISK_TABANI });
            yaz(t('disk_doldu', { bos: Math.floor(bos / 1048576), taban: DISK_TABANI / 1048576 }));
          }
        }
      }
      if (durdu) break;
      const kimlik = isKimligi(listeIsi);
      const baslik = `[${sira + 1}/${toplamIs}]`;
      let ajanAdi = listeIsi.ajan ?? s.liste.ajan ?? s.varsayilanAjan ?? '';

      let is = defter.etiketleBul(kimlik);
      if (is && is.durum !== 'acik') {
        yaz(t('is_kapali', { baslik, durum: is.durum, soru: tekSatir(listeIsi.soru, 70) }));
        sonuclar.push({ kimlik, is_id: is.id, durum: is.durum, atlandi: true, deneme: 0, devir: 0, gecersiz: false, not: 'onceki kosuda kapanmis' });
        continue;
      }
      // Bagimlilik (Asama 77): beklenen is bitmeden bu is ajana verilmez; liste surer.
      const beklenen = beklenenAcik(listeIsi.bekler, listedekiler, (k) => defter.etiketleBul(k)?.durum === 'gecti');
      if (beklenen) {
        yaz(t('is_bekliyor', { baslik, bekler: beklenen, soru: tekSatir(listeIsi.soru, 70) }));
        sonuclar.push({ kimlik, is_id: is?.id ?? 0, durum: 'acik', atlandi: true, deneme: 0, devir: 0, gecersiz: false, not: `${beklenen} bekleniyor` });
        continue;
      }
      if (listeIsi.insan === true) {
        // Kullanicinin varligini isteyen adim (Asama 57): surucu ajana vermez, liste surer.
        yaz(t('is_insan', { baslik, soru: tekSatir(listeIsi.soru, 70) }));
        sonuclar.push({ kimlik, is_id: is?.id ?? 0, durum: 'acik', atlandi: true, deneme: 0, devir: 0, gecersiz: false, not: 'insan gerektirir' });
        continue;
      }
      const izinBekleyen = bekleyenProgramlar(kok, kimlik);
      if (izinBekleyen.length) {
        // Kurulum izni (Asama 103): kullanici pencereden izin verene dek is ajana verilmez; liste surer.
        yaz(t('is_kurulum_bekliyor', { baslik, programlar: izinBekleyen.join(', '), soru: tekSatir(listeIsi.soru, 70) }));
        sonuclar.push({ kimlik, is_id: is?.id ?? 0, durum: 'acik', atlandi: true, deneme: 0, devir: 0, gecersiz: false, not: `kurulum izni bekliyor: ${izinBekleyen.join(', ')}` });
        continue;
      }
      const kurulumIzni = izinliProgramlari(kok, kimlik);
      const gitOnce = kip === 'yok' ? null : saklamaBasi(kok, kimlik, kip === 'yerel' && !!listeIsi.fikir?.trim());
      const isSonu = s.liste.is_sure_tavani_dk === undefined ? Infinity : Date.now() + s.liste.is_sure_tavani_dk * 60_000;
      const sonZamanMs = Math.min(listeSonu, isSonu);
      const kalanSure = (): number => Math.max(0, sonZamanMs - Date.now());
      // Kesif (Asama 29): "oneri" yazilmissa ajani oneri secer; her adimda bir is verisi en az kurulu ajana gider.
      let secimNotu = '';
      if (ajanAdi === ONERI_AJANI) {
        if (is) ajanAdi = is.ajan; // yarida kalmis is: onceki kosuda secilen ajanla surer
        else {
          kurulu ??= Object.keys(ajanlar).filter((a) => ajanlar[a]!.komutBul() != null);
          const sira = (oneriSirasi.get(listeIsi.tur) ?? 0) + 1;
          oneriSirasi.set(listeIsi.tur, sira);
          const secim = ajanSec({
            tur: listeIsi.tur, olcumler: defter.olcumler(), kurulu, sira,
            kesifOrani: typeof bekciler.kesif_orani === 'number' ? bekciler.kesif_orani : VARSAYILAN_KESIF_ORANI,
            oneriAyarlari: projeOneriAyarlari(kok),
            turOnerisi: projeOnerisi(defter, projeOneriAyarlari(kok)).find((x) => x.tur === listeIsi.tur),
          });
          ajanAdi = secim?.ajan ?? '';
          secimNotu = secim?.neden ?? t('k_kurulu_yok');
          olay('ajan_secimi', { kimlik, tur: listeIsi.tur, ajan: ajanAdi, kesif: secim?.kesif ?? false, sira });
        }
      }
      if (kotasiDolan.has(ajanAdi) && ucretsizYedek(ajanAdi)) {
        const y = ucretsizYedek(ajanAdi)!;
        secimNotu = [secimNotu, t('k_ucretsiz_kota', { ajan: ajanAdi, yedek: y })].filter(Boolean).join(' ');
        ajanAdi = y;
      }
      let tanim = ajanlar[ajanAdi];
      // Komutsuz is (Asama 32): kayit acilmadan once ajan kabul testini yazar; kayit o testin komutuyla acilir.
      let komut = (listeIsi.dogrulama_komutu ?? '').trim();
      let hazirlik: TestOnceSonucu | null = null;
      const kesilen = is;
      if (!is && !komut) {
        if (!tanim) {
          const neden = t('to_ajan_yok', { ajan: ajanAdi || t('yok') });
          yaz(t('kayit_acilamadi', { baslik, neden }));
          olay('test_once', { kimlik, tamam: false, neden });
          sonuclar.push({ kimlik, is_id: 0, durum: 'kaldi', atlandi: false, deneme: 0, devir: 0, gecersiz: true, not: `test once: ${neden}` });
          continue;
        }
        yaz(t('to_basliyor', { baslik, ajan: ajanAdi, soru: tekSatir(listeIsi.soru, 70) }));
        const etiketDosyasi = createHash('sha1').update(kimlik).digest('hex').slice(0, 8);
        const ta = tanim;
        hazirlik = await yardimciOturum(kok, () => testOnceYazdir({
          kok, tanim: ta, is: listeIsi, izinli: defter.ayarlar.izinli_programlar, butun: butunu(listeIsi), denemeSayisi: denemeSiniri, gecenKabul: Boolean(listeIsi.fikir),
          ciktiDosyasi: projeYolu(kok, `.mihenk/ciktilar/hazirlik-${etiketDosyasi}.txt`, 'dosya'),
          dogrulamaCiktisi: projeYolu(kok, `.mihenk/ciktilar/hazirlik-${etiketDosyasi}-test.txt`, 'dosya'),
          geriAlmaDizini: projeYolu(kok, `.mihenk/ciktilar/hazirlik-${etiketDosyasi}-geri`, 'dizin'),
          sonZamanMs,
          kosucu: (x, istem) => kotaliKostur(x, istem, projeYolu(kok, `.mihenk/ciktilar/hazirlik-${etiketDosyasi}.txt`, 'dosya'), sonZamanMs),
        }));
        olay('test_once', { kimlik, tamam: hazirlik.tamam, komut: hazirlik.komut ?? null, neden: hazirlik.neden ?? null, test_dosyalari: hazirlik.test_dosyalari,
          geri_alinan: hazirlik.geri_alinan ?? [], geri_alinamayan: hazirlik.geri_alinamayan ?? [] });
        if (!hazirlik.tamam) {
          const geriNotu = [
            ...(hazirlik.geri_alinan?.length ? [t('to_geri_alindi', { dosyalar: hazirlik.geri_alinan.slice(0, 5).join(', ') })] : []),
            ...(hazirlik.geri_alinamayan?.length ? [t('to_geri_alinamadi', { dosyalar: hazirlik.geri_alinamayan.slice(0, 5).join(', ') })] : []),
          ].join('; ');
          const neden = (hazirlik.neden ?? '') + (geriNotu ? `; ${geriNotu}` : '');
          yaz(t('to_olmadi', { baslik, neden }));
          sonuclar.push({ kimlik, is_id: 0, durum: 'kaldi', atlandi: false, deneme: 0, devir: 0, gecersiz: true, not: `test once: ${neden}` });
          continue;
        }
        komut = hazirlik.komut!;
        yaz(t('to_tamam', { baslik, komut, dosyalar: hazirlik.test_dosyalari.join(', ') }));
      }
      if (!is) {
        try {
          is = defter.isAc({
            tur: listeIsi.tur, soru: kisaltAlan(listeIsi.soru), beklenti: kisaltAlan(listeIsi.beklenti), yanlissa: kisaltAlan(listeIsi.yanlissa),
            dogrulama_komutu: komut, ajan: ajanAdi === '' ? 'belirtilmedi' : ajanAdi, model: 'aracin varsayilani',
            istemci: SURUCU_ISTEMCISI, etiket: kimlik,
            ...(listeIsi.zaman_asimi_sn === undefined ? {} : { zaman_asimi_sn: listeIsi.zaman_asimi_sn }),
            ...(listeIsi.zorluk === undefined ? {} : { zorluk: listeIsi.zorluk }),
            ...(listeIsi.aile === undefined ? {} : { aile: listeIsi.aile }),
            ...(listeIsi.bilgi_komutu === undefined ? {} : { bilgi_komutu: listeIsi.bilgi_komutu }),
            ...(listeIsi.bolme_plani === undefined ? {} : { bolme_plani: listeIsi.bolme_plani }),
          });
        } catch (e) {
          // Kaydi acilamayan is (eksik alan, izinsiz komut) listeyi durdurmaz.
          const neden = e instanceof Error ? e.message : String(e);
          yaz(t('kayit_acilamadi', { baslik, neden }));
          olay('kayit_acilamadi', { kimlik, neden });
          sonuclar.push({ kimlik, is_id: 0, durum: 'kaldi', atlandi: false, deneme: 0, devir: 0, gecersiz: true, not: `kayit acilamadi: ${neden}` });
          continue;
        }
      }
      const isId = is.id;
      if (hazirlik?.kosu) {
        // Hazirlik oturumunun kullanimi ve notu ise baglanir (oturum 0: is kaydindan once).
        try {
          defter.kullanimEkle({ is_id: isId, ajan: ajanAdi, ...hazirlik.kosu.kullanim, oturum: 0, sure_ms: hazirlik.kosu.sure_ms });
        } catch {
          // kullanim yazilamamasi isi durdurmaz
        }
        surucuNotu(isId, t('to_not', { komut, dosyalar: hazirlik.test_dosyalari.join(', ') }));
      }
      if (secimNotu) {
        surucuNotu(isId, secimNotu);
        yaz(t('satir_not', { baslik, not: secimNotu }));
      }
      yaz(t('is_basliyor', { baslik, id: isId, ajan: ajanAdi || t('yok'), soru: tekSatir(listeIsi.soru, 70) }));
      // Bos kanit bekcisi: ajan baslamadan dogrulama bir kez kosulur (yeniden baslatilan listede ikinci kez kosulmaz).
      const baslangic = await defter.baslangicDogrula(isId, sonZamanMs);
      if (baslangic.kosuldu && baslangic.gecti) {
        yaz(t('bos_kanit_uyarisi', { baslik }));
      }

      // Yarida kesilen is (Asama 96): harcanan denemeler sayilir (en az bir hak kalir), yeni oturum dosyalarin yarim olabilecegini bilir.
      let deneme = kesilen ? Math.min(kesilen.deneme_sayisi ?? 0, Math.max(0, denemeSiniri - 1)) : 0;
      let devir = 0;
      let devirNotu: string | null = null;
      if (kesilen) {
        devirNotu = 'Bu is yarida kesildi (bilgisayar ya da mihenk kapandi); onceki oturum ne yaptigini yazamadi. Dosyalarda yarim ya da tutarsiz degisiklik olabilir. '
          + 'Once var olan hali incele (git varsa "git status" ve "git diff"), ise yarayani koru, yarim kalani tamamla ya da duzelt; sifirdan baslama.';
        surucuNotu(isId, t('dv_surdu'));
        yaz(t('satir_not', { baslik, not: t('dv_surdu') }));
      }
      let gecersiz = false;
      let kurulumIstegi: string[] = [];
      let not = '';
      let gerilemeNotu = '';
      let ekranNotu = '';
      let sonHatalar: string[] | null = null;
      let denet: { komut: string | null; eksikler: string[]; dosyalar: Map<string, Buffer> } | null = null;
      let butceNotu = '';
      let kotaBekleme = 0;
      let oncekiHata: string | null = null;
      listeIsleri.push(isId);
      const isTavaniNe = (): string => Date.now() >= isSonu
        ? `is sure tavani (${s.liste.is_sure_tavani_dk} dk) doldu`
        : s.liste.is_butce_usd !== undefined && maliyet([isId]) >= s.liste.is_butce_usd
          ? `is dolar tavani (${s.liste.is_butce_usd} USD) doldu (harcanan ${round6(maliyet([isId]))} USD)` : '';

      while (deneme < denemeSiniri) {
        // Tavanlar: her oturumdan once.
        const listeTavani = listeTavaniNe();
        const isTavani = isTavaniNe();
        if (listeTavani || isTavani) {
          butceNotu = `butce: ${listeTavani || isTavani}`;
          if (listeTavani) durdu = listeTavani;
          surucuNotu(isId, butceNotu);
          yaz(t('satir_not', { baslik, not: butceNotu }));
          olay('tavan', { is_id: isId, neden: butceNotu, liste: Boolean(listeTavani) });
          break;
        }
        if (!tanim) {
          not = `ajan tanimli degil: "${ajanAdi}". Gecerli: ${Object.keys(ajanlar).join(', ')}`;
          surucuNotu(isId, not);
          break;
        }
        const once = korunan.map((d) => depoDurumu(d));
        const programlarOnce = programlariOku();
        const ciktiDosyasi = projeYolu(kok, `.mihenk/ciktilar/ajan-is-${isId}-oturum-${deneme + devir + 1}.txt`, 'dosya');
        olay('oturum_basla', { is_id: isId, ajan: tanim.ad, deneme: deneme + 1, devir });
        const oturumBasi = Date.now();
        const kosu = await ajaniKostur(tanim, istemYaz(defter.rapor({ is_id: isId }).is as IsGorunumu, devirNotu, butunu(listeIsi), girisSayfasi(kok), kurulumIzni), {
          cwd: kok, zamanAsimiMs: Math.min(ajanZamanAsimiMs, kalanSure()), baglamEsigi, ciktiDosyasi,
        });
        // MCP baglanti olcumu: arac deftere oturumda ne zaman baglandi (ilk ciktiya gore).
        const baglanti = baglantiOlc(kok, { baslangic: oturumBasi, bitis: Date.now() + 1000, istemci: tanim.istemci, ilkCiktiMs: kosu.ilk_cikti_ms ?? null });
        olay('oturum_bitti', { is_id: isId, ajan: tanim.ad, cikis_kodu: kosu.cikis_kodu, zaman_asimi: kosu.zaman_asimi, esik_asildi: kosu.esik_asildi, baglam: kosu.baglam, sure_ms: kosu.sure_ms, hata: kosu.baslatma_hatasi ?? null, ...baglanti });

        // Ajan proje disinda bir sey degistirdi mi?
        if (!kosu.baslatma_hatasi) {
          // Oturumun kullanimi ise baglanir (Asama 5): her oturum, devir ve basarisiz deneme dahil.
          defter.kullanimEkle({ is_id: isId, ajan: tanim.ad, ...kosu.kullanim, oturum: deneme + devir + 1, sure_ms: kosu.sure_ms });
        }
        const degisen = korunan.filter((d, i) => once[i] !== null && depoDurumu(d) !== once[i]);
        if (degisen.length > 0) {
          gecersiz = true;
          not = `GECERSIZ: ajan proje disinda degisiklik yapti (${degisen.join(', ')}). O klasore "git status" ile bakin; surucu oraya dokunmadi.`;
          surucuNotu(isId, not);
          olay('proje_disi_degisiklik', { is_id: isId, dizinler: degisen });
          break;
        }
        // Izinsiz kurulum (Asama 103): oturumdan once yok, sonra var olan program.
        const kurulan = yeniProgramlar(programlarOnce, programlariOku());
        if (kurulan.length > 0 && kurulumIzni.length === 0) {
          gecersiz = true;
          not = `GECERSIZ: ajan izinsiz program kurdu (${kurulan.join(', ')}). Istemiyorsaniz Windows Ayarlar > Uygulamalar'dan kaldirin.`;
          surucuNotu(isId, not);
          olay('izinsiz_kurulum', { is_id: isId, programlar: kurulan });
          break;
        }
        if (kurulan.length > 0) {
          surucuNotu(isId, `izinle kuruldu: ${kurulan.join(', ')}`);
          olay('izinli_kurulum', { is_id: isId, programlar: kurulan, izin: kurulumIzni });
        }
        const istek = istekAl(kok, kimlik, listeIsi.soru);
        if (istek && istek.programlar.some((p) => !kurulumIzni.some((x) => x.toLowerCase() === p.toLowerCase()))) {
          kurulumIstegi = istek.programlar;
          not = `kurulum izni bekliyor: ${istek.programlar.join(', ')}${istek.neden ? ` (${istek.neden})` : ''}`;
          surucuNotu(isId, not);
          olay('kurulum_istegi', { is_id: isId, programlar: istek.programlar, neden: istek.neden });
          break;
        }
        if (kalanSure() === 0) {
          const listeSonTavan = Date.now() >= listeSonu ? listeTavaniNe() : '';
          const sonTavan = listeSonTavan || isTavaniNe();
          butceNotu = `butce: ${sonTavan}`;
          if (listeSonTavan) durdu = listeSonTavan;
          surucuNotu(isId, butceNotu);
          olay('tavan', { is_id: isId, neden: butceNotu, liste: Boolean(listeSonTavan) });
          break;
        }
        if (kosu.baslatma_hatasi) {
          not = `ajan baslatilamadi: ${kosu.baslatma_hatasi}`;
          surucuNotu(isId, not);
          break;
        }
        // Kota / hiz siniri: model saglayicisi reddetti; ajanin denemesi sayilmaz, bekleyip yeniden denenir.
        const saglayici = saglayiciHatasi(okuSessiz(ciktiDosyasi));
        if (saglayici && (defter.rapor({ is_id: isId }).is as IsGorunumu).durum === 'acik' && ucretsizKotaMi(saglayici)) {
          // Ucretsiz kota (Asama 61): hesap geneli, dakikalar icinde dolmaz; beklenmez. Oteki ucretsiz arac varsa is ona gecer (deneme sayilmaz).
          kotasiDolan.add(tanim.ad);
          const y = ucretsizYedek(tanim.ad);
          olay('ucretsiz_kota', { is_id: isId, ajan: tanim.ad, yedek: y, hata: saglayici });
          if (y) {
            const m = t('k_ucretsiz_kota', { ajan: tanim.ad, yedek: y });
            surucuNotu(isId, m);
            yaz(t('satir_not', { baslik, not: m }));
            ajanAdi = y;
            tanim = ajanlar[y]!;
            continue;
          }
          // Gecilecek arac yoksa is yakilmaz: asagidaki beklemeye duser.
        }
        if (saglayici && (defter.rapor({ is_id: isId }).is as IsGorunumu).durum === 'acik') {
          // Kapasite tahmini icin: o an pencere icinde olculen tuketim kaydedilir (Asama 27). Kayit yazilamazsa liste durmaz.
          try {
            defter.kotaSiniriEkle(tanim.ad);
          } catch {
            // yoksay
          }
          const sinir = s.liste.kota_bekleme_sayisi ?? KOTA_BEKLEME_SAYISI;
          if (kotaBekleme < sinir) {
            kotaBekleme += 1;
            const beklemeMs = Math.min(s.kotaBeklemeMs ?? (s.liste.kota_bekleme_dk ?? KOTA_BEKLEME_DK) * 60_000, kalanSure());
            const m = `model saglayicisi hatasi (${tekSatir(saglayici, 120)}); ${Math.round(beklemeMs / 1000)} sn beklenip yeniden denenecek (${kotaBekleme}/${sinir})`;
            surucuNotu(isId, m);
            yaz(t('satir_not', { baslik, not: m }));
            olay('kota_bekleme', { is_id: isId, bekleme_ms: beklemeMs, sayi: kotaBekleme, hata: saglayici });
            await new Promise((r) => setTimeout(r, beklemeMs));
            continue;
          }
          not = `model saglayicisi ${sinir} beklemeden sonra da reddetti: ${tekSatir(saglayici, 160)}`;
          surucuNotu(isId, not);
          butceNotu = `kota: ${not}`;
          durdu = not; // sonraki isler ayni sinira carpip bosa kapanmasin
          break;
        }
        if (kosu.esik_asildi && devir < devirSiniri) {
          // Baglam butcesi asildi: oturum kapatildi; yenisi devir notuyla acilir. Bu bir basarisiz deneme sayilmaz.
          devir += 1;
          devirNotu = kisalt(
            `Onceki oturum baglami sisirdigi icin kapatildi (yaklasik ${kosu.baglam} token). Simdiye kadar yapilan degisiklikler diskte duruyor; ` +
              `once neyin yapildigina bak, kaldigin yerden surdur, gereksiz cikti uretme. Onceki oturumun son iletisi: ${kosu.son_metin || '(yok)'}`,
            1500,
          ).metin;
          surucuNotu(isId, `baglam esigi (${baglamEsigi}) asildi (${kosu.baglam} token): oturum devredildi (${devir}. devir)`);
          yaz(t('devir', { baslik, devir }));
          continue;
        }

        deneme += 1;
        if ((defter.rapor({ is_id: isId }).is as IsGorunumu).durum !== 'acik') break; // ajan defteri kullanip isi kendisi kapatti
        // Gerileme bekcisi: listenin basinda gecen butun test takimi simdi kaliyorsa is bu denemede gecemez.
        if (gerileme?.kip === 'her_iste') {
          const g = await gerileme.kos(`is-${isId}-deneme-${deneme}`, sonZamanMs);
          if (!g.gecti) {
            gerilemeNotu = `gerileme: listenin basinda gecen butun test takimi (${gerileme.komut}) simdi kaliyor; is kendi dogrulamasini gecse de "gecti" sayilmaz`;
            surucuNotu(isId, `${deneme}. deneme: ${gerilemeNotu}. Cikti: ${g.dosya}`);
            yaz(t('deneme_notu', { baslik, deneme, not: gerilemeNotu }));
            devirNotu = kisalt(`Bu is daha once denendi (${deneme}. deneme). Senin degisikligin, onceden gecen testleri bozdu: ${gerileme.komut} kaliyor. ` +
              `Bozdugun yeri duzelt; testleri degistirme. Ciktinin sonu: ${g.ozet}`, 1500).metin;
            continue;
          }
          gerilemeNotu = '';
        }
        // Fikirden cikan is uc kapidan daha gecer (Asama 92, 94): ekranda yeni hata yok, onceki islerin testleri duruyor, denetci eksik
        // gosteremiyor. Biri kalirsa is kendi testini gecse de bu denemede gecemez.
        if (listeIsi.fikir?.trim()) {
          ekranNotu = '';
          const kal = (kisa: string, yonerge: string): void => {
            ekranNotu = kisa;
            surucuNotu(isId, `${deneme}. deneme: ${kisa}`);
            yaz(t('deneme_notu', { baslik, deneme, not: tekSatir(kisa, 400) }));
            devirNotu = kisalt(`Bu is daha once denendi (${deneme}. deneme). ${yonerge}`, 3000).metin;
          };
          const once = isOncesi(kok, isId);
          /** Isten once de var olan kusur: is suclanmaz; kusur kendi isi olur ve hemen ardindan giderilir. */
          const eskiKusur = (ne: string, sinif: 'onceden' | 'acik', k: EkIs = kusurIsi(ne, listeIsi.fikir!)): void => {
            const ekler = ekIsleriOku(kok);
            if (ekler.some((x) => x.kimlik === k.kimlik)) return;
            if (onarimDerinligi(kimlik, ekler) >= ONARIM_DERINLIGI) {
              surucuNotu(isId, t('nd_sinir', { ne }));
              yaz(t('satir_not', { baslik, not: t('nd_sinir', { ne: tekSatir(ne, 300) }) }));
              return;
            }
            ekIsYaz(kok, [{ ...k, ust: kimlik }]);
            surucuNotu(isId, t(`nd_${sinif}`, { ne }));
            yaz(t('satir_not', { baslik, not: t(`nd_${sinif}`, { ne: tekSatir(ne, 300) }) + (onarimMi(kimlik) ? ` ${t('on_sona')}` : '') }));
          };
          const onarimNotu = (): string => { const m = etkiMetni(etkiAnalizi(kok, once)); return m.length ? ` Duzeltmeden once ortak noktayi bul: ayni parcayi kullanan her yeri kontrol et, duzeltmeyi ortak noktaya yap. ${m.join(' ')}` : ''; };
          // Surucunun kendi actigi onarim isinde dogrulama zaten ekranin uzun gezintisidir.
          if (!kimlik.startsWith('ekran-')) {
            const e = await ekranaBak(false, sonZamanMs);
            let yeni = e?.hatalar.filter((h) => !bilinenHatalar.has(hataOzu(h))) ?? [];
            if (yeni.length && once) {
              // Neden: ayni gezinti is oncesi programda da ayni hatayi veriyor mu, hata eski satirlardan mi geciyor?
              const g = girisSayfasi(kok)!;
              const o = once.has(g) ? await isOncesindeKos(kok, once, (kopya) => ekranKos(kopya, g, false, sonZamanMs)) : null;
              const eskiler = new Set((o?.hatalar ?? []).map(hataOzu));
              const sinif = new Map(yeni.map((h) => [h, ekranNedeni(h, e!.yerler, once, eskiler)]));
              olay('neden', { is_id: isId, siniflar: Object.fromEntries(sinif) });
              for (const h of yeni) { const n = sinif.get(h)!; if (n === 'onceden' || n === 'acik') { eskiKusur(h, n); bilinenHatalar.add(hataOzu(h)); } }
              yeni = yeni.filter((h) => sinif.get(h) === 'yeni');
            }
            if (e) sonHatalar = e.hatalar;
            if (yeni.length > 0) {
              kal(`ekran: program tarayicida acilinca hata veriyor: ${tekSatir(yeni.join('; '), 400)}`,
                `Testin gecse bile program gercek tarayicida hata veriyor; kullanici bunu gorur. Nedenini bul ve duzelt, --dene komutuyla ayni yoldan gecip dogrula. Hatalar: ${yeni.join('; ')}.${onarimNotu()}`);
              continue;
            }
          }
          let bozulan = await oncekileriKos(sonZamanMs, { haric: is.dogrulama_komutu });
          if (bozulan.length) {
            const sinif = await testNedeni(kok, once, bozulan, (d, k) => kalanlar(d, k, sonZamanMs));
            olay('neden', { is_id: isId, siniflar: Object.fromEntries(sinif) });
            const onceden = [...sinif].filter(([, n]) => n === 'onceden').map(([k]) => k);
            for (const x of testKusurlari(onceden, listeIsi.fikir)) {
              const sayi = testKomutlari(x.dogrulama_komutu!).length;
              eskiKusur(t(sayi > 1 ? 'nd_testler' : 'nd_test', { sayi, komut: x.dogrulama_komutu! }), 'onceden', x);
            }
            for (const k of onceden) gecenKomutlar.delete(k);
            for (const [k, n] of sinif) {
              if (n === 'olcu') surucuNotu(isId, t('nd_olcu', { komut: k }));
            }
            bozulan = bozulan.filter((k) => sinif.get(k) === 'yeni');
          }
          let hakem = '';
          if (bozulan.some((k) => testinIsi.has(k))) {
            const u = await testleriUyarla(tanim, listeIsi, isId, bozulan.filter((k) => testinIsi.has(k)), etkiMetni(etkiAnalizi(kok, once)), sonZamanMs);
            for (const x of u.filter((y) => y.uyarlandi)) { const n = t('uy_uyarlandi', { komut: x.komut, neden: tekSatir(x.neden, 300) }); surucuNotu(isId, n); yaz(t('satir_not', { baslik, not: n })); }
            bozulan = bozulan.filter((k) => !u.some((x) => x.uyarlandi && x.komut === k));
            hakem = u.filter((x) => !x.uyarlandi && x.neden).map((x) => `${x.komut}: ${tekSatir(x.neden, 400)}`).join(' | ');
          }
          if (bozulan.length) {
            kal(t('on_bozuldu', { liste: bozulan.join('; ') }), `Senin degisikligin onceki islerin gecen testlerini bozdu; hem bu isi hem onlari calisir birak, testleri degistirme. Kalan komutlar: ${bozulan.join('; ')}.${hakem ? ` Ayri denetcinin gordugu: ${hakem}.` : ''}${onarimNotu()}`);
            continue;
          }
          const kalir = async (k: string): Promise<boolean> => (await kalanlar(kok, [k], sonZamanMs, listeIsi.zaman_asimi_sn)).length > 0;
          if (!/^(ekran|kabul|yayilma)-/.test(kimlik) && kalanSure() > 0 && !(await kalir(is.dogrulama_komutu))) {
            if (!denet) {
              const d = await denetle(tanim, `is-${isId}`, denetciIstemi(listeIsi, izinli, butunu(listeIsi), etkiMetni(etkiAnalizi(kok, once))), sonZamanMs);
              if (d.kosu) { try { defter.kullanimEkle({ is_id: isId, ajan: tanim.ad, ...d.kosu.kullanim, oturum: 0, sure_ms: d.kosu.sure_ms }); } catch { /* kullanim yazilamamasi isi durdurmaz */ } }
              denet = { komut: d.tamam ? d.komut! : null, eksikler: d.eksikler, dosyalar: new Map((d.tamam ? d.test_dosyalari : []).map((y) => [y, readFileSync(projeYolu(kok, y, 'dosya'))])) };
              surucuNotu(isId, d.tamam ? t('dn_eksik', { liste: d.eksikler.join('; ') }) : d.eksikler.length ? t('dn_atlandi', { neden: d.neden ?? '' }) : d.bakamadi ? t('dn_bakamadi', { neden: d.bakamadi }) : t('dn_not'));
            }
            // Denetcinin testi isi yapan ajandan korunur: degistiyse eski haline doner.
            for (const [y, icerik] of denet.dosyalar) { mkdirSync(dirname(projeYolu(kok, y, 'dosya')), { recursive: true }); writeFileSync(projeYolu(kok, y, 'dosya'), icerik); }
            if (denet.komut && await kalir(denet.komut)) {
              const liste = denet.eksikler.join('; ') || denet.komut;
              kal(t('dn_eksik', { liste }), `Ayri bir denetci programi kullanici gibi denedi; istenen su seyler yok ya da calismiyor: ${liste}. Bunlari tamamla. Ayni isi yapan baska yerler de ayni kusuru tasiyabilir: koddan bul, duzeltmeyi ortak bir isleve topla ve hepsi onu kullansin.${onarimNotu()} Gosteren test: ${denet.komut} (testi degistirme).`);
              continue;
            }
          }
        }
        ekranKoprusuYaz(kok);
        const hukum = await defter.hukumVer({ is_id: isId, surucu: true, sonZamanMs });
        if (hukum.kapandi) break;
        const neden = kosu.zaman_asimi
          ? `ajan oturumu ${ajanZamanAsimiSn} saniyede bitmedi, kapatildi`
          : kosu.esik_asildi
            ? 'baglam esigi yine asildi, devir siniri doldu'
            : `ajan durdu (cikis kodu ${kosu.cikis_kodu}) ama dogrulama gecmedi`;
        surucuNotu(isId, `${deneme}. deneme: ${neden}`);
        yaz(t('deneme_notu', { baslik, deneme, not: neden }));
        // Dongu kesici: dogrulama iki denemede ayni hatayi verdiyse ajan ilerlemiyor; kalan denemeler harcanmaz.
        const hata = hataImzasi(hukum.dogrulama.cikti_ozeti);
        if (bekciler.bekci_dongu !== false && oncekiHata !== null && hata === oncekiHata && deneme < denemeSiniri) {
          not = `dongu: dogrulama ${deneme - 1}. ve ${deneme}. denemede ayni hatayi verdi; kalan denemeler harcanmadi`;
          surucuNotu(isId, not);
          yaz(t('satir_not', { baslik, not }));
          olay('dongu_kesildi', { is_id: isId, deneme });
          break;
        }
        oncekiHata = hata;
        devirNotu = kisalt(
          `Bu is daha once denendi ve dogrulama gecmedi (${deneme}. deneme; ${neden}). Diskteki degisiklikler duruyor. ` +
            `Dogrulama ciktisinin sonu: ${hukum.dogrulama.cikti_ozeti || '(bos)'}`,
          1500,
        ).metin;
      }

      const oncekiHatalar = bilinenHatalar;
      if (sonHatalar) bilinenHatalar = new Set(sonHatalar.map(hataOzu));
      // Kapanis: ya gecti, ya ajan kapatti, ya da takildi.
      let son = defter.rapor({ is_id: isId }).is as IsGorunumu;
      if (kurulumIstegi.length && son.durum === 'acik') {
        // Is kapanmaz (Asama 103): izin gelince yeniden verilir; diskteki degisiklikler durur.
        yaz(t('is_kurulum_istedi', { baslik, programlar: kurulumIstegi.join(', '), soru: tekSatir(listeIsi.soru, 70) }));
        olay('is_bitti', { is_id: isId, kimlik, durum: 'acik', deneme, devir, gecersiz: false, kurulum_istegi: kurulumIstegi });
        sonuclar.push({ kimlik, is_id: isId, durum: 'acik', atlandi: false, deneme, devir, gecersiz: false, not });
        continue;
      }
      if (son.durum === 'acik') {
        if (!butceNotu && kalanSure() === 0) {
          if (Date.now() >= listeSonu) durdu = listeTavaniNe();
          butceNotu = `butce: ${durdu || isTavaniNe()}`;
        }
        // Gerilemeyle biten is "belirsiz" kapanir: kendi dogrulamasi gecebilir, "kaldi" ile celisir ve "gecti"ye dusmemeli.
        const belirsiz = gecersiz || gerilemeNotu !== '' || ekranNotu !== '' || butceNotu !== '';
        const gerekce = gecersiz ? not : butceNotu !== '' ? butceNotu : gerilemeNotu !== '' ? `takildi: ${gerilemeNotu}` : ekranNotu !== '' ? `takildi: ${ekranNotu}` : `takildi: ${not || `${deneme} denemede dogrulama gecmedi`}`;
        try {
          await defter.hukumVer({ surucu: true, is_id: isId, hukum: belirsiz ? 'belirsiz' : 'kaldi', gerekce: kisalt(gerekce, 900).metin, sonZamanMs });
        } catch (e) {
          // Son anda dogrulama gecerse "kaldi" verilemez: is gercekten gecmistir.
          if (!(e instanceof Ret) || e.kod !== 'HUKUM_CELISKILI') throw e;
          await defter.hukumVer({ is_id: isId, surucu: true, sonZamanMs });
        }
        son = defter.rapor({ is_id: isId }).is as IsGorunumu;
      }
      if (listeIsi.fikir?.trim()) {
        if (son.durum === 'gecti' && !gecersiz && tanim && (denet?.komut || kimlik.startsWith('kusur-'))) await yayilmaBak(listeIsi, tanim, isId, denet?.komut ? denet.eksikler : [listeIsi.yanlissa]);
        if (son.durum === 'gecti' && !gecersiz) for (const k of [is.dogrulama_komutu, denet?.komut]) { if (k && !kimlik.startsWith('ekran-')) { gecenTest(k, isId, listeIsi, k === is.dogrulama_komutu); fotografTut(kok, isId); } }
        else {
          // Yarim kalan is onceki testleri bozuk biraktiysa sonraki isler bundan sorumlu tutulmaz; son kabul yine gorur.
          const kalan = await bozaniGeriAl(isId, baslik, await oncekileriKos(listeSonu));
          if (geriAlinan.has(isId)) bilinenHatalar = oncekiHatalar;
          gecenKomutlar = new Set([...gecenKomutlar].filter((k) => !kalan.includes(k)));
        }
      }
      if (son.durum === 'gecti' && !gecersiz) {
        // Gerileme "gonderirken": gondermeden once tam takim; kalirsa yalniz yerelde saklanir, gonderilmez.
        let saklamaKipi = kip;
        if (bekciler.gerileme === 'gonderirken' && kip === 'yerel_gonder') {
          const g = await gerileme?.kos(`is-${isId}-gonderim`, sonZamanMs);
          if (!g?.gecti) {
            saklamaKipi = 'yerel';
            surucuNotu(isId, `gonderilmedi: tam test takimi (${gerileme?.komut ?? '-'}) kaliyor; yalniz yerelde saklandi. Cikti: ${g?.dosya ?? '-'}`);
            yaz(t('gonderilmedi', { baslik, dosya: g?.dosya ?? '-' }));
          }
        }
        const saklama = sakla(kok, saklamaKipi, `mihenk: is ${isId} gecti: ${tekSatir(listeIsi.soru, 60)}`, gitOnce, onayliHedef);
        not = saklama.not;
        olay('saklama', { is_id: isId, kip, commit: saklama.commit, push: saklama.push, not: saklama.not });
      } else if (not === '') {
        not = son.gerekce ?? '';
      }
      if (son.supheler.length > 0) not = `SUPHELI: ${son.supheler.join('; ')}. ${not}`;
      yaz(t('is_sonucu', { baslik, durum: son.durum.toUpperCase(), gecersiz: gecersiz ? t('gecersiz_ek') : '', not }));
      saklamaSonu(kok, gitOnce);
      if (son.durum !== 'gecti' && !geriAlinan.has(isId) && existsSync(join(defter.dizin, 'geri', `is-${isId}-son.json`))) {
        yaz(t('geri_al_hatirlatma', { baslik, id: isId }));
      }
      olay('is_bitti', { is_id: isId, kimlik, durum: son.durum, deneme, devir, gecersiz });
      sonuclar.push({ kimlik, is_id: isId, durum: son.durum, atlandi: false, deneme, devir, gecersiz, not });
    }
    // Gerileme "liste_sonunda": butun isler bitince tam takim bir kez.
    if (gerileme?.kip === 'liste_sonunda') {
      const g = await gerileme.kos('liste-sonu');
      gerilemeKaldi = !g.gecti;
      gerilemeSonu = t(g.gecti ? 'gerileme_sonu_gecti' : 'gerileme_sonu_kaldi', { komut: gerileme.komut, dosya: g.dosya });
      olay('gerileme_liste_sonu', { gecti: g.gecti, dosya: g.dosya });
    }
    // Olcume dayali oneri: butun testler hem esikten uzun hem listenin onemli bir payiysa daha hizli kip onerilir.
    if (gerileme && gerileme.kip !== 'gonderirken') {
      const ms = gerileme.harcananMs();
      const toplam = Date.now() - listeBasi;
      const esik = s.gerilemeOneriEsigi ?? GERILEME_ONERI_ESIGI;
      if (ms >= esik.enAzMs && toplam > 0 && ms / toplam >= esik.oran) {
        gerilemeOnerisi = t('gerileme_oneri', { dk: Math.round(ms / 6000) / 10, oran: Math.round((ms / toplam) * 100) });
        olay('gerileme_onerisi', { harcanan_ms: ms, liste_ms: toplam });
      }
    }
  } finally {
    defter.kapat();
  }

  const ozet = { toplam: sonuclar.length, gecti: 0, kaldi: 0, belirsiz: 0, acik: 0 };
  for (const r of sonuclar) ozet[r.durum] += 1;
  olay('liste_bitti', ozet);
  if (!durdu) fotograflariBirak(kok);
  if (gerilemeSonu) yaz(gerilemeSonu);
  if (gerilemeOnerisi) yaz(gerilemeOnerisi);
  if (durdu) {
    const kalan = Math.max(0, s.liste.isler.length - sonuclar.length);
    yaz(t('liste_durdu', { neden: durdu, kalan }));
    olay('liste_durdu', { neden: durdu, kalan });
  }
  yaz(t('liste_bitti', { gecti: ozet.gecti, kaldi: ozet.kaldi, belirsiz: ozet.belirsiz, toplam: ozet.toplam }));
  // Duz dilde rapor her liste sonunda yenilenir; bildirim istenirse gonderilir (Asama 14).
  try {
    // Kullanim olcutuyle temizlik (Asama 39): isi biten ciktilar silinir; kaldi ve belirsiz isinkiler kok neden icin durur.
    if (ayarlariOku(kok).cikti_temizligi !== false) {
      try {
        const tz = ciktilariTemizle(kok);
        if (tz.silinen.length) olay('cikti_temizligi', { silinen: tz.silinen.length, kalan: tz.kalan });
      } catch {
        // temizlik listeyi bozmaz
      }
    }
    const raporYolu = raporYaz(kok);
    yaz(t('rapor_satiri', { yol: raporYolu }));
    if (s.bildirim && ayarlariOku(kok).bildirim !== false) {
      const baslik = t(durdu ? 'bildirim_baslik_durdu' : 'bildirim_baslik_bitti');
      const metin = t('bildirim_metin', { toplam: ozet.toplam, gecti: ozet.gecti, kaldi: ozet.kaldi, belirsiz: ozet.belirsiz }) +
        (durdu ? t('bildirim_neden', { neden: durdu }) : '') + (gerilemeKaldi ? t('bildirim_gerileme') : '');
      const b = bildir(baslik, metin);
      olay('bildirim', { gosterildi: b.gosterildi, not: b.not });
      if (!b.gosterildi) yaz(t('parantez', { metin: b.not }));
    }
  } catch (e) {
    yaz(t('rapor_yazilamadi', { hata: e instanceof Error ? e.message : String(e) }));
  }
  return { ...(durdu ? { durdu } : {}), isler: sonuclar, ozet };
}
