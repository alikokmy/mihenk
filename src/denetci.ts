// Denetci (Asama 94): "gecti" hukmunun dayandigi test, isin istedigini gercekten sinamali.
// Olculen kusur (Asama 91): kabul testleri programin kodunda "Kadro" ya da "7" yaziyor mu diye bakip geciyordu; program calismiyordu.
//   1. Yazi arayan test reddedilir (mekanik): uygulama dosyasini metin olarak okuyup icinde soz arayan, programi hic calistirmayan test.
//   2. Is kendi testini gecince ayri bir oturum (denetci) programi dener; istenip de olmayan bir sey bulursa bunu KALAN bir testle
//      gosterir. Surucu testi kendisi kosar: kalan test yoksa denetcinin sozu hukum degildir (kanit bir komutun ciktisidir).
//   3. Liste sonunda kapsamin her parcasi ayni yolla denenir (son kabul); eksikler yeni is olur.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { gectiMi, komutuCalistir, komutuCoz } from './dogrulama.js';
import { kapsamMetni, nesneler, type KapsamBasligi } from './kapsam.js';
import { projeYolu } from './proje-yolu.js';

/** Son kabulde tek denetci oturumuna verilen kapsam parcasinin en cok uzunlugu (karakter); kalan sonraki oturuma gider. */
const KABUL_PARCASI = 2500;

export const EKRAN_TEST_KOPRUSU = '.mihenk/ekran-test.mjs';

/** Test yazan ajana: programi ekranda nasil kullanacagi. */
export const EKRAN_TEST_TARIFI = [
  'Programin ekrani varsa testi ekrani kullanarak yaz; kodun icinde soz arayan test kabul edilmez. Hazir yardimci (tarayici kurma, kendi surucunu yazma):',
  "  const { programAc } = await import('../.mihenk/ekran-test.mjs');  // test dosyasi test/ altindaysa; giris sayfasini gercek tarayicida acar",
  "  const p = await programAc(); await p.tikla('Yeni Oyun'); await p.yaz('Ad', 'Deniz'); assert.match(await p.metin(), /Sezon 1/); await p.yenile(); assert.deepEqual(p.hatalar, []); await p.kapat();",
  '  p.sayfa Playwright sayfasidir (evaluate, locator). Her testte p.kapat() cagir (finally icinde). Bekleyecegin sey gec geliyorsa p.sayfa.waitForFunction kullan.',
];

