// Fikirden is listesine (Asama 32): kullanici fikrini duz dille yazar; kurulu bir ajan onu kucuk, tek tek denetlenebilir islere boler.
// Isler komutsuz uretilir: her isin kabul testini is baslamadan ajan yazar (test-once.ts). Kullanici onerilen isleri pencerede gorur,
// duzeltir ya da siler; kaydedip baslatir.
// Planlama proje klasorunde degil bos gecici bir klasorde calisir: ajan bolme sirasinda projeye dokunamaz. Projenin dosya adlari istemde
// verilir. Karsi gorus: proje klasorunde calisan ajan kodu okuyup daha iyi bolerdi; ama bu adimda degisiklik yapmasi engellenemezdi.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AjanTanimi } from './ajanlar.js';
import { projeYolu } from './proje-yolu.js';
import { projeDosyalari } from './bekci.js';
import { t } from './dil.js';
import { kapsamMetni, nesneler, planlamaKos, type KapsamBasligi } from './kapsam.js';
import { isOzetleri, ozetSiniri, tekrarlariAyikla } from './tekrar.js';
import { oturumSorunu, type HazirlikKosusu } from './test-once.js';

export interface OnerilenIs {
  tur: string;
  soru: string;
  beklenti: string;
  yanlissa: string;
  zorluk?: 'kolay' | 'orta' | 'zor';
  /** Kullanicinin yazdigi fikir (Asama 92): isi yapan ajan butunu ve asil istegi gorsun diye her iste tasinir. */
  fikir?: string;
}

/** Tek planlama oturumuna verilen kapsamin en cok uzunlugu (karakter); kalan basliklar sonraki oturuma kalir, hicbiri atilmaz. */
const GRUP_SINIRI = 5000;
/** Liste bu kadar isten kisaysa tekrar denetimi (tekrar.ts) yapilmaz. */
const TEKRAR_ESIGI = 20;
/** Fikrin ajana giden en cok uzunlugu (karakter). */
const FIKIR_SINIRI = 4000;
/** Is ajanina giden is listesi ozetinin en cok uzunlugu (karakter). */
const BUTUN_LISTE_SINIRI = 6000;
const TUR = /^[a-z0-9_-]{1,40}$/;

export function fikirIstemi(fikir: string, dosyalar: readonly string[], kapsam: readonly KapsamBasligi[] = [], var_olan: readonly OnerilenIs[] = [], ozetEnCok?: number): string {
  return [
    'Bu bir mihenk PLANLAMA adimidir. Hicbir dosya yazma ya da degistirme; yalniz plan cikar.',
    'Asagidaki fikri, bir yapay zeka kodlama aracinin tek tek yapabilecegi kucuk islere bol. Fikri yazan kisi kodlama bilmiyor.',
    `FIKIR: ${fikir}`,
    dosyalar.length ? `Projede su dosyalar var (ilk ${dosyalar.length}): ${dosyalar.join(', ')}` : 'Proje klasoru bos: is sifirdan baslar.',
    ...(kapsam.length ? [
      'KAPSAM (kullanici gordu ve onayladi; hepsi yapilacak, disina cikilmaz):', ...kapsamMetni(kapsam),
      ...(var_olan.length ? ['Su isler zaten listede; onlari yineleme, yalniz yukaridaki basliklarin eksik islerini cikar:', isOzetleri(var_olan, ozetEnCok).map((x) => `- ${x}`).join('\n')] : []),
    ] : []),
    'Kurallar:',
    ...(kapsam.length ? [
      '- Her ozellik bir isin sorusunda, her olcu bir isin beklentisinde gecmeli. Her ise "basliklar" alaninda karsiladigi baslik numaralarini yaz.',
      '- Sira: once programi bastan sona calisir hale getiren en sade hal, sonra "temel" basliklar, sonra "onemli", en son "ek". Her isten sonra program kullanilabilir kalmali.',
      '- Bir is tek oturumda bitecek kadar kucuk olsun: 3-5 ozellikten cogunu tek ise yigma, gerekirse basligi birkac ise bol.',
    ] : []),
    '- Is sayisinin siniri yok: ne gerekiyorsa ayri is yaz, kisa olsun diye birlestirme ya da atlama. Is sirayla yapilacak; her is tek basina bitirilip denetlenebilir olmali.',
    '- Her isin bittigi bir testle gosterilebilmeli (beklenti somut ve olculebilir olmali: "x yapilinca y gorulur").',
    var_olan.length
      ? '- Isler tek bir programin parcalaridir. Programin iskeleti, giris ekrani ve temel verisi zaten listede: yeniden kurma, listede verilmis sayilari ve kurallari degistirme. Her is kendi parcasini o programa baglar.'
      : '- Isler tek bir programin parcalaridir. Ilk is programin acilan iskeletini kurar: giris ekrani ve otekilerin baglanacagi yerler. Sonraki her is kendi parcasini o programa baglar.',
    '- Her beklenti bu bilgisayarda, kurulu olanla denenebilmeli: kurulu olmayan tarayici, baska isletim sistemi, telefon, baska bilgisayar ya da insan deneyi sart kosma. Denemek icin program indirmeyi gerektiren is yazma.',
    '- beklenti, kullanicinin giris ekranindan o ozellige nasil ulasip ne gorecegini de soyler (ekrani olan programda).',
    '- Fikirdeki her istek (sayilar, gorunum, verilmek istenen his dahil) en az bir isin beklentisinde somut olarak gecmeli; hicbirini atlama.',
    '- Metinleri fikrin yazildigi dilde, kodlama terimi kullanmadan, kisa yaz; o dilin kendi harfleriyle (bu yonerge yalniz teknik nedenle Turkce harfsizdir).',
    '- tur su degerlerden biri: ozellik, hata_duzeltme, belge, diger. zorluk: kolay, orta ya da zor (durust tahmin).',
    'Son iletinde yalniz su JSON\'u yaz:',
    '{"isler": [{"tur": "ozellik", "soru": "ne yapilacak", "beklenti": "bitince ne gorulur", "yanlissa": "yanlissa ne gorulur", "zorluk": "orta"' + (kapsam.length ? ', "basliklar": [1]' : '') + '}]}',
  ].join('\n');
}

