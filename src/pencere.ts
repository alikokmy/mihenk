// Uygulama penceresi (Asama 16): kodlama bilmeyen kullanici icin tek pencere, sekmeli. Kurulum yok, yonetici izni yok: yerel bir
// sunucu yalniz 127.0.0.1'e baglanir ve sayfayi tarayicida gosterir. Her acilista rastgele bir anahtar uretilir; API istekleri bu
// anahtari ve dogru Host basligini tasimazsa reddedilir (baska bir web sitesi bu sunucuyu kullanamaz).
// Pencere, komut satirinin kullandigi islevlerin aynisini cagirir (ayarDegistir, kur, kaldir, geriAl, raporHtml, oneriHesapla):
// CLI ile pencere ayrismaz. Eslesme PENCERE_ESLEME'dedir ve test/pencere.test.ts her CLI komutunun karsiligini denetler.
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AYARLAR, ayarlariOku, ayarTanimi, degerCoz, ekAlanYaz, type AyarDegeri } from './ayar.js';
import { ayarDegistir, baglamYuku } from './ayar-cli.js';
import { kapanmaliMi, kisayolKoy, klasorSec, projelerKoku, projeUygunMu, sonProjeCikar, sonProjeEkle, sonProjeler, yeniProjeKlasoru } from './baslangic.js';
import { ayarlariOku as defterAyarlari, Defter, VARSAYILAN_AYARLAR } from './defter.js';
import { isabetSatiri } from './sonradan.js';
import { OPENCODE_SITESI, opencodeKur, type OpencodeKurDurumu } from './opencode-kur.js';
import { dilAyarla, hangiDil, METINLER, sec, sistemDili } from './dil.js';
import { agaciOldur, PROGRAM_ADI, VARSAYILAN_IZINLI } from './dogrulama.js';
import { geriAl, geriAlinanIsler } from './geri.js';
import { kaldir } from './kaldir.js';
import { kur } from './kur.js';
import { geriDonusuHazirla, guncellemeAcKapa, guncellemeBak, guncellemeSuruyor, projeyiYenile, surumDurumu } from './guncelle.js';
import { oneriMetni, projeOneriAyarlari } from './oneri.js';
import { projeOnerisi } from './proje-onerisi.js';
import { isNedeni, raporHtml } from './rapor.js';
import { ajaniKostur, isKimligi, LISTE_ALANLARI, listeAlaniDenetle, listeOku, type ListeIsi } from './surucu.js';
import { ekIsleriOku } from './denetci.js';
import { devamBak, devamSil, devamYaz, fikirDurumuOku, fikirDurumuSil, fikirDurumuYaz, planBellegi, planBellegiSil } from './devam.js';
import { ekranIsi, fikriBol, planlamaDosyalari } from './fikir.js';
import { basliklariTemizle, istegeEkle, kapsamCikar, type KapsamSonucu } from './kapsam.js';
import { TERCIH_SIRASI } from './kesif.js';
import { AJANLAR, type AjanTanimi } from './ajanlar.js';
import { PENCERE_SAYFASI } from './pencere-sayfa.js';
import { doktor, hataPaketi } from './doktor.js';
import { listeDenetimi } from './liste-denetim.js';
import { KURULUM_YASAGI, kurulumaIzinVer } from './kurulum.js';
import { elOturumlariniTopla } from './el-oturumu.js';

/** Acilis baglantisindaki tek kullanimlik anahtarin gecerlilik suresi (ms). */
const ACILIS_ANAHTARI_MS = 300000;
/** Pencere API'sine gelen istek govdesinin ust siniri (bayt). */
const ISTEK_GOVDE_SINIRI = 1000000;
/** Yerel sunucunun istek ve baslik zaman asimlari (ms). */
const ISTEK_ZAMAN_ASIMI_MS = 30000;
const BASLIK_ZAMAN_ASIMI_MS = 10000;
/** "Islere bol" planlamasinin ajan zaman asimi (ms). */
const PLANLAMA_ZAMAN_ASIMI_MS = 900000;
/** Acik kalan pencerede yeni surum denetiminin araligi (ms); gunde bir kosulu guncelle.ts'tedir. */
const GUNCELLEME_BAK_MS = 3_600_000;
/** Otomatik kapanma denetiminin araligi (ms). */
const KAPANMA_DENETIMI_MS = 10000;

const CLI = join(dirname(fileURLToPath(import.meta.url)), 'cli.js');

/** Pencerenin varsayilan portu; doluysa sonraki 20 port, o da olmazsa isletim sisteminin verdigi bos port denenir. */
/** Ise ozel ek alanlar: gecerli olanlar korunur (Asama 28 oncesi pencere bunlari kaydederken siliyordu). */
function isEkleri(x: Record<string, unknown>): Record<string, unknown> {
  const e: Record<string, unknown> = {};
  if (typeof x.kimlik === 'string' && x.kimlik.trim()) e.kimlik = x.kimlik.trim();
  if (typeof x.ajan === 'string' && x.ajan.trim()) e.ajan = x.ajan.trim();
  if (Number.isInteger(x.zaman_asimi_sn)) e.zaman_asimi_sn = x.zaman_asimi_sn;
  if (typeof x.zorluk === 'string' && ['kolay', 'orta', 'zor'].includes(x.zorluk)) e.zorluk = x.zorluk;
  for (const a of ['aile', 'bolme_plani', 'bilgi_komutu', 'bekler', 'fikir'] as const) if (typeof x[a] === 'string' && x[a].trim()) e[a] = x[a].trim();
  if (x.kusur === true) e.kusur = true;
  if (x.insan === true) e.insan = true;
  return e;
}

export const VARSAYILAN_PORT = 47700;

/** "Dosyayi ac" dugmesi: her ayarin bulundugu dosya (proje icinde sabit yollar; disaridan yol alinmaz). */
export function ayarDosyasi(ad: string): string {
  const arac: Record<string, string> = {
    arac_claude: '.mcp.json', arac_codex: '.codex/config.toml', arac_gemini: '.gemini/settings.json', arac_antigravity: '.agents/plugins/mihenk/mcp_config.json',
    arac_opencode: 'opencode.json', arac_kilo: 'kilo.json', arac_cline: '.cline/mcp_settings.json', arac_qwen: '.qwen/settings.json',
  };
  if (arac[ad]) return arac[ad]!;
  if (ad === 'yontem_metni') return 'AGENTS.md';
  if (ad === 'skiller') return '.claude/skills';
  return 'mihenk.json';
}

function isletimSistemiyleAc(yol: string): void {
  if (process.platform === 'win32') spawn('cmd.exe', ['/d', '/c', 'start', '""', `"${yol}"`], { windowsHide: true, windowsVerbatimArguments: true, detached: true, stdio: 'ignore' }).unref();
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [yol], { detached: true, stdio: 'ignore' }).unref();
}

