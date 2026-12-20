// Komutsuz is (Asama 32): kodlama bilmeyen kullanici "isin bittigini gosteren komut" yazamaz. Bu durumda is iki adimda yurur:
// 1. HAZIRLIK: ajan isi yapmadan yalniz kabul testini yazar ve testi kosan komutu bildirir. Surucu denetler: yalniz test dosyalari
//    degismis olmali, komut izin listesinde olmali ve test simdi KALMALI (is yapilmadan gecen test isi olcmuyor demektir).
// 2. Is kaydi bu komutla acilir. Kayit acilirken test dosyalarinin ozeti alinir; ajan isi yaparken testi zayiflatirsa "gecti" hukmu
//    supheli notu tasir (test kurcalama bekcisi, Asama 10).
// Hazirlik reddedilirse ajanin o adimda degistirdigi dosyalar eski haline doner (yeni dosya kalkar, degisen dosya eski icerigine
// doner); hazirliktaki halleri .mihenk/ciktilar/hazirlik-<etiket>-geri altinda saklanir. Yoksa kalan test sonraki "butun testler"
// denetiminde gerileme sanilirdi (SONUCLAR "Surum 0.10", olumsuz not 2).
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { agacSil } from './agac.js';
import type { AjanTanimi } from './ajanlar.js';
import { projeDosyalari, TEST_DOSYASI } from './bekci.js';
import { t } from './dil.js';
import { DOGRULAMA_ZAMAN_ASIMI_SN } from './defter.js';
import { EKRAN_TEST_TARIFI, yaziArayanTestler } from './denetci.js';
import { gectiMi, komutuCalistir, komutuCoz } from './dogrulama.js';
import { kayitOku } from './kaldir.js';
import { projeYolu } from './proje-yolu.js';


/** Arac hata verdiginde gosterilen son sozunun en cok uzunlugu (karakter). */
const SON_SOZ_SINIRI = 200;

export interface HazirlikKosusu {
  son_metin: string;
  baslatma_hatasi?: string;
  /** null: oturum durduruldu. */
  cikis_kodu?: number | null;
  sure_ms: number;
  kullanim: { girdi: number; onbellek_okuma: number; onbellek_yazma: number; cikti: number; maliyet_usd: number | null; model: string | null };
}

/**
 * Oturum sorulani yanitlayabildi mi (Asama 100)? Yanitlayamadiysa nedeni, yanitladiysa null. okundu: beklenen yanit bulundu mu.
 * "Soramadim" durumu sessizce "eksik yok" sayilmasin diye planlama ve denetim bunu kullanir.
 */
export function oturumSorunu(kosu: (HazirlikKosusu & { zaman_asimi?: boolean }) | undefined, okundu: boolean): string | null {
  if (!kosu) return t('ot_okunamadi');
  if (kosu.baslatma_hatasi) return t('to_baslamadi', { hata: kosu.baslatma_hatasi });
  if (okundu) return null;
  if (kosu.zaman_asimi || kosu.cikis_kodu === null) return t('ot_durdu');
  if (kosu.cikis_kodu) return t('ot_kod', { kod: kosu.cikis_kodu, son: kosu.son_metin.replace(/\s+/g, ' ').trim().slice(0, SON_SOZ_SINIRI) || '-' });
  return t('ot_okunamadi');
}

export interface TestOnceSonucu {
  tamam: boolean;
  /** Ajanin yazdigi ve simdi kalan testi kosan komut. */
  komut?: string;
  /** Test is yapilmadan da geciyor: istenen sey onceki islerde yapilmis (yalniz gecenKabul ile). */
  zaten_geciyor?: boolean;
  /** Basarisizsa duz dille neden. */
  neden?: string;
  test_dosyalari: string[];
  kosu?: HazirlikKosusu;
  /** Reddedilen hazirlikta eski haline dondurulen dosyalar. */
  geri_alinan?: string[];
  /** Eski icerigi saklanmadigi (cok buyuk) icin dokunulmadan birakilan dosyalar. */
  geri_alinamayan?: string[];
}