const metinMi = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;

/** Metindeki son {"isler": [...]} nesnesini ayiklar ve dogrular; gecerli is yoksa null. */
function baslikliAyikla(metin: string): Array<{ is: OnerilenIs; basliklar: number[] }> | null {
  for (const d of nesneler(metin, 'isler')) {
    if (!Array.isArray(d.isler)) continue;
    const isler = d.isler.flatMap((x: Record<string, unknown>) => {
      if (!x || !metinMi(x.soru) || !metinMi(x.beklenti) || !metinMi(x.yanlissa)) return [];
      const tur = typeof x.tur === 'string' && TUR.test(x.tur) ? x.tur : 'ozellik';
      const zorluk = x.zorluk === 'kolay' || x.zorluk === 'orta' || x.zorluk === 'zor' ? x.zorluk : undefined;
      const is: OnerilenIs = { tur, soru: x.soru.trim(), beklenti: x.beklenti.trim(), yanlissa: x.yanlissa.trim(), ...(zorluk ? { zorluk } : {}) };
      return [{ is, basliklar: Array.isArray(x.basliklar) ? x.basliklar.map(Number).filter(Number.isInteger) : [] }];
    });
    if (isler.length) return isler;
  }
  return null;
}
export const isleriAyikla = (metin: string): OnerilenIs[] | null => baslikliAyikla(metin)?.map((x) => x.is) ?? null;