/** Her CLI yonetim komutunun penceredeki karsiligi (sekme ve API). uyum gelistirici aracidir, pencerede yok. */
export const PENCERE_ESLEME: Record<string, { sekme: string; api: string } | { yok: string }> = {
  kur: { sekme: 'proje', api: 'POST /api/kur' },
  kaldir: { sekme: 'proje', api: 'POST /api/kaldir' },
  sur: { sekme: 'liste', api: 'POST /api/sur' },
  ayar: { sekme: 'ayarlar', api: 'POST /api/ayar' },
  rapor: { sekme: 'defter', api: 'GET /rapor' },
  kuyruk: { yok: 'dogrulama komutu olarak kullanilir (mihenk kuyruk --denetle); pencere is listesini kendisi gosterir' },
  hukum: { yok: 'ic kullanim: defter sunucusunun arka plan dogrulama sureci (hukum_ver arka_plan, Asama 71)' },
  'geri-al': { sekme: 'defter', api: 'POST /api/geri-al' },
  oneri: { sekme: 'oneri', api: 'GET /api/oneri' },
  doktor: { sekme: 'proje', api: 'GET /api/doktor' },
  'hata-paketi': { sekme: 'proje', api: 'POST /api/hata-paketi' },
  'maliyet-topla': { sekme: 'oneri', api: 'POST /api/maliyet-topla' },
  uyum: { yok: 'gelistirici araci: araclarin yonteme uyumunu olcer; uzun surer ve sonucu dosyaya yazar' },
  pencere: { yok: 'pencerenin kendisi' },
  ac: { yok: 'pencerenin kendisi: proje secmeden acar (baslangic ekrani)' },
  paketle: { yok: 'gelistirici araci: cevrimdisi kurulum paketini uretir' },
};

/**
 * Komut satirinin her seceneginin penceredeki karsiligi (Asama 30). ayar: Ayarlar sekmesi; liste: Is listesi > Liste ayarlari;
 * is: isin formu; gelismis: Ayarlar > Gelismis; yer: sayfadaki ogenin kimligi; yok: neden pencerede olmadigi.
 * test/pencere-tam.test.ts komut satirindaki her secenegin burada olmasini ve karsiligin sayfada bulunmasini zorlar.
 */
export type SecenekKarsiligi = { ayar: string } | { liste: string } | { is: string } | { gelismis: string } | { yer: string } | { yok: string };
export const SECENEK_ESLEME: Record<string, SecenekKarsiligi[]> = {
  '--hedef': [{ yok: 'pencere hep acildigi projede calisir; proje degistirmek Asama 31' }],
  '--arac': [{ ayar: 'arac_claude' }, { yok: 'uyum icin: gelistirici araci' }],
  '--senaryo': [{ yok: 'uyum: gelistirici araci' }],
  '--cikis': [{ yok: 'uyum ve paketle: gelistirici araclari' }],
  '--oturum-sn': [{ liste: 'oturum_dk' }],
  '--uyum': [{ yok: 'pencere uyum raporunu varsayilan yerinden kendisi okur' }],
  '--esik': [{ ayar: 'oneri_esik' }],
  '--en-az': [{ ayar: 'oneri_en_az' }],
  '--json': [{ yok: 'makine ciktisi; pencere zaten veriyi kendisi gosterir' }],
  '--ac': [{ yer: 'p_rapor_ac' }],
  '--deneme': [{ yer: 'geri-al' }, { liste: 'deneme_siniri' }],
  '--defter-dahil': [{ yer: 'defter-dahil' }],
  '--cmd-den': [{ yok: 'ic kullanim: mihenk-kaldir.cmd kendini en son siler' }],
  '--is': [{ yok: 'ic kullanim: arka plan dogrulama sureci (mihenk hukum)' }],
  '--denetle': [{ yok: 'kuyruk komutunun dogrulama kipi; pencere is listesini kendisi gosterir' }],
  '--agac': [{ yok: 'ic kullanim: arka plan dogrulama sureci, kosu basindaki kod ozeti (Asama 75)' }],
  '--liste': [{ yok: 'pencere projenin kendi listesini (mihenk-isler.json) duzenler' }],
  '--saklama': [{ ayar: 'saklama' }, { liste: 'saklama' }],
  '--ajan': [{ yer: 'ajan-sec' }, { is: 'ajan' }],
  '--uyanik-tut': [{ ayar: 'uyanik_tut' }, { liste: 'uyanik_tut' }],
  '--baglam-esigi': [{ liste: 'baglam_esigi' }],
  '--port': [{ yok: 'pencerenin kendisi: dolu portta kendiliginden baska port secer' }],
  '--sina': [{ yok: 'ic kullanim: yeni surumun acilis denemesi (Asama 98)' }],
  '--acma': [{ yok: 'pencerenin kendisi' }],
  '--devam': [{ ayar: 'otomatik_devam' }],
  '--help': [{ yok: 'komut satiri yardimi' }],
  '--zipsiz': [{ yok: 'paketle: gelistirici araci' }],
  '--opencode': [{ yok: 'paketle: gelistirici araci (OpenCode ile paket)' }],
};
/** Isin formundaki alanlar (data-alan); kimlik ic kullanimdir: listedeki isin kalici adi, pencere korur ama gostermez. */
export const IS_ALANLARI = ['tur', 'soru', 'beklenti', 'yanlissa', 'dogrulama_komutu', 'zorluk', 'ajan', 'zaman_asimi_sn', 'aile', 'bolme_plani', 'kusur', 'insan', 'bilgi_komutu', 'bekler', 'fikir'] as const;

function dilKur(kok: string): void {
  if (!kok) { dilAyarla('tr'); return; } // baslangic ekrani: proje yok, varsayilan dil
  const d = ayarlariOku(kok).dil;
  dilAyarla(d === 'en' || d === 'tr' ? d : sistemDili());
}

/** Penceredeki metinler (p_ ile baslayan katalog anahtarlari), gecerli dilde. */
function pencereMetinleri(): Record<string, string> {
  const d = hangiDil();
  return Object.fromEntries(Object.entries(METINLER).filter(([k]) => k.startsWith('p_')).map(([k, v]) => [k, v[d]]));
}

function isler(kok: string) {
  if (!existsSync(join(kok, '.mihenk', 'defter.db'))) return [];
  const defter = new Defter(kok);
  const geriAlinan = geriAlinanIsler(kok);
  try {
    const onaylanan = defter.onaylananlar();
    const sonradan = defter.sonradanHukumler();
    return (defter.rapor({ sinir: 100 }).isler ?? []).map((x) => {
      const is = defter.rapor({ is_id: x.id }).is!;
      return {
        id: is.id, tur: is.tur, soru: is.soru, durum: is.durum, ajan: is.ajan, sure_sn: is.sure_sn, deneme: is.deneme_sayisi,
        gerekce: is.gerekce, supheler: is.supheler, kusku_yaniti: defter.kuskuYaniti(is.id)?.icerik ?? null, maliyet_usd: is.kullanim_toplami.maliyet_usd,
        geri_alindi: geriAlinan.has(is.id),
        // Otomatik karar kullanicinin dikkatine sunulur: supheli notlu "gecti" ya da "belirsiz"; kabul edilince isaret kalkar.
        onaylandi: onaylanan.get(is.id) ?? null,
        sonradan: sonradan.get(is.id)?.hukum ?? null,
        onay_bekliyor: !onaylanan.has(is.id) && is.durum !== 'acik' && (is.supheler.length > 0 || is.durum === 'belirsiz'),
        geri_alinabilir: !geriAlinan.has(is.id) && is.durum !== 'acik' && existsSync(join(kok, '.mihenk', 'geri', `is-${is.id}-son.json`)),
      };
    });
  } finally {
    defter.kapat();
  }
}