const OKUR = /readFile(Sync)?\s*\(/;
const CALISTIRIR = /programAc|playwright|puppeteer|jsdom|child_process|\bspawn|\bexec(File)?(Sync)?\s*\(|\bvm\b|new Function|\beval\s*\(|(?:from\s*|import\s*\(\s*|require\s*\(\s*)['"`]\.{1,2}\/(?!\.mihenk)|import\(\s*(?:pathToFileURL|new URL|url)|require\(\s*(?:path|join|resolve)/;
const SOZ_ARAR = /\.(match|doesNotMatch)\s*\(|\.includes\s*\(|\.test\s*\(|\.indexOf\s*\(/;

/** Yalniz dosya metninde soz arayan testler (JavaScript): programi hic calistirmadiklari icin davranisi sinamazlar. */
export function yaziArayanTestler(kok: string, testler: readonly string[]): string[] {
  return testler.filter((y) => {
    if (!/\.(m|c)?[jt]s$/.test(y)) return false;
    try {
      const m = readFileSync(projeYolu(kok, y, 'dosya'), 'utf8');
      return OKUR.test(m) && SOZ_ARAR.test(m) && !CALISTIRIR.test(m);
    } catch {
      return false;
    }
  });
}

const ORTAK_KURALLAR = (izinli: readonly string[]): string[] => [
  ...EKRAN_TEST_TARIFI,
  'Kurallar:',
  '- Uygulama kodunu degistirme, sorunu duzeltme; yalniz yeni bir test dosyasi yaz (test/ klasorune). Var olan testleri degistirme.',
  '- Yalniz istenen seyleri ara; kendi begenini, istenmeyen ozelligi ya da bicim tercihini sorun sayma. Emin degilsen sorun yazma.',
  '- Testin kalmasi programin eksik ya da bozuk olmasindan gelmeli; kendi testinin hatasindan degil. Yazdiktan sonra gozden gecir.',
  `- Komut kabuk karakteri icermez; su programlardan biriyle baslar: ${izinli.join(', ')}. Soru sorma. Commit yapma.`,
];

export function denetciIstemi(is: { soru: string; beklenti: string; yanlissa: string }, izinli: readonly string[], butun: readonly string[], etki: readonly string[] = []): string {
  return [
    'Bu bir mihenk DENETCI adimidir. Bu isi baska bir oturum yapti ve "bitti" dedi; kendi testi geciyor. Sen ona guvenme: programi kullanici gibi dene.',
    `Yapilan is: ${is.soru}`, `Istenen: ${is.beklenti}`, `Yanlissa ne gorulur: ${is.yanlissa}`,
    ...butun, ...etki,
    ...(etki.length ? ['Etki listesindeki yerleri de dene: bu is calisirken baska bir yeri bozmus olabilir.'] : []),
    'Once programi kullan (node .mihenk/ekran.mjs --dene index.html --tikla "..." ya da programin kendi yolu), istenenin her parcasini tek tek dene, girdileri kullanicinin kendi dilinde yazacagi bicimlerle de ver: sayilar, sinirlar, kaydin durmasi, bir secimin sonucu gercekten etkilemesi.',
    'Istenip de olmayan ya da yanlis calisan bir sey bulursan onu gosteren, SU AN KALAN bir test yaz. Her sey istendigi gibiyse hicbir dosya yazma.',
    ...ORTAK_KURALLAR(izinli),
    'Son iletinde yalniz su JSON\'u yaz. Sorun varsa: {"eksikler": ["neyin eksik oldugu, duz dille"], "dogrulama_komutu": "node --test test/denetci-ornek.test.js"}. Sorun yoksa: {"eksikler": []}',
  ].join('\n');
}

export function kabulIstemi(fikir: string, parca: readonly KapsamBasligi[], izinli: readonly string[]): string {
  return [
    'Bu bir mihenk DENETCI adimidir (son kabul). Butun isler bitti deniyor. Programi kullanici gibi ac ve asagidaki plan parcasinin GERCEKTEN calistigini dene.',
    `Kullanicinin asil istegi: <<<${fikir}>>>`,
    'PLANIN BU PARCASI:', ...kapsamMetni(parca),
    'Her ozelligi ve olcuyu tek tek dene: var mi, giristen ulasiliyor mu, soylendigi gibi calisiyor mu, baska yerleri dedigi gibi etkiliyor mu.',
    'Eksik ya da bozuk olanlarin hepsini gosteren, SU AN KALAN tek bir test dosyasi yaz (her eksik ayri test). Eksik yoksa hicbir dosya yazma.',
    ...ORTAK_KURALLAR(izinli),
    'Son iletinde yalniz su JSON\'u yaz. Eksik varsa: {"eksikler": ["neyin eksik oldugu, duz dille"], "dogrulama_komutu": "node --test test/kabul-ornek.test.js"}. Eksik yoksa: {"eksikler": []}',
  ].join('\n');
}

/**
 * Etki analizinin ikinci yarisi (metamorfik YD-84: "ayni kusur baska nerede"): bulunup duzeltilen kusur programin baska yerinde de duruyor
 * mu? 94 denemesinde "10.000 yazinca 10 TL" butce ekraninda duzeltildi, harcama girisinde kaldi; kod ortak olmadigi icin cagiran listesi gostermez.
 */
export function yayilmaIstemi(kusurlar: readonly string[], izinli: readonly string[], butun: readonly string[]): string {
  return [
    'Bu bir mihenk DENETCI adimidir (ayni kusur baska nerede). Asagidaki kusur bir yerde bulundu ve duzeltildi:',
    ...kusurlar.map((k) => `- ${k}`),
    ...butun,
    'Ayni turden isi yapan OTEKI yerleri koddan bul (ayni girdiyi alan, ayni hesabi yapan, ayni bilgiyi gosteren ekranlar ve islevler) ve her birinde ayni kusuru calisan programda dene.',
    'Kusur baska yerde de varsa, o yerlerin hepsini gosteren, SU AN KALAN tek bir test dosyasi yaz. Yoksa hicbir dosya yazma. Baska turden sorun arama.',
    ...ORTAK_KURALLAR(izinli),
    'Son iletinde yalniz su JSON\'u yaz. Varsa: {"eksikler": ["hangi yerde, ne oluyor, duz dille"], "dogrulama_komutu": "node --test test/yayilma-ornek.test.js"}. Yoksa: {"eksikler": []}',
  ].join('\n');
}

export function eksikleriAyikla(metin: string): string[] {
  for (const d of nesneler(metin, 'eksikler')) if (Array.isArray(d.eksikler)) return d.eksikler.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim());
  return [];
}

/** Kapsami son kabul parcalarina boler; hicbir baslik atilmaz. */
export function kabulParcalari(basliklar: readonly KapsamBasligi[]): KapsamBasligi[][] {
  const parcalar: KapsamBasligi[][] = [];
  let boy = Infinity;
  for (const b of basliklar) {
    const u = kapsamMetni([b])[0]!.length;
    if (boy + u > KABUL_PARCASI) { parcalar.push([]); boy = 0; }
    parcalar.at(-1)!.push(b);
    boy += u;
  }
  return parcalar;
}

// --- Onceki islerin testleri (gerileme): sifirdan acilan projede "butun testler" komutu yoktur; gecen her isin kendi testi birikir.

const DUGUM_TESTI = /^node --test((?: (?:"[^"]+"|[^\s"-][^\s"]*))+)$/;

/** Tek kosuda birlikte denenen test komutu sayisi (Windows komut satiri 32 bin karakterle sinirli). */
const BIRLIKTE_TEST = 100;

/** Komutlari az kosuyla dener: "node --test x" olanlar birlikte (paralel); kalan grup ikiye bolunerek kalan komut bulunur. Donus: kalanlar. */
export async function kalanKomutlar(kok: string, komutlar: readonly string[], izinli: readonly string[], o: { zamanAsimiSn: number; sonZamanMs: number }): Promise<string[]> {
  const cikti = projeYolu(kok, '.mihenk/ciktilar/onceki-testler.txt', 'dosya');
  mkdirSync(dirname(cikti), { recursive: true });
  const gecer = async (k: string, kat = 1): Promise<boolean> => {
    try {
      return gectiMi(await komutuCalistir(komutuCoz(k, izinli), { cwd: kok, zamanAsimiMs: o.zamanAsimiSn * 1000 * kat, sonZamanMs: o.sonZamanMs, ciktiDosyasi: cikti }));
    } catch {
      return false;
    }
  };
  const dugum = komutlar.filter((k) => DUGUM_TESTI.test(k));
  const oteki = komutlar.filter((k) => !DUGUM_TESTI.test(k));
  const kalan: string[] = [];
  const ara = async (grup: readonly string[]): Promise<void> => {
    if (grup.length > 1) {
      if (await gecer(`node --test ${[...new Set(grup.map((k) => DUGUM_TESTI.exec(k)![1]!.trim()))].join(' ')}`, grup.length)) return;
      const orta = Math.ceil(grup.length / 2);
      await ara(grup.slice(0, orta));
      await ara(grup.slice(orta));
    } else if (grup.length && !(await gecer(grup[0]!))) kalan.push(grup[0]!);
  };
  for (let i = 0; i < dugum.length; i += BIRLIKTE_TEST) await ara(dugum.slice(i, i + BIRLIKTE_TEST));
  for (const k of oteki) if (!(await gecer(k))) kalan.push(k);
  return kalan;
}

// --- Surucunun kendi actigi isler (takilan isin parcalari, son kabul eksikleri): liste yeniden baslatilinca kaybolmaz.

export interface EkIs { kimlik: string; tur: string; soru: string; beklenti: string; yanlissa: string; dogrulama_komutu?: string; fikir: string; ust?: string }
const EK_DOSYASI = '.mihenk/ek-isler.json';

export function ekIsleriOku(kok: string): EkIs[] {
  try {
    const y = projeYolu(kok, EK_DOSYASI, 'dosya');
    return existsSync(y) ? JSON.parse(readFileSync(y, 'utf8')) as EkIs[] : [];
  } catch {
    return [];
  }
}
export function ekIsYaz(kok: string, yeni: readonly EkIs[]): void {
  const hepsi = ekIsleriOku(kok);
  const var_ = new Set(hepsi.map((x) => x.kimlik));
  writeFileSync(projeYolu(kok, EK_DOSYASI, 'dosya'), JSON.stringify([...hepsi, ...yeni.filter((x) => !var_.has(x.kimlik))], null, 1));
}

export function parcalamaIstemi(is: { soru: string; beklenti: string; yanlissa: string }, neden: string, butun: readonly string[]): string {
  return [
    'Bu bir mihenk PLANLAMA adimidir. Hicbir dosya yazma; yalniz plan cikar.',
    'Asagidaki is birkac denemede bitirilemedi. Onu, sirayla yapilinca ayni sonuca varan daha kucuk islere bol (en az 2). Hicbir istenen sey disarida kalmasin.',
    `IS: ${is.soru}`, `BEKLENTI: ${is.beklenti}`, `YANLISSA: ${is.yanlissa}`, `NEDEN BITMEDI: ${neden}`,
    ...butun,
    'Her parcanin bittigi bir testle gosterilebilmeli. Son iletinde yalniz su JSON\'u yaz:',
    '{"isler": [{"tur": "ozellik", "soru": "ne yapilacak", "beklenti": "bitince ne gorulur", "yanlissa": "yanlissa ne gorulur"}]}',
  ].join('\n');
}