/** Bu boyutun ustundeki dosyanin eski icerigi bellekte tutulmaz; hazirlik onu degistirirse geri alinamaz, not duser. */
const EN_BUYUK_YEDEK = 4 * 1024 * 1024;

export interface Iz { ozet: string; icerik?: Buffer }

/**
 * Hazirlikta sayilmayan dosyalar: mihenk'in kurdugu araç ayarlari ve araçlarin kendi klasorleri. Araçlar baslarken bunlara kendiliginden
 * dokunabilir (gercek denemede Kilo CLI opencode.json'a kendi "$schema" satirini ekledi, 2026-11-20); bu ajanin isi degildir.
 */
const ARAC_KLASORU = /^(\.mihenk|node_modules|\.git|\.claude|\.agents|\.codex|\.qwen|\.gemini|\.cline|\.kilocode|\.opencode)\//;

export function fotograf(kok: string, icerikle = false): Map<string, Iz> {
  const m = new Map<string, Iz>();
  const kurulan = new Set(Object.keys(kayitOku(kok).dosyalar ?? {}));
  for (const y of projeDosyalari(kok)) {
    if (ARAC_KLASORU.test(y) || kurulan.has(y)) continue;
    try {
      const b = readFileSync(projeYolu(kok, y, 'dosya'));
      m.set(y, { ozet: createHash('sha256').update(b).digest('hex'), ...(icerikle && b.length <= EN_BUYUK_YEDEK ? { icerik: b } : {}) });
    } catch {
      // okunamayan dosya atlanir
    }
  }
  return m;
}

/**
 * Reddedilen hazirligin degistirdigi dosyalari eski haline dondurur. Hazirliktaki hali once yedek klasorune kopyalanir (geri alma da
 * geri alinabilir). Yeni dosya kalkar, silinen ya da degisen dosya eski icerigine doner; eski icerigi tutulmayan dosyaya dokunulmaz.
 */
export function hazirligiGeriAl(kok: string, once: Map<string, Iz>, degisen: string[], yedek: string): { geri_alinan: string[]; geri_alinamayan: string[] } {
  const geri_alinan: string[] = [];
  const geri_alinamayan: string[] = [];
  for (const y of degisen) {
    const eski = once.get(y);
    if (eski && !eski.icerik) { geri_alinamayan.push(y); continue; }
    try {
      const yol = projeYolu(kok, y, 'dosya');
      try {
        const kopya = join(yedek, y);
        mkdirSync(dirname(kopya), { recursive: true });
        copyFileSync(yol, kopya);
      } catch {
        // hazirlik dosyayi silmisse kopyalanacak bir sey yok
      }
      if (eski) {
        mkdirSync(dirname(yol), { recursive: true });
        writeFileSync(yol, eski.icerik!);
      } else agacSil(yol);
      geri_alinan.push(y);
    } catch {
      geri_alinamayan.push(y);
    }
  }
  return { geri_alinan, geri_alinamayan };
}

