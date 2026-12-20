// Eski testin yeni akisa uyarlanmasi (Asama 97). Futbol olcumunde "takim secilince oyun baslar" isi, takim ekraninda art arda kart tiklayan
// iki eski testi bozdu: istenen yeni akis dogruydu, ama surucu "testi degistirme" dedigi icin is hicbir zaman gecemezdi.
//   1. Bozulan testi isi yapan degil, ayri bir denetci oturumu inceler: gercek bozulma mi, yalniz ekrana giden yol mu degisti?
//   2. Yalniz yol degistiyse testin adimlarini yeni yola uyarlar; olctugu sey kalir. Sozu hukum degildir, surucu sinar:
//      yalniz o test dosyalari degismis, iddia azalmamis, atlama isareti eklenmemis, test simdi geciyor VE eski isin yaptigi programdan
//      cikarilinca kaliyor (disi var). Biri tutmazsa uyarlama geri alinir ve bozulma isin hatasi sayilir.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agacSil } from './agac.js';
import { ATLA, TEST_DOSYASI } from './bekci.js';
import { ORTAK_KURALLAR, yaziArayanTestler } from './denetci.js';
import { isFotografi, nesneOku } from './geri.js';
import { nesneler } from './kapsam.js';
import { isOncesi, isOncesindeKos } from './neden.js';
import { projeYolu } from './proje-yolu.js';
import { fotograf, hazirligiGeriAl } from './test-once.js';

export interface EskiIs { is_id: number; soru: string; beklenti: string; yanlissa: string }
export interface Bozulan { komut: string; eski: EskiIs; cikti: string }
export interface UyarlamaSonucu { komut: string; uyarlandi: boolean; neden: string }

export function uyarlamaIstemi(yeni: { soru: string; beklenti: string }, bozulan: readonly Bozulan[], izinli: readonly string[], etki: readonly string[]): string {
  return [
    'Bu bir mihenk DENETCI adimidir (bozulan eski test). Son is yapildi ve daha onceki islerin gecen testleri kalmaya basladi. Nedenini bul, uygulama kodunu DEGISTIRME.',
    `SON IS: ${yeni.soru}`, `Son isin istedigi: ${yeni.beklenti}`, ...etki,
    ...bozulan.flatMap((b, i) => [`BOZULAN ${i + 1}: ${b.komut}`, `  Olctugu eski is: ${b.eski.soru}`, `  Eski isin istedigi: ${b.eski.beklenti}`, `  Testin ciktisinin sonu: ${b.cikti || '(bos: sure doldu, test bekledigi ogeyi bulamadi)'}`]),
    'Her test icin programi ac ve eski isin istedigini KENDIN dene (node .mihenk/ekran.mjs --dene index.html --tikla "..."). Sonra karar ver:',
    '- "bozuk": eski isin istedigi artik calismiyor ya da son is onu bozmadan da yapilabilirdi. Teste dokunma; nasil duzeltilecegini yaz.',
    '- "akis": eski isin istedigi programda hala calisiyor; test yalniz, son isin ACIKCA istedigi akis degisikligi yuzunden olcecegi yere ulasamiyor. O test dosyasinin yalniz gidis adimlarini yeni akisa uyarla (bastan acma, tekrar secme, dogru ekrana gitme).',
    'Uyarlama kurallari: olculen sey, sayilar ve iddialar (assert) aynen kalir; iddia silme, gevsetme, atlama (skip) ekleme. Baska dosyaya dokunma, yeni dosya acma. Uyarlanan test simdi GECMELI; surucu testi eski isin yapilmadigi programda da kosar, orada KALMALI.',
    ...ORTAK_KURALLAR(izinli).filter((x) => !/yalniz yeni bir test dosyasi yaz|Testin kalmasi programin/.test(x)),
    'Emin degilsen "bozuk" de. Son iletinde yalniz su JSON\'u yaz: {"kararlar": [{"no": 1, "karar": "akis" ya da "bozuk", "neden": "duz dille; bozuksa nasil duzeltilecegi"}]}',
  ].join('\n');
}