/** Projedeki dosya adlari (araclarin kendi klasorleri haric); planlama ajani bunlari istemde gorur. */
export function planlamaDosyalari(kok: string): string[] {
  try {
    return projeDosyalari(kok).filter((y) => !/^(\.mihenk|\.claude|\.agents|\.codex|\.qwen|\.gemini|\.cline|node_modules)\//.test(y)).slice(0, 200);
  } catch {
    return [];
  }
}

/** Onaylanan kapsam projede durur: liste bitince program bu plana gore denenir (son kabul, denetci.ts). */
export function kapsamYaz(kok: string, fikir: string, basliklar: readonly KapsamBasligi[]): void {
  mkdirSync(join(kok, '.mihenk'), { recursive: true });
  writeFileSync(projeYolu(kok, '.mihenk/kapsam.json', 'dosya'), JSON.stringify({ fikir, basliklar }, null, 1));
}
export function kapsamOku(kok: string, fikir: string): KapsamBasligi[] {
  try {
    const k = JSON.parse(readFileSync(projeYolu(kok, '.mihenk/kapsam.json', 'dosya'), 'utf8')) as { fikir?: string; basliklar?: KapsamBasligi[] };
    return k.fikir === fikir && Array.isArray(k.basliklar) ? k.basliklar : [];
  } catch {
    return [];
  }
}

/** Fikri islere boler. kosucu: ajani verilen klasorde bassiz calistiran islev (testler sahtesini verir). */
export async function fikriBol(o: {
  kok: string;
  fikir: string;
  tanim: AjanTanimi;
  /** Kullanicinin sectigi kapsam (Asama 93); bossa fikir dogrudan bolunur. */
  kapsam?: readonly KapsamBasligi[];
  kosucu: (tanim: AjanTanimi, istem: string, cwd: string) => Promise<HazirlikKosusu>;
}): Promise<{ tamam: true; isler: OnerilenIs[]; acikta: string[]; acikta_neden?: string; tekrar?: number } | { tamam: false; neden: string }> {
  const fikir = o.fikir.trim();
  if (fikir.length < 10) return { tamam: false, neden: t('fk_kisa') };
  const dosyalar = planlamaDosyalari(o.kok);
  const kapsam = o.kapsam ?? [];
  const kisa = fikir.slice(0, FIKIR_SINIRI);
  const isler: OnerilenIs[] = [];
  const acikta: string[] = [];
  let sonSorun: string | null = null;
  let oturum = 0;
  // Kapsam parca parca bolunur: ne baslik ne is sayisi sinirlidir. Isi cikmayan baslik sessizce dusmez, bir kez daha sorulur.
  let kalan = kapsam.map((b) => ({ b, deneme: 0 }));
  do {
    let boy = 0;
    const grup = kalan.filter((x, i) => (boy += kapsamMetni([x.b])[0]!.length) <= GRUP_SINIRI || i === 0);
    oturum++;
    const kosu = await planlamaKos(o.tanim, fikirIstemi(kisa, dosyalar, grup.map((x) => x.b), isler, ozetSiniri(o.tanim)), o.kosucu);
    const cikan = kosu.baslatma_hatasi ? null : baslikliAyikla(kosu.son_metin);
    if (!cikan) sonSorun = oturumSorunu(kosu, false);
    if (!cikan && !isler.length && !grup.some((x) => x.deneme === 0 && kapsam.length)) return { tamam: false, neden: kosu.baslatma_hatasi ? t('to_baslamadi', { hata: kosu.baslatma_hatasi }) : t('fk_ayiklanamadi') };
    const ayni = new Set(isler.map((x) => x.soru)); // ayni is iki basliktan cikarsa bir kez yapilir
    isler.push(...(cikan ?? []).map((x) => x.is).filter((x) => !ayni.has(x.soru)));
    const karsilanan = new Set((cikan ?? []).flatMap((x) => x.basliklar));
    const eksik = grup.filter((_x, i) => !karsilanan.has(i + 1)).map((x) => ({ b: x.b, deneme: x.deneme + 1 }));
    acikta.push(...eksik.filter((x) => x.deneme >= 2).map((x) => x.b.ad));
    kalan = [...eksik.filter((x) => x.deneme < 2), ...kalan.filter((x) => !grup.includes(x))];
  } while (kalan.length);
  if (!isler.length) return { tamam: false, neden: t('fk_ayiklanamadi') };
  // Birkac oturumda cikan uzun listede ayni program yeniden planlanmis olabilir (Asama 114).
  const ayik = oturum > 1 && isler.length >= TEKRAR_ESIGI ? await tekrarlariAyikla({ isler, tanim: o.tanim, kosucu: o.kosucu }) : null;
  if (kapsam.length) kapsamYaz(o.kok, kisa, kapsam);
  return { tamam: true, isler: (ayik?.isler ?? isler).map((x) => ({ ...x, fikir: kisa })), acikta, ...(acikta.length && sonSorun ? { acikta_neden: sonSorun } : {}), ...(ayik?.atilan.length ? { tekrar: ayik.atilan.length } : {}) };
}

/** Fikirden cikan isin istemine giden butun: kullanicinin asil istegi, kardes isler ve parcayi programa baglama kurali (Asama 92). */
export function butunMetni(is: { fikir?: string; soru: string }, isler: ReadonlyArray<{ fikir?: string; soru: string }>, bitti: (sira: number) => boolean): string[] {
  const fikir = is.fikir?.trim();
  if (!fikir) return [];
  const satirlar = isler.flatMap((x, i) => (x.fikir?.trim() === fikir ? [`${x === is ? '>> BU IS' : bitti(i) ? 'bitti' : 'sonra'}: ${x.soru}`] : []));
  // Liste uzunsa bu isin cevresi gider: ajan kendi yerini her zaman gorur.
  let bas = satirlar.findIndex((x) => x.startsWith('>>')), son = bas + 1;
  if (bas < 0) { bas = 0; son = 0; }
  const boy = (): number => satirlar.slice(bas, son).join('\n').length;
  for (let oldu = true; oldu && boy() < BUTUN_LISTE_SINIRI;) { oldu = false; if (son < satirlar.length) { son++; oldu = true; } if (bas > 0) { bas--; oldu = true; } }
  return [
    'BUTUN: bu is daha buyuk bir programin parcasidir. Kullanicinin kendi sozleriyle asil istegi:',
    `<<<${fikir}>>>`,
    'Programin isleri (sirayla):',
    ...(bas > 0 ? [`(once ${bas} is daha)`] : []), ...satirlar.slice(bas, son), ...(son < satirlar.length ? [`(sonra ${satirlar.length - son} is daha)`] : []),
  ];
}

/**
 * Liste sonu ekran denetiminde sorun cikarsa surucunun kendi actigi isin kimligi. Kapanmis olan yeniden acilmaz: liste bir daha
 * baslatilinca siradaki numarayla yeni is acilir. son: var olan en son is (yoksa null), yeni: acilacak olan.
 */
export function ekranIsi(isler: ReadonlyArray<{ fikir?: string; soru: string }>, durum: (kimlik: string) => string | null): { son: string | null; yeni: string } {
  const on = `ekran-${createHash('sha1').update(isler.map((x) => `${x.fikir ?? ''}\n${x.soru}`).join('\n')).digest('hex').slice(0, 8)}`;
  let son: string | null = null;
  for (let n = 1; ; n++) {
    const d = durum(`${on}-${n}`);
    if (d === null) return { son, yeni: `${on}-${n}` };
    son = `${on}-${n}`;
    if (d === 'acik') return { son, yeni: son };
  }
}