function kisitlar(kok: string) {
  if (!existsSync(join(kok, '.mihenk', 'defter.db'))) return [];
  const d = new Defter(kok);
  try {
    return d.kisitKararlari();
  } finally {
    d.kapat();
  }
}

function durum(kok: string) {
  const a = ayarlariOku(kok);
  let ozet = null;
  if (existsSync(join(kok, '.mihenk', 'defter.db'))) {
    const d = new Defter(kok);
    try {
      ozet = d.rapor({}).ozet;
    } finally {
      d.kapat();
    }
  }
  return {
    secim: false, dil: hangiDil(), metinler: pencereMetinleri(),
    proje: { kok, ad: basename(kok), kurulu: existsSync(join(kok, '.mihenk', 'kurulum.json')), liste_var: existsSync(join(kok, 'mihenk-isler.json')) },
    ozet, baglam: baglamYuku(kok), kisitlar: kisitlar(kok),
    ayarlar: AYARLAR.map((t) => ({
      ad: t.ad, baslik: sec(t.baslik), deger: a[t.ad], varsayilan: t.varsayilan, secenekler: t.secenekler ?? null, sayi: t.sayi ?? null, etki: t.etki,
      secenek_adlari: t.secenek_adlari ? Object.fromEntries(Object.entries(t.secenek_adlari).map(([k, v]) => [k, sec(v)])) : null,
      aciklama: sec(t.aciklama), amac: sec(t.amac), sonuc: sec(t.sonuc), varsayilan_aciklama: sec(t.varsayilan_aciklama),
    })),
  };
}


/** Pencerenin "Gelismis" bolumundeki sayisal alanlar: mihenk.json'da, defter ayarlari (Asama 30). */
export const GELISMIS_SAYILAR = [
  { ad: 'zaman_asimi_sn', en_az: 1, en_cok: 86_400 },
  { ad: 'en_fazla_zaman_asimi_sn', en_az: 1, en_cok: 86_400 },
  { ad: 'ozet_siniri', en_az: 200, en_cok: 200_000 },
] as const;
/** "Gelismis" bolumunun butun alanlari; esleme testi defterin her ayarinin burada oldugunu denetler. */
export const GELISMIS_ALANLARI = ['izinli_programlar', 'kota', 'fiyatlar', ...GELISMIS_SAYILAR.map((s) => s.ad)] as const;

function gelismisOku(kok: string) {
  const a = defterAyarlari(kok);
  return {
    izinli_programlar: a.izinli_programlar, varsayilan_izinli: [...VARSAYILAN_IZINLI],
    kota: a.kota, fiyatlar: a.fiyatlar,
    sayilar: GELISMIS_SAYILAR.map((s) => ({ ...s, deger: a[s.ad], varsayilan: VARSAYILAN_AYARLAR[s.ad] })),
    araclar: Object.keys(AJANLAR),
  };
}

const pozitifMi = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0;
const negatifDegilMi = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Gelismis alanin degerini dogrular; varsayilana esitse null doner (dosyadan cikar). */
function gelismisDenetle(alan: string, d: unknown): { deger: unknown } | { hata: string } {
  if (alan === 'izinli_programlar') {
    if (!Array.isArray(d)) return { hata: 'liste' };
    const l = [...new Set(d.map((x) => String(x).trim().toLowerCase()).filter(Boolean))];
    const kotu = l.find((x) => !PROGRAM_ADI.test(x));
    if (kotu !== undefined) return { hata: kotu };
    if (l.length === 0) return { hata: 'bos' };
    const v = [...VARSAYILAN_IZINLI].map((x) => x.toLowerCase());
    return { deger: l.length === v.length && l.every((x) => v.includes(x)) ? null : l };
  }
  if (alan === 'kota' || alan === 'fiyatlar') {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return { hata: alan };
    const sonuc: Record<string, Record<string, number>> = {};
    for (const [ad, k] of Object.entries(d as Record<string, Record<string, unknown>>)) {
      const isim = ad.trim();
      if (!isim || !k || typeof k !== 'object') return { hata: ad || '?' };
      if (alan === 'kota') {
        if (!pozitifMi(k.pencere_saat)) return { hata: `${isim}: pencere_saat` };
        for (const x of ['kapasite', 'pencere_usd']) if (k[x] !== undefined && k[x] !== null && !pozitifMi(k[x])) return { hata: `${isim}: ${x}` };
        sonuc[isim] = { pencere_saat: k.pencere_saat as number, ...(pozitifMi(k.kapasite) ? { kapasite: k.kapasite } : {}), ...(pozitifMi(k.pencere_usd) ? { pencere_usd: k.pencere_usd } : {}) };
      } else {
        if (!negatifDegilMi(k.girdi) || !negatifDegilMi(k.cikti)) return { hata: `${isim}: girdi / cikti` };
        for (const x of ['onbellek_okuma', 'onbellek_yazma']) if (k[x] !== undefined && k[x] !== null && !negatifDegilMi(k[x])) return { hata: `${isim}: ${x}` };
        sonuc[isim] = { girdi: k.girdi as number, cikti: k.cikti as number, ...(negatifDegilMi(k.onbellek_okuma) ? { onbellek_okuma: k.onbellek_okuma } : {}), ...(negatifDegilMi(k.onbellek_yazma) ? { onbellek_yazma: k.onbellek_yazma } : {}) };
      }
    }
    return { deger: Object.keys(sonuc).length ? sonuc : null };
  }
  const s = GELISMIS_SAYILAR.find((x) => x.ad === alan);
  if (!s) return { hata: alan };
  if (d === null || d === '') return { deger: null };
  if (typeof d !== 'number' || !Number.isInteger(d) || d < s.en_az || d > s.en_cok) return { hata: `${s.en_az}-${s.en_cok}` };
  return { deger: d === VARSAYILAN_AYARLAR[s.ad] ? null : d };
}

export interface PencereSunucusu {
  url: string;
  anahtar: string;
  port: number;
  kapat(): Promise<void>;
}

export interface PencereSecenekleri {
  /** Bilgisayar acildi: yarida kalan liste kendiliginden surer (Asama 96). */
  devam?: boolean;
  port?: number;
  dosyaAcici?: (yol: string) => void;
  /** Klasor secici (varsayilan: Windows'un kendi secicisi); testler sahtesini verir. */
  klasorSecici?: (aciklama: string) => Promise<string | null>;
  /** Masaustu kisayolu yapan islev; testler sahtesini verir. */
  kisayolYapici?: () => Promise<string | null>;
  /** Yeni projelerin acildigi klasor (varsayilan Belgeler\mihenk-projeleri). */
  projelerKoku?: string;
  /** Sayfa kapaninca kendiliginden kapanma (Asama 31): nabiz bu kadar gelmezse ve liste calismiyorsa. */
  otomatikKapan?: { sureMs: number; denetimMs?: number };
  /** Kendiliginden kapandiktan sonra cagrilir (komut satiri sureci bitirir). */
  kapaninca?: (yenidenAc: boolean) => void;
  /** Yeni surumu arka planda denetle ve indir (Asama 98); yalniz gercek pencerede acik. */
  guncelleme?: boolean;
  /** OpenCode kurulumu (Asama 48): GitHub API koku, kurulum klasoru, surum denetimi; testler sahtesini verir. */
  opencodeApi?: string;
  opencodeHedef?: string;
  opencodeSurumDenetle?: boolean;
  /** Fikri islere bolen ajan tanimlari (varsayilan: bilinen araclar); testler sahtesini verir. */
  ajanlar?: Readonly<Record<string, AjanTanimi>>;
}