const iddiaSayisi = (m: string): number => m.match(/\bassert(?:\.\w+)*\s*\(|\bexpect\s*\(/g)?.length ?? 0;
const atlaSayisi = (m: string): number => m.match(ATLA)?.length ?? 0;
const testYollari = (komut: string): string[] => [...komut.matchAll(/"([^"]+)"|(\S+)/g)].map((x) => (x[1] ?? x[2]!).replaceAll('\\', '/').replace(/^\.\//, '')).filter((y) => TEST_DOSYASI.test(y));

/** Programin simdiki hali, eski isin degisikligi cikarilmis olarak. Ayiklanamazsa (sonraki is ayni satirlari degistirmis) eski isten onceki kod. */
export function eskiIssizKod(kok: string, isId: number): Map<string, Buffer> | null {
  const bas = isFotografi(kok, isId, 'bas'), son = isFotografi(kok, isId, 'son');
  if (!bas) return null;
  if (!son) return isOncesi(kok, isId);
  const m = new Map<string, Buffer>();
  const oku = (o: string | undefined): Buffer => (o ? nesneOku(kok, o) : null) ?? Buffer.alloc(0);
  const d = mkdtempSync(join(tmpdir(), 'mihenk-ayikla-'));
  try {
    for (const y of fotograf(kok).keys()) {
      if (TEST_DOSYASI.test(y)) continue;
      const simdi = readFileSync(projeYolu(kok, y, 'dosya'));
      if (bas.dosyalar[y] === son.dosyalar[y]) { m.set(y, simdi); continue; }
      const b = [simdi, oku(son.dosyalar[y]), oku(bas.dosyalar[y])];
      if (b[0]!.equals(b[1]!)) { if (bas.dosyalar[y]) m.set(y, b[2]!); continue; }
      const yollar = b.map((x, i) => { const p = join(d, String(i)); writeFileSync(p, x); return p; });
      const r = spawnSync('git', ['merge-file', '-p', ...yollar], { windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
      if (r.status !== 0) return isOncesi(kok, isId);
      m.set(y, r.stdout);
    }
    return m;
  } catch {
    return isOncesi(kok, isId);
  } finally {
    try { agacSil(d); } catch { /* kilitli */ }
  }
}

/** Denetciyi kosar ve uyarlamalarini sinar. kalanlar: verilen klasorde kalan komutlari doner. */
export async function uyarla(o: {
  kok: string; bozulan: readonly Bozulan[]; yedek: string;
  oturum: () => Promise<{ son_metin: string }>;
  kalanlar: (kok: string, k: readonly string[]) => Promise<string[]>;
}): Promise<UyarlamaSonucu[]> {
  const once = fotograf(o.kok, true);
  const kosu = await o.oturum();
  const sonra = fotograf(o.kok);
  const kararlar = [...nesneler(kosu.son_metin, 'kararlar')].flatMap((x) => (Array.isArray(x.kararlar) ? x.kararlar as { no?: unknown; karar?: unknown; neden?: unknown }[] : []));
  const karar = (i: number) => kararlar.find((x) => Number(x?.no) === i + 1);
  const soz = (i: number): string => { const n = karar(i)?.neden; return typeof n === 'string' ? n.trim() : ''; };
  const degisen = [...new Set([...once.keys(), ...sonra.keys()])].filter((y) => once.get(y)?.ozet !== sonra.get(y)?.ozet);
  const kabul = new Set<string>();
  const sonuc: UyarlamaSonucu[] = [];
  const izinli = new Set(o.bozulan.flatMap((b) => testYollari(b.komut)));
  const disari = degisen.filter((y) => !izinli.has(y));
  // Izinsiz dokunulan dosya once geri doner: testler isi yapanin kodunda sinanir.
  if (disari.length) hazirligiGeriAl(o.kok, once, disari, o.yedek);
  const metin = (y: string): string => readFileSync(projeYolu(o.kok, y, 'dosya'), 'utf8');
  for (const [i, b] of o.bozulan.entries()) {
    const dosyalar = testYollari(b.komut).filter((y) => degisen.includes(y));
    const sina = async (): Promise<string | null> => {
      if (karar(i)?.karar !== 'akis' || !dosyalar.length) return soz(i) || 'denetci testi uyarlamadi';
      if (disari.length) return `denetci baska dosyalara da dokundu: ${disari.slice(0, 3).join(', ')}`;
      for (const y of dosyalar) {
        const eski = once.get(y)?.icerik?.toString('utf8');
        if (eski === undefined || !sonra.has(y)) return `${y} yeni ya da silinmis`;
        if (iddiaSayisi(metin(y)) < iddiaSayisi(eski)) return 'uyarlanan testte iddia azaldi';
        if (atlaSayisi(metin(y)) > atlaSayisi(eski)) return 'uyarlanan teste atlama isareti eklendi';
      }
      if (yaziArayanTestler(o.kok, dosyalar).length) return 'uyarlanan test programi calistirmiyor';
      if ((await o.kalanlar(o.kok, [b.komut])).length) return 'uyarlanan test de kaliyor';
      const eskisiz = eskiIssizKod(o.kok, b.eski.is_id);
      if (!eskisiz) return 'eski isin oncesi saklanmamis, uyarlama sinanamadi';
      if (!(await isOncesindeKos(o.kok, eskisiz, (kopya) => o.kalanlar(kopya, [b.komut]))).length) return 'uyarlanan test, eski isin yaptigi programda yokken de geciyor';
      return null;
    };
    const red = await sina();
    if (red === null) for (const y of dosyalar) kabul.add(y);
    sonuc.push({ komut: b.komut, uyarlandi: red === null, neden: red ?? soz(i) });
  }
  const geri = degisen.filter((y) => !kabul.has(y) && !disari.includes(y));
  if (geri.length) hazirligiGeriAl(o.kok, once, geri, o.yedek);
  return sonuc;
}