/** Ajanin son iletisindeki {"dogrulama_komutu": "..."}; yoksa null. */
export function komutuAyikla(metin: string): string | null {
  const eslesmeler = [...metin.matchAll(/"dogrulama_komutu"\s*:\s*("(?:[^"\\]|\\.)*")/g)];
  const son = eslesmeler.at(-1);
  if (!son) return null;
  try {
    const k = JSON.parse(son[1]!) as string;
    return k.trim() || null;
  } catch {
    return null;
  }
}

export function hazirlikIstemi(is: { tur: string; soru: string; beklenti: string; yanlissa: string }, izinli: readonly string[], butun: readonly string[] = [], oncekiRed = ''): string {
  return [
    'Bu bir mihenk HAZIRLIK adimidir. Isi YAPMA; yalniz isin kabul testini yaz.',
    `Is turu: ${is.tur}`,
    `Yapilacak is: ${is.soru}`,
    `Is dogru yapilinca ne gorulur: ${is.beklenti}`,
    `Yanlissa ne gorulur: ${is.yanlissa}`,
    ...butun,
    'Kurallar:',
    ...(butun.length ? ['- Test yalniz ayri bir parcayi degil, parcanin programa baglandigini da olcmeli: kullanici programin girisinden ona ulasabilmeli. Listedeki oteki islerin testini yazma.'] : []),
    '- Projenin kendi test aracini kullan; proje bossa ya da test araci yoksa Node.js\'in yerlesik test kosucusunu (node:test) kullan.',
    '- Testi test/ klasorune ya da adi .test. iceren bir dosyaya yaz. Uygulama kodunu yazma ya da degistirme; yalniz test dosyasi.',
    ...EKRAN_TEST_TARIFI,
    ...(oncekiRed ? [`ONCEKI DENEMEN KABUL EDILMEDI ve dosyalarin geri alindi. Neden: ${oncekiRed}. Ayni hatayi yineleme.`] : []),
    '- Test davranisi sinamali: programi calistirip sonucuna baksin. Uygulama dosyasini metin olarak okuyup icinde soz arayan test reddedilir.',
    // Asama 99: test tasarimi kurallari (alinurettin/qa-prompt-builder v2.0.0, MIT; yalniz fikir alindi, metin mihenk'in).
    '- Istekte bir sinir varsa (en az, en cok, "ve uzeri", sure, uzunluk) uc degeri dene: sinirin hemen altini, tam kendisini ve hemen ustunu.',
    '- Basarili yolun yaninda istegin gerektirdigi en az bir hatali ya da bos girisi de dene. Istekte davranisi yazmayan durum icin beklenti uydurma.',
    '- Beklenen degeri istekten kendin hesapla ve teste sayi ya da metin olarak yaz; programin kodundan ya da ciktisindan alma.',
    '- Test, beklentiyi gercekten olcmeli ve su an KALMALI (is henuz yapilmadi). Test sonradan degistirilmeyecek; iyi dusun.',
    `- Testi kosan tek komutu son iletinde tam olarak su bicimde yaz: {"dogrulama_komutu": "node --test test/ornek.test.js"}`,
    `- Komut kabuk karakteri (&&, |, >, $) icermez; yalniz su programlardan biriyle baslar: ${izinli.join(', ')}.`,
    '- Soru sorma; karar gereken yerde onerdigin secenegi uygula. Commit ya da push yapma.',
  ].join('\n');
}

type Hazirlik = Parameters<typeof tekHazirlik>[0] & { /** Reddedilirse nedeniyle birlikte yeniden istenir. */ denemeSayisi?: number };

/** Hazirlik: reddedilen test, nedeni soylenerek yeniden yazdirilir; is tek kotu test yuzunden kaybolmaz (Asama 94). */
export async function testOnceYazdir(o: Hazirlik): Promise<TestOnceSonucu> {
  const sinir = o.denemeSayisi ?? 1;
  let red = '';
  let onceki: HazirlikKosusu | undefined;
  for (let i = 1; ; i++) {
    const r = await tekHazirlik({ ...o, gecenKabul: o.gecenKabul === true && i >= sinir }, red);
    if (r.kosu && onceki) r.kosu = kosulariTopla(onceki, r.kosu);
    if (r.tamam || i >= sinir || r.kosu?.baslatma_hatasi || (o.sonZamanMs !== undefined && Date.now() >= o.sonZamanMs)) return r;
    red = r.neden ?? '';
    onceki = r.kosu;
  }
}

function kosulariTopla(a: HazirlikKosusu, b: HazirlikKosusu): HazirlikKosusu {
  const x = a.kullanim, y = b.kullanim;
  return { ...b, sure_ms: a.sure_ms + b.sure_ms, kullanim: {
    girdi: x.girdi + y.girdi, onbellek_okuma: x.onbellek_okuma + y.onbellek_okuma, onbellek_yazma: x.onbellek_yazma + y.onbellek_yazma, cikti: x.cikti + y.cikti,
    maliyet_usd: x.maliyet_usd === null && y.maliyet_usd === null ? null : (x.maliyet_usd ?? 0) + (y.maliyet_usd ?? 0), model: y.model ?? x.model,
  } };
}

/**
 * Hazirlik adimi. kosucu: ajani bassiz kipte calistiran islev (surucunun ajaniKostur'u; testler sahtesini verir).
 */
async function tekHazirlik(o: {
  kok: string;
  tanim: AjanTanimi;
  is: { tur: string; soru: string; beklenti: string; yanlissa: string; zaman_asimi_sn?: number };
  izinli: readonly string[];
  /** Fikirden cikan iste asil istek ve is listesi (fikir.ts butunMetni). */
  butun?: readonly string[];
  ciktiDosyasi: string;
  dogrulamaCiktisi: string;
  /** Reddedilen hazirligin dosyalarinin saklandigi klasor; verilmezse hazirlik geri alinmaz. */
  geriAlmaDizini?: string;
  sonZamanMs?: number;
  /** Hazirlik istemi yerine baska istem (denetci); kurallar aynidir: yalniz test yazilir ve o test simdi kalmalidir. */
  istem?: string;
  /** Simdi gecen test de kabul edilir: istenen sey zaten varsa is kaybolmaz, kayda not duser. */
  gecenKabul?: boolean;
  kosucu: (tanim: AjanTanimi, istem: string) => Promise<HazirlikKosusu>;
}, oncekiRed = ''): Promise<TestOnceSonucu> {
  const once = fotograf(o.kok, o.geriAlmaDizini !== undefined);
  const kosu = await o.kosucu(o.tanim, o.istem ?? hazirlikIstemi(o.is, o.izinli, o.butun, oncekiRed));
  if (kosu.baslatma_hatasi) return { tamam: false, neden: t('to_baslamadi', { hata: kosu.baslatma_hatasi }), test_dosyalari: [], kosu };
  const sonra = fotograf(o.kok);
  const degisen = [...new Set([...once.keys(), ...sonra.keys()])].filter((y) => once.get(y)?.ozet !== sonra.get(y)?.ozet).sort();
  const testDisi = degisen.filter((y) => !TEST_DOSYASI.test(y));
  const testler = degisen.filter((y) => TEST_DOSYASI.test(y));
  const red = (neden: string, test_dosyalari: string[]): TestOnceSonucu => {
    if (o.geriAlmaDizini === undefined || degisen.length === 0) return { tamam: false, neden, test_dosyalari, kosu };
    return { tamam: false, neden, test_dosyalari, kosu, ...hazirligiGeriAl(o.kok, once, degisen, o.geriAlmaDizini) };
  };
  if (testDisi.length > 0) return red(t('to_test_disi', { dosyalar: testDisi.slice(0, 5).join(', ') }), testler);
  if (testler.length === 0) return red(t('to_test_yok'), []);
  const yazi = o.is.tur === 'belge' ? [] : yaziArayanTestler(o.kok, testler);
  if (yazi.length > 0) return red(t('to_yazi_testi', { dosyalar: yazi.slice(0, 5).join(', ') }), testler);
  const komut = komutuAyikla(kosu.son_metin);
  if (!komut) return red(t('to_komut_yok'), testler);
  let cozulmus;
  try {
    cozulmus = komutuCoz(komut, o.izinli);
  } catch (e) {
    return red(t('to_komut_red', { komut, neden: e instanceof Error ? e.message.split('\n')[0]! : String(e) }), testler);
  }
  const k = await komutuCalistir(cozulmus, { cwd: o.kok, zamanAsimiMs: (o.is.zaman_asimi_sn ?? DOGRULAMA_ZAMAN_ASIMI_SN) * 1000, sonZamanMs: o.sonZamanMs, ciktiDosyasi: o.dogrulamaCiktisi });
  if (gectiMi(k) && o.gecenKabul) return { tamam: true, zaten_geciyor: true, komut, test_dosyalari: testler, kosu };
  if (gectiMi(k)) return red(t('to_test_geciyor', { komut }), testler);
  return { tamam: true, komut, test_dosyalari: testler, kosu };
}