/**
 * Islerin durumu duz dille (Asama 32): listedeki her is icin sirada / yapiliyor / bitti / olmadi / baslayamadi ve nedeni.
 * Kayit listedeki isin kalici adiyla (etiket) bulunur; kaydi hic acilamamis is (hazirlik olmadi) surucunun olay kaydindan.
 */
function listeDurumu(kok: string, calisiyor: boolean) {
  let isler: ListeIsi[] = [];
  try {
    isler = listeOku(join(kok, 'mihenk-isler.json')).isler;
  } catch {
    return [];
  }
  const takilan = new Map<string, string>();
  try {
    for (const s of readFileSync(join(kok, '.mihenk', 'surucu.jsonl'), 'utf8').split('\n')) {
      if (!s.includes('"test_once"')) continue;
      const o = JSON.parse(s) as { kimlik?: string; tamam?: boolean; neden?: string | null };
      if (!o.kimlik) continue;
      if (o.tamam === false) takilan.set(o.kimlik, o.neden ?? '');
      else takilan.delete(o.kimlik);
    }
  } catch {
    // olay kaydi yok
  }
  const d = existsSync(join(kok, '.mihenk', 'defter.db')) ? new Defter(kok) : null;
  let yapiliyorVerildi = false;
  try {
    // Surucunun actigi parcalar ve son kabul isleri (Asama 94): parca, bolunen isin hemen altinda.
    const ekler = ekIsleriOku(kok).filter((e) => isler.some((x) => x.fikir === e.fikir));
    const ac = (x: ListeIsi): ListeIsi[] => [x, ...ekler.filter((e) => e.ust === isKimligi(x)).flatMap(ac)];
    const ekranListesi = isler;
    isler = [...isler, ...ekler.filter((e) => !e.ust)].flatMap(ac);
    // Surucunun liste sonunda kendi actigi ekran onarimi isi listede yazmaz; sonuncusu burada gosterilir (Asama 92).
    const ek = isler.some((x) => x.fikir) ? ekranIsi(ekranListesi, (k) => d?.etiketleBul(k)?.durum ?? null).son : null;
    const ekKayit = ek ? d!.rapor({ is_id: d!.etiketleBul(ek)!.id }).is! : null;
    if (ekKayit) isler = [...isler, { kimlik: ek!, tur: ekKayit.tur, soru: ekKayit.soru, beklenti: ekKayit.beklenti, yanlissa: ekKayit.yanlissa }];
    return isler.map((is, i) => {
      const kimlik = isKimligi(is);
      const kayit = d?.etiketleBul(kimlik) ?? null;
      let durum: string;
      let neden = '';
      if (kayit && kayit.durum !== 'acik') {
        durum = kayit.durum;
        neden = isNedeni(d!.rapor({ is_id: kayit.id }).is!);
      } else if (calisiyor && !yapiliyorVerildi && !(takilan.has(kimlik) && !kayit)) {
        durum = 'yapiliyor';
        yapiliyorVerildi = true;
      } else if (!kayit && takilan.has(kimlik)) {
        durum = 'takildi';
        neden = takilan.get(kimlik)!;
      } else durum = kayit ? 'yarim' : 'sirada';
      return { sira: i + 1, soru: is.soru, durum, neden };
    });
  } finally {
    d?.kapat();
  }
}

/** Kapanmis is kaydi sayisi: yarida kalan liste ilerliyor mu (devam.ts). */
function kapananIsSayisi(kok: string): number {
  if (!existsSync(join(kok, '.mihenk', 'defter.db'))) return 0;
  const d = new Defter(kok);
  try { const { toplam, acik } = d.rapor({}).ozet; return toplam - acik; } finally { d.kapat(); }
}

/**
 * Sunucuyu baslatir (port 0: bos bir port). Yalniz 127.0.0.1'e baglanir. hedef null ise baslangic ekrani acilir (Asama 31): proje
 * secilene dek yalniz baslangic uclari calisir. Liste calismiyorken proje degistirilebilir.
 */
