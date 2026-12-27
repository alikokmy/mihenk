// Plan tekrari (Asama 114): uzun kapsam birkac oturumda islere bolunur ve ajan ayni programi yeniden planlayabilir. Liste cikinca ayri bir adim
// oncekini yineleyen ya da onunla celisen isi atar. Karsi gorus: ajan gereken bir isi de atabilir; bu yuzden is yalniz kendinden onceki bir ise
// dayanarak atilir, yeni yani varsa o yani kalir ve okunamayan yanit hicbir isi dusurmez. Son kabul kapsami yine basliklarin hepsiyle dener.
import type { AjanTanimi } from './ajanlar.js';
import type { OnerilenIs } from './fikir.js';
import { nesneler, planlamaKos } from './kapsam.js';
import type { HazirlikKosusu } from './test-once.js';

/** Bir oturumda denetlenen is sayisi. */
const TEKRAR_PARCASI = 40;
/** Is ozetleri toplaminin en cok uzunlugu (karakter): istemi stdin'den alabilen arac / alamayan arac. */
const OZET_SINIRI = 60_000;
const OZET_SINIRI_KISA = 14_000;
/** Bir is ozetinin en cok ve en az uzunlugu (karakter). */
const OZET_UZUN = 160;
const OZET_KISA = 24;

export const ozetSiniri = (tanim: AjanTanimi): number => tanim.stdinYeri === undefined ? OZET_SINIRI_KISA : OZET_SINIRI;
/** Hicbir is disarida kalmaz: liste uzadikca isler dusmez, ozetleri kisalir. */
export function isOzetleri(isler: ReadonlyArray<{ soru: string }>, sinir: number = OZET_SINIRI): string[] {
  const boy = Math.max(OZET_KISA, Math.min(OZET_UZUN, Math.floor(sinir / Math.max(1, isler.length))));
  return isler.map((x) => x.soru.replace(/\s+/g, ' ').trim().slice(0, boy));
}

export interface TekrarSonucu {
  isler: OnerilenIs[];
  atilan: Array<{ soru: string; ayni: string }>;
  daralan: Array<{ soru: string; ayni: string; yeni: string }>;
  /** Yanit okunamadigi icin oldugu gibi kalan is sayisi. */
  denetlenemeyen: number;
}

function tekrarIstemi(onceki: string[], adaylar: string[]): string {
  return [
    'Bu bir mihenk PLANLAMA adimidir. Hicbir dosya yazma ya da degistirme; yalniz listeyi denetle.',
    'Asagidaki isler sirayla, tek bir programa yapilir. Liste birkac oturumda cikarildigi icin ayni seyi yeniden isteyen isler olabilir.',
    'ONCEKI ISLER (yapilmis ya da yapilacak; bunlar kalir):', ...onceki,
    'DENETLENECEK ISLER:', ...adaylar,
    'Denetlenecek her isi KENDINDEN KUCUK numarali islerle karsilastir:',
    '- Onceki bir is ayni ozelligi zaten istiyorsa tekrardir. Sayilari farkli olsa da (ornek: once 20 takim, sonra 16 takim) tekrardir: onceki is gecerlidir, sonraki onu bozar.',
    '- Birkac onceki is birlikte ayni seyi karsiliyorsa da tekrardir; "ayni" icin en yakin olani yaz.',
    '- Is tekrarin yaninda oncekilerde olmayan bir ozellik de istiyorsa "yeni" alanina YALNIZ o yeni ozelligi yaz; onceki isin kurdugunu degistirtme, sayisini yineleme. Soru sorma: "yapilacak" bir emir cumlesidir ("Takim kartina para birimi ekle."). Yeni yan yalniz baska sozle ayni seyse "yeni" yazma.',
    '- Ayni ekranda ama baska bir ozellik isteyen, oncekini olcen, hizlandiran ya da gelistiren is tekrar DEGILDIR. Kararsizsan tekrar sayma.',
    'Son iletinde yalniz su JSON\'u yaz (tekrar yoksa dizi bos kalsin; tekrar olmayan isi yazma):',
    '{"tekrar": [{"no": 12, "ayni": 3}, {"no": 15, "ayni": 4, "yeni": {"yapilacak": "yalniz yeni olan yani, emir cumlesiyle", "beklenti": "bitince ne gorulur", "yanlissa": "yanlissa ne gorulur"}}]}',
  ].join('\n');
}

const metin = (x: unknown): string => typeof x === 'string' ? x.trim() : '';

/** bas: denetim bu siradan (0 tabanli) baslar; oncekiler oldugu gibi kalir. */
export async function tekrarlariAyikla(o: {
  isler: readonly OnerilenIs[];
  bas?: number;
  tanim: AjanTanimi;
  kosucu: (tanim: AjanTanimi, istem: string, cwd: string) => Promise<HazirlikKosusu>;
}): Promise<TekrarSonucu> {
  // Numara listenin ilk halindeki siradir; atilan isin yeri bos kalir.
  const yer: Array<OnerilenIs | null> = [...o.isler];
  const s: TekrarSonucu = { isler: [], atilan: [], daralan: [], denetlenemeyen: 0 };
  for (let i = o.bas ?? 0; i < yer.length; i += TEKRAR_PARCASI) {
    const son = Math.min(yer.length, i + TEKRAR_PARCASI);
    const duran = yer.slice(0, i).flatMap((x, n) => (x ? [{ no: n + 1, soru: x.soru }] : []));
    const ozet = isOzetleri(duran, ozetSiniri(o.tanim));
    const istem = tekrarIstemi(duran.map((x, n) => `${x.no}. ${ozet[n]}`), yer.slice(i, son).map((x, n) => `${i + n + 1}. ${x!.soru.replace(/\s+/g, ' ')} | Bitince: ${x!.beklenti.replace(/\s+/g, ' ')}`));
    let kararlar: unknown[] | null = null;
    for (let deneme = 0; deneme < 2 && !kararlar; deneme++) {
      const kosu = await planlamaKos(o.tanim, deneme ? `${istem}\nONCEKI DENEMEDE YANIT OKUNAMADI: son iletinde yalniz istenen JSON'u yaz.` : istem, o.kosucu);
      if (!kosu.baslatma_hatasi) for (const d of nesneler(kosu.son_metin, 'tekrar')) if (Array.isArray(d.tekrar)) { kararlar = d.tekrar; break; }
    }
    if (!kararlar) { s.denetlenemeyen += son - i; continue; }
    for (const k of kararlar as Array<Record<string, unknown> | null>) {
      const no = Number(k?.no), ayni = Number(k?.ayni);
      if (!Number.isInteger(no) || !Number.isInteger(ayni) || no <= i || no > son || ayni < 1 || ayni >= no) continue;
      const x = yer[no - 1], once = o.isler[ayni - 1]!;
      if (!x || x !== o.isler[no - 1]) continue;
      const y = k!.yeni as Record<string, unknown> | null | undefined;
      if (y && typeof y === 'object') {
        const soru = metin(y.yapilacak);
        // Yeni yani var ama okunamiyorsa is atilmaz: ozellik sessizce dusmesin.
        if (!soru || !metin(y.beklenti)) continue;
        yer[no - 1] = { ...x, soru, beklenti: metin(y.beklenti), yanlissa: metin(y.yanlissa) || x.yanlissa };
        s.daralan.push({ soru: x.soru, ayni: once.soru, yeni: soru });
      } else {
        yer[no - 1] = null;
        s.atilan.push({ soru: x.soru, ayni: once.soru });
      }
    }
  }
  s.isler = yer.filter((x) => x !== null);
  return s;
}