export function pencereAc(hedef: string | null, o: PencereSecenekleri = {}): Promise<PencereSunucusu> {
  let kok = hedef ? resolve(hedef) : '';
  const anahtar = randomBytes(24).toString('hex');
  let acilisAnahtari = randomBytes(24).toString('hex');
  const acilisSonu = Date.now() + ACILIS_ANAHTARI_MS;
  let surucu: { cocuk: ChildProcess; satirlar: string[]; bitti: boolean; cikis: number | null } | null = null;
  let port = 0;
  let sonNabiz = 0;
  let fikirIsi: { calisiyor: boolean; ajan: string; sonuc: Awaited<ReturnType<typeof fikriBol>> | KapsamSonucu | null; fikir: string } | null = null;
  let zamanlayici: NodeJS.Timeout | undefined;
  let yenileme: ReturnType<typeof projeyiYenile> = null;
  let guncellemeZamanlayici: NodeJS.Timeout | undefined;
  const listeCalisiyor = (): boolean => surucu !== null && !surucu.bitti;
  const listeyiBaslat = (): void => {
    // Kullanici "Listeyi baslat"a basti: ek onay sorulmaz (kullanici dongude en az). Saklama kipi projenin ayarindan gelir.
    const argumanlar = ['--disable-warning=ExperimentalWarning', CLI, 'sur', '--hedef', kok];
    const cocuk = spawn(process.execPath, argumanlar, { cwd: kok, windowsHide: true });
    const s = { cocuk, satirlar: [] as string[], bitti: false, cikis: null as number | null };
    const ekle = (p: Buffer): void => { s.satirlar.push(...p.toString('utf8').split(/\r?\n/).filter(Boolean)); if (s.satirlar.length > 2000) s.satirlar.splice(0, s.satirlar.length - 2000); };
    cocuk.stdout?.on('data', ekle);
    cocuk.stderr?.on('data', ekle);
    cocuk.on('exit', (k) => { s.bitti = true; s.cikis = k; });
    cocuk.on('error', (e) => { s.bitti = true; ekle(Buffer.from(e.message)); });
    surucu = s;
  };
  /** Fikri planlar: once kapsam, onaydan sonra isler. Kesilirse ayni istekle yeniden cagrilir, biten oturumlar bellekten gelir (Asama 96). */
  const fikriBaslat = (g: Record<string, unknown>): string | null => {
    const proje = kok;
    const ajanlar = o.ajanlar ?? AJANLAR;
    const kurulu = Object.keys(ajanlar).filter((a) => ajanlar[a]!.komutBul() != null);
    let listeAjani = '';
    try { listeAjani = listeOku(join(proje, 'mihenk-isler.json')).ajan ?? ''; } catch { /* liste yok */ }
    const ad = [String(g.ajan ?? ''), listeAjani].find((a) => a && kurulu.includes(a)) ?? TERCIH_SIRASI.find((a) => kurulu.includes(a)) ?? kurulu[0];
    if (!ad) return null;
    const is = { calisiyor: true, ajan: ad, fikir: String(g.fikir ?? ''), sonuc: null as Awaited<ReturnType<typeof fikriBol>> | KapsamSonucu | null };
    fikirIsi = is;
    const istek = { ...g, ajan: ad };
    mkdirSync(join(proje, '.mihenk', 'ciktilar'), { recursive: true });
    fikirDurumuYaz(proje, istek, null);
    devamYaz(proje, 'plan');
    const bellek = planBellegi(proje, async (ta: AjanTanimi, istem: string, cwd: string) => {
      if (kapandi) throw new Error('pencere kapandi');
      return ajaniKostur(ta, `${istem}\n${KURULUM_YASAGI}`, { cwd, iptal: kapanis.signal, zamanAsimiMs: PLANLAMA_ZAMAN_ASIMI_MS, baglamEsigi: 10_000_000, ciktiDosyasi: join(proje, '.mihenk', 'ciktilar', 'planlama.txt') });
    });
    // Once kapsam (Asama 93): kullanici basliklari gorur, ekler, cikarir; sonra ayni yol secilen kapsamla islere boler.
    const ortak = { tanim: ajanlar[ad]!, kosucu: bellek.kosucu };
    const calisan: Promise<NonNullable<typeof is.sonuc>> = g.kip === 'kapsam'
      ? kapsamCikar({ ...ortak, fikir: is.fikir, dosyalar: planlamaDosyalari(proje) })
      : fikriBol({ ...ortak, kok: proje, fikir: istegeEkle(is.fikir, String(g.ek ?? '')), kapsam: basliklariTemizle(g.kapsam) });
    void calisan.then((s) => { is.sonuc = s; }, (e: unknown) => { is.sonuc = { tamam: false, neden: e instanceof Error ? e.message : String(e) }; }).finally(() => {
      is.calisiyor = false;
      // Pencere bu arada kapatildiysa sonuc yazilmaz: sonraki acilista kaldigi yerden surer.
      if (kapandi) return;
      try { fikirDurumuYaz(proje, istek, is.sonuc); if (is.sonuc?.tamam) planBellegiSil(proje); else bellek.sonuncuyuUnut(); } catch { /* proje silinmis olabilir */ }
      if (!listeCalisiyor()) devamSil(proje);
    });
    return ad;
  };
  let kapandi = false;
  const kapanis = new AbortController();
  /** Proje acildi: onceki pencereden kalan plan gosterilir, yarim kaldiysa surer. */
  const planiSurdur = (): void => {
    fikirIsi = null;
    const f = fikirDurumuOku<NonNullable<NonNullable<typeof fikirIsi>['sonuc']>>(kok);
    if (!f) return;
    if (f.sonuc) fikirIsi = { calisiyor: false, ajan: String(f.istek.ajan ?? ''), fikir: String(f.istek.fikir ?? ''), sonuc: f.sonuc };
    else fikriBaslat(f.istek);
  };
  let ocKur: OpencodeKurDurumu = { durum: 'bekliyor', inen: 0, toplam: 0 };
  const aracVar = (): boolean => Object.values(o.ajanlar ?? AJANLAR).some((a) => a.komutBul() !== null);
  const baslangicDurumu = () => ({
    secim: true, dil: hangiDil(), metinler: pencereMetinleri(), son_projeler: sonProjeler(), projeler_koku: o.projelerKoku ?? projelerKoku(),
    kisayol: process.platform === 'win32',
  });

  const json = (res: ServerResponse, kod: number, veri: unknown): void => {
    res.writeHead(kod, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(veri));
  };
  const limit = ISTEK_GOVDE_SINIRI;
  const buyukGovde = new Error('govde cok buyuk');
  const govde = async (req: IncomingMessage): Promise<Record<string, unknown>> => {
    if (Number(req.headers['content-length']) > limit) throw buyukGovde;
    const parcalar: Buffer[] = [];
    let bayt = 0;
    for await (const p of req.iterator({ destroyOnReturn: false }) as AsyncIterable<Buffer>) {
      bayt += p.length;
      if (bayt > limit) throw buyukGovde;
      parcalar.push(p);
    }
    if (bayt === 0) return {};
    const d: unknown = JSON.parse(Buffer.concat(parcalar, bayt).toString('utf8'));
    if (d === null || typeof d !== 'object' || Array.isArray(d)) throw new Error('JSON nesnesi gerekli');
    return d as Record<string, unknown>;
  };

  const sunucu: Server = createServer({ requestTimeout: ISTEK_ZAMAN_ASIMI_MS, headersTimeout: BASLIK_ZAMAN_ASIMI_MS }, async (req, res) => {
    try {
      res.setHeader('referrer-policy', 'no-referrer');
      res.setHeader('x-content-type-options', 'nosniff');
      res.setHeader('x-frame-options', 'DENY');
      const host = req.headers.host ?? '';
      if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return json(res, 403, { hata: 'host' });
      const u = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
      const origin = req.headers.origin;
      if (origin !== undefined && origin !== `http://${host}`) return json(res, 403, { hata: 'origin' });
      const cerezAdi = `mihenk_${port}`;
      if (req.method === 'GET' && u.pathname === '/' && acilisAnahtari && Date.now() < acilisSonu && u.searchParams.get('anahtar') === acilisAnahtari) {
        acilisAnahtari = '';
        sonNabiz = Date.now();
        res.writeHead(303, { location: '/', 'cache-control': 'no-store', 'set-cookie': `${cerezAdi}=${anahtar}; Path=/; HttpOnly; SameSite=Strict` });
        return res.end();
      }
      const oturum = req.headers.cookie?.split(';').some((cerez) => cerez.trim() === `${cerezAdi}=${anahtar}`);
      const anahtarGecerli = req.headers['x-mihenk-anahtar'] === anahtar || oturum === true;
      if (!anahtarGecerli) return json(res, 403, { hata: 'anahtar' });
      dilKur(kok);
      if (u.pathname === '/' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'" });
        return res.end(PENCERE_SAYFASI);
      }
      if (u.pathname === '/rapor' && req.method === 'GET') {
        if (!kok) return json(res, 409, { hata: 'proje' });
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        return res.end(existsSync(join(kok, '.mihenk', 'defter.db')) ? raporHtml(kok).html : `<p>${METINLER.p_defter_bos[hangiDil()]}</p>`);
      }
      const yol = `${req.method} ${u.pathname}`;
      sonNabiz = Date.now(); // sayfadan gelen her istek nabizdir
      // --- Baslangic ekrani (Asama 31): proje secmek, yeni proje, klasor secici, kisayol. Proje acikken de calisir.
      if (yol === 'POST /api/nabiz') return json(res, 200, { tamam: true });
      // Surum (Asama 98): durum, ac / kapa, simdi gec, onceki surume don. Proje secilmeden de calisir.
      if (yol === 'GET /api/surum') return json(res, 200, { ...surumDurumu(), yenileme });
      if (yol === 'POST /api/surum') {
        const g = await govde(req);
        if (g.eylem === 'ac' || g.eylem === 'kapa') {
          guncellemeAcKapa(g.eylem === 'ac');
          if (g.eylem === 'ac' && o.guncelleme) void guncellemeBak();
          return json(res, 200, { ...surumDurumu(), yenileme });
        }
        if (listeCalisiyor() || fikirIsi?.calisiyor || guncellemeSuruyor()) return json(res, 409, { hata: METINLER.p_sr_mesgul[hangiDil()] });
        if (g.eylem === 'geri' ? !geriDonusuHazirla() : g.eylem !== 'gec' || surumDurumu().hazir === null) return json(res, 400, { hata: METINLER.p_sr_yok[hangiDil()] });
        res.once('finish', () => kendiKapan(true));
        return json(res, 200, { kapaniyor: true });
      }
      if (yol === 'GET /api/durum' && !kok) return json(res, 200, { ...baslangicDurumu(), arac_var: aracVar(), opencode_site: OPENCODE_SITESI });
      // OpenCode'u tek tikla kurma (Asama 48): arka planda indirir; sayfa durumu sorar. Proje secilmeden de calisir.
      if (yol === 'GET /api/opencode-kur') return json(res, 200, ocKur);
      if (yol === 'POST /api/opencode-kur') {
        if (ocKur.durum === 'indiriliyor' || ocKur.durum === 'aciliyor') return json(res, 200, ocKur);
        ocKur = { durum: 'indiriliyor', inen: 0, toplam: 0 };
        void opencodeKur({ api: o.opencodeApi, hedef: o.opencodeHedef, surumDenetle: o.opencodeSurumDenetle, ilerleme: (d) => { ocKur = d; } })
          .catch((e: unknown) => { ocKur = { ...ocKur, durum: 'hata', hata: e instanceof Error ? e.message : String(e) }; });
        return json(res, 200, ocKur);
      }
      if (yol === 'POST /api/proje') {
        const g = await govde(req);
        if (listeCalisiyor()) return json(res, 409, { hata: METINLER.p_bs_liste_calisiyor[hangiDil()] });
        if (g.kok === null) { kok = ''; return json(res, 200, { secim: true }); }
        const u2 = projeUygunMu(String(g.kok ?? ''));
        if (!u2.tamam) return json(res, 400, { hata: METINLER[`p_bs_${u2.neden}`][hangiDil()] });
        const kurulu = existsSync(join(u2.kok, '.mihenk', 'kurulum.json'));
        if (!kurulu && g.kur !== true) return json(res, 200, { kurulu: false, kok: u2.kok });
        if (!kurulu) kur(u2.kok, { esitle: true });
        kok = u2.kok;
        surucu = null;
        yenileme = kurulu ? projeyiYenile(kok) : null;
        planiSurdur();
        sonProjeEkle(kok);
        return json(res, 200, { kurulu: true, kok });
      }
      if (yol === 'POST /api/yeni-proje') {
        const g = await govde(req);
        const y = yeniProjeKlasoru(String(g.ad ?? ''), o.projelerKoku);
        if (!y.tamam) return json(res, 400, { hata: METINLER.p_bs_ad_gecersiz[hangiDil()] });
        return json(res, 200, { kok: y.kok });
      }
      if (yol === 'POST /api/klasor-sec') {
        const secilen = await (o.klasorSecici ?? klasorSec)(METINLER.p_bs_secici_aciklama[hangiDil()]);
        return json(res, 200, { kok: secilen });
      }
      if (yol === 'POST /api/son-proje-cikar') {
        const g = await govde(req);
        sonProjeCikar(String(g.kok ?? ''));
        return json(res, 200, { son_projeler: sonProjeler() });
      }
      if (yol === 'POST /api/kisayol') {
        const y = await (o.kisayolYapici ?? kisayolKoy)();
        if (!y) return json(res, 400, { hata: METINLER.p_bs_kisayol_olmadi[hangiDil()] });
        return json(res, 200, { yol: y });
      }
      if (!kok) return json(res, 409, { hata: METINLER.p_bs_proje_sec[hangiDil()] });
      if (yol === 'GET /api/durum') return json(res, 200, { ...durum(kok), arac_var: aracVar(), opencode_site: OPENCODE_SITESI });
      if (yol === 'GET /api/isler') return json(res, 200, isler(kok));
      if (yol === 'GET /api/doktor') return json(res, 200, doktor(kok));
      if (yol === 'POST /api/maliyet-topla') return json(res, 200, existsSync(join(kok, '.mihenk', 'defter.db')) ? { ...elOturumlariniTopla(kok), mesaj: METINLER.mt_fiyat[hangiDil()] } : { eklenen: 0, bos: 0, zaten: 0, mesaj: METINLER.p_defter_bos[hangiDil()] });
      if (yol === 'POST /api/hata-paketi') {
        const p = hataPaketi(kok);
        (o.dosyaAcici ?? isletimSistemiyleAc)(p);
        return json(res, 200, { yol: p.slice(kok.length + 1).replace(/\\/g, '/') });
      }
      if (yol === 'POST /api/ayar') {
        const g = await govde(req);
        const t = ayarTanimi(String(g.ad));
        // Deger komut satiriyla ayni yoldan dogrulanir: ac / kapa, secim ya da sayi.
        const deger: AyarDegeri = degerCoz(t, typeof g.deger === 'boolean' ? (g.deger ? 'ac' : 'kapa') : String(g.deger));
        return json(res, 200, { mesaj: ayarDegistir(kok, t.ad, deger) });
      }
      if (yol === 'GET /api/gelismis') return json(res, 200, gelismisOku(kok));
      if (yol === 'POST /api/gelismis') {
        // mihenk.json'un ayar disi alanlari (Asama 30): dosya elle duzenlenmez. Gecersiz deger dosyaya yazilmaz.
        const g = await govde(req);
        const alan = String(g.alan);
        const sonuc = gelismisDenetle(alan, g.deger);
        if ('hata' in sonuc) return json(res, 400, { hata: METINLER.p_gl_hatali[hangiDil()].replace('{neden}', sonuc.hata) });
        ekAlanYaz(kok, { [alan]: sonuc.deger });
        return json(res, 200, gelismisOku(kok));
      }
      if (yol === 'POST /api/kur') {
        const s = kur(kok, { esitle: true });
        return json(res, 200, { yazilan: s.yazilan.length, degismeyen: s.degismeyen.length, geri_alinan: s.geri_alinan?.length ?? 0, uyarilar: s.uyarilar });
      }
      if (yol === 'POST /api/kaldir') {
        const hedefKok = kok;
        const g = await govde(req);
        if (kok !== hedefKok) return json(res, 409, { hata: METINLER.p_proje_degisti[hangiDil()] });
        if (g.deneme === true) return json(res, 200, kaldir(kok, { deneme: true, defterDahil: g.defter_dahil === true }));
        if (g.onay !== true) return json(res, 400, { hata: METINLER.p_onay_gerekli[hangiDil()] });
        if (listeCalisiyor() || fikirIsi?.calisiyor) return json(res, 409, { hata: METINLER.p_zaten_calisiyor[hangiDil()] });
        return json(res, 200, kaldir(kok, { defterDahil: g.defter_dahil === true }));
      }
      if (yol === 'POST /api/onayla') {
        const g = await govde(req);
        const d = new Defter(kok);
        try {
          return json(res, 200, d.kararOnayla(Number(g.id)));
        } finally {
          d.kapat();
        }
      }
      if (yol === 'POST /api/geri-al') {
        // Once onizleme (deneme), sonra acik onay: onaysiz istek dosyaya dokunmaz (Asama 18).
        const hedefKok = kok;
        const g = await govde(req);
        if (kok !== hedefKok) return json(res, 409, { hata: METINLER.p_proje_degisti[hangiDil()] });
        if (g.deneme === true) return json(res, 200, geriAl(kok, Number(g.id), { deneme: true }));
        if (g.onay !== true) return json(res, 400, { hata: METINLER.p_onay_gerekli_geri[hangiDil()] });
        if (listeCalisiyor() || fikirIsi?.calisiyor) return json(res, 409, { hata: METINLER.p_zaten_calisiyor[hangiDil()] });
        return json(res, 200, geriAl(kok, Number(g.id)));
      }
      if (yol === 'GET /api/oneri') {
        if (!existsSync(join(kok, '.mihenk', 'defter.db'))) return json(res, 200, { metin: METINLER.p_defter_bos[hangiDil()], turler: [] });
        const d = new Defter(kok);
        try {
          const turler = projeOnerisi(d, projeOneriAyarlari(kok, { kurulu: Object.keys(AJANLAR).filter((a) => AJANLAR[a]!.komutBul() !== null) }));
          const eskiSayi = d.eskiYapiIsleri().size;
          const isabet = [isabetSatiri(d.sonradanGirdileri(), d.sonradanHukumler(), (liste) => METINLER.o_isabet[hangiDil()].replace('{liste}', liste)),
            eskiSayi ? METINLER.o_eski_yapi[hangiDil()].replace('{sayi}', String(eskiSayi)) : ''].filter(Boolean).join('\n');
          return json(res, 200, { metin: oneriMetni(turler, projeOneriAyarlari(kok)) + (isabet ? '\n\n' + isabet : ''), turler, kullanim: d.rapor({}).kullanim });
        } finally {
          d.kapat();
        }
      }
      if (yol === 'POST /api/kurulum-izni') {
        // Kurulum izni (Asama 103; kullanici karari 2026-12-21): ajanin istedigi program "kurulum_izinleri"ne eklenir.
        const g = await govde(req);
        try {
          return json(res, 200, { izinler: kurulumaIzinVer(kok, String(g.program ?? '')) });
        } catch (e) {
          return json(res, 400, { hata: e instanceof Error ? e.message : String(e) });
        }
      }
      if (yol === 'GET /api/liste') {
        // Liste alan alan doner (pencere JSON gostermez). Dosya yoksa ornekten, o da yoksa bos.
        const dosya = join(kok, 'mihenk-isler.json');
        const ornek = join(kok, 'mihenk-isler.ornek.json');
        let ham: Record<string, unknown> = {};
        let bozuk = false;
        try {
          ham = existsSync(dosya) ? JSON.parse(readFileSync(dosya, 'utf8')) : existsSync(ornek) ? JSON.parse(readFileSync(ornek, 'utf8')) : {};
        } catch {
          bozuk = true;
        }
        const alan = (x: Record<string, unknown>, a: string): string => (typeof x[a] === 'string' ? (x[a] as string) : '');
        const liste = Array.isArray(ham.isler) ? (ham.isler as Record<string, unknown>[]) : [];
        const araclar = Object.entries(AJANLAR).filter(([, t]) => t.komutBul() !== null).map(([a]) => a);
        const listeIsleri = liste.map((x) => ({ ...(alan(x, 'kimlik') ? { kimlik: alan(x, 'kimlik') } : {}), soru: alan(x, 'soru'), beklenti: alan(x, 'beklenti'), yanlissa: alan(x, 'yanlissa'), dogrulama_komutu: alan(x, 'dogrulama_komutu'), ...(alan(x, 'ajan') ? { ajan: alan(x, 'ajan') } : {}), ...(x.zorluk !== undefined ? { zorluk: String(x.zorluk) } : {}) }));
        return json(res, 200, {
          var: existsSync(dosya), bozuk, ajan: typeof ham.ajan === 'string' ? ham.ajan : '', araclar,
          uyarilar: existsSync(dosya) ? listeDenetimi(kok, listeIsleri, { ...(typeof ham.ajan === 'string' ? { ajan: ham.ajan } : {}) }) : [],
          // Liste ayarlari (Asama 30): bos olanlar null; pencere bunlari "Liste ayarlari" bolumunde gosterir.
          liste_alanlari: LISTE_ALANLARI, liste_ayarlari: Object.fromEntries(LISTE_ALANLARI.map((a) => [a.ad, ham[a.ad] ?? null])),
          saklama_adlari: Object.fromEntries(Object.entries(ayarTanimi('saklama').secenek_adlari ?? {}).map(([k, v]) => [k, sec(v)])),
          // Ise ozel ek alanlar (ajan, kimlik, zaman asimi, zorluk) da doner: form kaydedince kaybolmasinlar.
          isler: liste.map((x) => ({ tur: alan(x, 'tur'), soru: alan(x, 'soru'), beklenti: alan(x, 'beklenti'), yanlissa: alan(x, 'yanlissa'), dogrulama_komutu: alan(x, 'dogrulama_komutu'), ...isEkleri(x) })),
        });
      }
      if (yol === 'POST /api/liste') {
        // Formdan gelen isler ve arac; dosyadaki oteki alanlar (saklama, tavanlar...) korunur. Gecersizse dosyaya dokunulmaz.
        const g = await govde(req);
        const dosya = join(kok, 'mihenk-isler.json');
        let ham: Record<string, unknown> = {};
        try {
          if (existsSync(dosya)) ham = JSON.parse(readFileSync(dosya, 'utf8')) as Record<string, unknown>;
        } catch {
          ham = {};
        }
        delete ham.aciklama;
        const temiz = (s: unknown): string => String(s ?? '').trim();
        ham.isler = (Array.isArray(g.isler) ? g.isler as Record<string, unknown>[] : []).map((x) => ({
          tur: temiz(x.tur) || 'hata_duzeltme', soru: temiz(x.soru), beklenti: temiz(x.beklenti), yanlissa: temiz(x.yanlissa),
          ...(temiz(x.dogrulama_komutu) ? { dogrulama_komutu: temiz(x.dogrulama_komutu) } : {}),
          ...isEkleri(x),
        }));
        // Komut zorunlu degil (Asama 32): bos birakilirsa ajan once kabul testini yazar.
        const ALANLAR = [['soru', 'p_alan_soru'], ['beklenti', 'p_alan_beklenti'], ['yanlissa', 'p_alan_yanlissa']] as const;
        for (const [n, x] of (ham.isler as Record<string, string>[]).entries()) {
          for (const [a, k] of ALANLAR) {
            if (!x[a]) return json(res, 400, { hata: METINLER.p_alan_bos[hangiDil()].replace('{n}', String(n + 1)).replace('{alan}', METINLER[k][hangiDil()]) });
          }
        }
        if (typeof g.ajan === 'string' && g.ajan !== '') ham.ajan = g.ajan;
        else delete ham.ajan;
        if (g.liste_ayarlari && typeof g.liste_ayarlari === 'object') {
          const la = g.liste_ayarlari as Record<string, unknown>;
          for (const a of LISTE_ALANLARI) {
            if (!(a.ad in la)) continue;
            const v = typeof la[a.ad] === 'string' ? (la[a.ad] as string).trim() : la[a.ad];
            if (v === null || v === '') { delete ham[a.ad]; continue; }
            if (listeAlaniDenetle(a, v) !== null) {
              return json(res, 400, { hata: METINLER.p_la_hatali[hangiDil()].replace('{alan}', METINLER[`p_la_${a.ad}`]?.[hangiDil()] ?? a.ad) });
            }
            ham[a.ad] = v;
          }
        }
        const gecici = `${dosya}.${process.pid}.tmp`;
        writeFileSync(gecici, JSON.stringify(ham, null, 2) + '\n');
        try {
          listeOku(gecici); // gecersizse hata; asil dosyaya dokunulmaz
        } catch (e) {
          try { writeFileSync(gecici, ''); } catch { /* yok */ }
          return json(res, 400, { hata: e instanceof Error ? e.message : String(e) });
        }
        renameSync(gecici, dosya);
        if (fikirIsi && !fikirIsi.calisiyor && fikirIsi.sonuc && 'isler' in fikirIsi.sonuc) { fikirIsi = null; fikirDurumuSil(kok); } // isler artik listede
        return json(res, 200, { tamam: true, uyarilar: listeDenetimi(kok, ham.isler as Record<string, string>[], { ...(typeof ham.ajan === 'string' ? { ajan: ham.ajan as string } : {}) }) });
      }
      if (yol === 'POST /api/sur') {
        const hedefKok = kok;
        if (surucu && !surucu.bitti) return json(res, 409, { hata: METINLER.p_zaten_calisiyor[hangiDil()] });
        if (!existsSync(join(kok, 'mihenk-isler.json'))) return json(res, 400, { hata: METINLER.p_liste_yok[hangiDil()] });
        await govde(req);
        if (kok !== hedefKok) return json(res, 409, { hata: METINLER.p_proje_degisti[hangiDil()] });
        if (listeCalisiyor()) return json(res, 409, { hata: METINLER.p_zaten_calisiyor[hangiDil()] });
        listeyiBaslat();
        return json(res, 200, { basladi: true });
      }
      if (yol === 'POST /api/dosya-ac') {
        const g = await govde(req);
        const goreli = ayarDosyasi(ayarTanimi(String(g.ayar)).ad);
        const tam = join(kok, goreli);
        const acilan = existsSync(tam) ? tam : kok; // dosya henuz yoksa (ayar varsayilanda) proje klasoru acilir
        (o.dosyaAcici ?? isletimSistemiyleAc)(acilan);
        return json(res, 200, { acilan: acilan === kok ? '.' : goreli });
      }
      if (yol === 'GET /api/liste-durum') return json(res, 200, listeDurumu(kok, listeCalisiyor()));
      if (yol === 'POST /api/fikir') {
        // Fikri islere bol (Asama 32): uzun surer; arka planda calisir, sayfa GET /api/fikir ile sorar.
        const g = await govde(req);
        if (fikirIsi?.calisiyor) return json(res, 409, { hata: METINLER.fk_calisiyor[hangiDil()] });
        const ad = fikriBaslat(g);
        if (!ad) return json(res, 400, { hata: METINLER.fk_arac_yok[hangiDil()] });
        return json(res, 200, { basladi: true, ajan: ad });
      }
      if (yol === 'GET /api/fikir') return json(res, 200, fikirIsi ? { calisiyor: fikirIsi.calisiyor, ajan: fikirIsi.ajan, fikir: fikirIsi.fikir, ...(fikirIsi.sonuc ?? {}) } : { calisiyor: false });
      if (yol === 'GET /api/sur') return json(res, 200, surucu ? { calisiyor: !surucu.bitti, cikis: surucu.cikis, satirlar: surucu.satirlar } : { calisiyor: false, cikis: null, satirlar: [] });
      if (yol === 'POST /api/sur/durdur') {
        if (surucu && !surucu.bitti) agaciOldur(surucu.cocuk);
        devamSil(kok); // kullanici durdurdu: bilgisayar acilinca kendiliginden surmez
        return json(res, 200, { durduruldu: true });
      }
      return json(res, 404, { hata: 'yok' });
    } catch (e) {
      if (e === buyukGovde) {
        res.setHeader('connection', 'close');
        res.once('finish', () => req.destroy());
        return json(res, 413, { hata: buyukGovde.message });
      }
      return json(res, 400, { hata: e instanceof Error ? e.message : String(e) });
    }
  });

  const kendiKapan = (yenidenAc: boolean): void => {
    clearInterval(zamanlayici);
    clearInterval(guncellemeZamanlayici);
    sunucu.close(() => o.kapaninca?.(yenidenAc));
    sunucu.closeAllConnections?.();
  };
  // Port cakismasi: istenen port doluysa sonraki 20 port, o da olmazsa isletim sisteminin verdigi bos port.
  const adaylar = o.port === undefined || o.port === 0 ? [0] : [...Array.from({ length: 21 }, (_, i) => o.port! + i), 0];
  const dene = (i: number, ok: () => void, red: (e: Error) => void): void => {
    const hata = (e: NodeJS.ErrnoException): void => {
      sunucu.off('listening', dinliyor);
      if (e.code === 'EADDRINUSE' && i + 1 < adaylar.length) dene(i + 1, ok, red);
      else red(e);
    };
    const dinliyor = (): void => { sunucu.off('error', hata); ok(); };
    sunucu.once('error', hata);
    sunucu.once('listening', dinliyor);
    sunucu.listen(adaylar[i], '127.0.0.1');
  };
  return new Promise((ok, red) => {
    dene(0, () => {
      const adres = sunucu.address();
      port = typeof adres === 'object' && adres ? adres.port : 0;
      if (o.otomatikKapan) {
        const { sureMs, denetimMs = KAPANMA_DENETIMI_MS } = o.otomatikKapan;
        zamanlayici = setInterval(() => {
          if (!kapanmaliMi({ sonNabiz, simdi: Date.now(), sureMs, listeCalisiyor: listeCalisiyor() || fikirIsi?.calisiyor === true || guncellemeSuruyor() })) return;
          kendiKapan(false);
        }, denetimMs);
        zamanlayici.unref();
      }
      if (o.guncelleme) {
        void guncellemeBak();
        guncellemeZamanlayici = setInterval(() => void guncellemeBak(), GUNCELLEME_BAK_MS);
        guncellemeZamanlayici.unref();
      }
      if (kok) {
        yenileme = projeyiYenile(kok);
        planiSurdur();
        if (o.devam) {
          const ne = devamBak(kok, kapananIsSayisi(kok));
          if (ne === 'liste' && existsSync(join(kok, 'mihenk-isler.json'))) listeyiBaslat();
        }
      }
      ok({
        url: `http://127.0.0.1:${port}/?anahtar=${acilisAnahtari}`, anahtar, port,
        kapat: () => new Promise((k) => {
          kapandi = true;
          kapanis.abort(); // plan oturumu geride calismasin; sonraki acilista kaldigi yerden surer
          clearInterval(zamanlayici);
          clearInterval(guncellemeZamanlayici);
          if (surucu && !surucu.bitti) agaciOldur(surucu.cocuk);
          sunucu.close(() => k());
          sunucu.closeAllConnections?.();
        }),
      });
    }, red);
  });
}
