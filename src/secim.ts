// Fonksiyona gore test secimi (Asama 112; kullanici, 2026-12-26: "testleri fonksiyona gore degisip degismedigiyle kostur ... aynı kalanlar
// koşmayacak"). Eski isin testi gecerken programin hangi islevlerini calistirdigi kaydedilir ("iz"); sonraki isten sonra yalniz izindeki bir
// parca degistiyse yeniden kosar. Yeni eklenen parca eski testi ilgilendirmez: ona ugramasi icin var olan bir parcanin degismesi gerekir.
// Iz yalniz programi mihenk'in tarayici koprusuyle acan testte cikar. Izi olmayan test (dosya okuyan, surec acan, baska dilde olan) program
// dosyalarindan herhangi biri degisince kosar; hicbiri degismediyse o da kosmaz.
// Kacirabilecegi: rastgele davranan programda bu kez ugranmayan islev; yalniz eklenen bicim satirinin ya da dinleyicinin eskiyi bozmasi.
// Bunun icin liste sonundaki son kabul butun testleri kosar.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { agacSil } from './agac.js';
import { projeDosyalari, TEST_DOSYASI } from './bekci.js';
import { adlariBul, dosyaParcalari, yalnizEklendi, type Parcalar } from './parca.js';
import { projeYolu } from './proje-yolu.js';

/** Koprunun (ekran.ts) her acilan program icin yazdigi ham kayit. tamam: program duzgun kapandi, hicbir sey kacmadi. */
export interface HamIz { tamam: boolean; islevler: Record<string, string[]>; duz: string[] }
interface DosyaIzi { adli: Record<string, string>; ust: string[]; isaret: string[] }
interface Iz { bicim: number; test: string; program?: string; dosyalar?: Record<string, DosyaIzi>; duz?: Record<string, string> }

/** Kaydin ya da parcalamanin anlami degisince artar; eski izler gecersiz olur. */
const IZ_BICIMI = 1;
export const IZ_ORTAMI = 'MIHENK_IZ';

const ozetle = (b: string | Buffer): string => createHash('sha1').update(b).digest('hex').slice(0, 16);
const komutOzeti = (komut: string): string => createHash('sha1').update(komut).digest('hex').slice(0, 12);
const izYolu = (kok: string, komut: string): string => projeYolu(kok, `.mihenk/iz/${komutOzeti(komut)}.json`, 'dosya');
const oku = (kok: string, y: string): Buffer | null => { try { return readFileSync(join(kok, y)); } catch { return null; } };

const TEST_DOSYALARI = /^node --test((?: (?:"[^"]+"|[^\s"-][^\s"]*))+)$/;
const testDosyalari = (komut: string): string[] | null => TEST_DOSYALARI.exec(komut)?.[1]!.match(/"[^"]+"|[^\s"]+/g)?.map((x) => x.replace(/"/g, '').replace(/\\/g, '/').replace(/^\.\//, '')) ?? null;
/** Testin programi tarayici disinda da gorebilecegi yollar: kaynak metni okuma, surec acma, baska modul yukleme. */
const DISARI = /['"](?:node:)?(?:child_process|worker_threads|vm|http|https|net|module)['"]|\bfetch\s*\(|\b(?:from|import|require)\s*\(?\s*['"`](?!\.\.?\/(?:\.\.\/)*\.mihenk\/ekran-test\.mjs['"`])[./]|\bimport\s*\(\s*(?!['"])/;
/** "node:fs" tek basina sayilmaz: testlerin cogu yalniz dosya var mi diye bakar ya da goruntu yazar. */
const DOSYA_OKUR = /\b(?:readFile|readdir|createReadStream|opendir|copyFile|cp|open|stat|lstat)(?:Sync)?\b\s*\(/;
const FS = /['"](?:node:)?fs(?:\/promises)?['"]/;
const disariBakar = (m: string): boolean => DISARI.test(m) || (FS.test(m) && (DOSYA_OKUR.test(m) || /\breadFile/.test(m)));

/** Bir karar anindaki proje: her dosya en cok bir kez okunur ve ayristirilir. */
export class ProjeHali {
  readonly #parca = new Map<string, Parcalar | null>();
  #program?: string;
  #hepsi?: string;
  #dosyalar?: string[];
  constructor(readonly kok: string) {}
  parcalar(y: string): Parcalar | null {
    if (!this.#parca.has(y)) { const b = oku(this.kok, y); this.#parca.set(y, b ? dosyaParcalari(y, b.toString('utf8')) : null); }
    return this.#parca.get(y)!;
  }
  #ozet(sec: (y: string) => boolean): string {
    this.#dosyalar ??= projeDosyalari(this.kok).filter((y) => !/^(\.mihenk|\.claude|node_modules)\//.test(y) && !/\.md$/i.test(y) && !/^mihenk-/.test(y)).sort();
    const h = createHash('sha1');
    for (const y of this.#dosyalar) if (sec(y)) { const b = oku(this.kok, y); h.update(`${y}\0${b ? ozetle(b) : '-'}\0`); }
    return h.digest('hex').slice(0, 16);
  }
  /** Test disindaki butun dosyalar; test yardimcilari ("test/ortak.js") da sayilir. */
  get program(): string { return this.#program ??= this.#ozet((y) => !TEST_DOSYASI.test(y) || !/\.(test|spec)\.|(^|\/)test_|_test\./i.test(y)); }
  get hepsi(): string { return this.#hepsi ??= this.#ozet(() => true); }
  /** Testin kendi metni; dosyasi bilinmeyen komutta butun proje. */
  test(komut: string): string {
    const d = testDosyalari(komut);
    return d ? ozetle(d.map((y) => { const b = oku(this.kok, y); return `${y}:${b ? ozetle(b) : '-'}`; }).join('|')) : this.hepsi;
  }
}

/** Testin bu kosusu icin ham iz klasoru (bos). */
export function izAc(kok: string, komut: string): string {
  const d = projeYolu(kok, `.mihenk/iz/ham-${komutOzeti(komut)}`, 'dosya');
  if (existsSync(d)) agacSil(d);
  mkdirSync(d, { recursive: true });
  return d;
}

/** Kosu bitti: gectiyse izi saklanir, kaldiysa eskisi de silinir (gectigi gorulene dek hep kosar). */
export function izKapat(kok: string, komut: string, dizin: string, gecti: boolean, hal = new ProjeHali(kok)): void {
  const hedef = izYolu(kok, komut);
  try {
    if (existsSync(hedef)) agacSil(hedef);
    if (!gecti) return;
    const iz: Iz = { bicim: IZ_BICIMI, test: hal.test(komut) };
    const secilen = secilebilirIz(kok, komut, dizin, hal);
    if (secilen) Object.assign(iz, secilen); else iz.program = hal.program;
    writeFileSync(hedef, JSON.stringify(iz));
  } catch { /* iz yazilamazsa test bir sonraki seferde yine kosar */ } finally {
    try { agacSil(dizin); } catch { /* kilitli */ }
  }
}

function secilebilirIz(kok: string, komut: string, dizin: string, hal: ProjeHali): Pick<Iz, 'dosyalar' | 'duz'> | null {
  const testler = testDosyalari(komut);
  if (!testler) return null;
  const testMetni = testler.map((y) => oku(kok, y)?.toString('utf8') ?? '').join('\n');
  if (!testMetni || disariBakar(testMetni)) return null;
  const hamlar = readdirSync(dizin).map((x) => JSON.parse(readFileSync(join(dizin, x), 'utf8')) as HamIz);
  if (!hamlar.length || hamlar.some((h) => !h.tamam)) return null;
  const ugranan = new Map<string, Set<string>>();
  const duz: Record<string, string> = {};
  for (const h of hamlar) {
    for (const [y, l] of Object.entries(h.islevler)) { const s = ugranan.get(y) ?? new Set(); ugranan.set(y, s); for (const x of l) s.add(x); }
    for (const y of h.duz) { const b = oku(kok, y); duz[y] = b ? ozetle(b) : '-'; }
  }
  const parcalar = new Map<string, Parcalar>();
  for (const y of ugranan.keys()) { const p = hal.parcalar(y); if (!p) return null; parcalar.set(y, p); }
  // Veri ("v:"), onu calisan bir parca ya da testin kendisi adiyla aniyorsa ilgilidir; veri baska veriyi aniyorsa o da.
  const adlar = new Set(adlariBul(testMetni));
  const sira: string[][] = [];
  for (const [y, s] of ugranan) { sira.push(parcalar.get(y)!.ustAdlar); for (const k of s) sira.push(parcalar.get(y)!.adli.get(k)?.adlar ?? []); }
  const yeniAdlar = [...adlar];
  for (const l of sira) for (const a of l) if (!adlar.has(a)) { adlar.add(a); yeniAdlar.push(a); }
  for (let a = yeniAdlar.pop(); a !== undefined; a = yeniAdlar.pop()) {
    for (const [y, p] of parcalar) {
      const v = p.adli.get(`v:${a}`);
      if (!v || ugranan.get(y)!.has(`v:${a}`)) continue;
      ugranan.get(y)!.add(`v:${a}`);
      // Islev tablosunun ad tasiyan satirlari tabloyla birlikte ilgilidir.
      const satirlar = v.ozet === 'tablo' ? [...p.adli].filter(([k]) => k.startsWith(`v:${a}.`)) : [];
      for (const [k] of satirlar) ugranan.get(y)!.add(k);
      for (const b of [...v.adlar, ...satirlar.flatMap(([, x]) => x.adlar)]) if (!adlar.has(b)) { adlar.add(b); yeniAdlar.push(b); }
    }
  }
  const dosyalar: Record<string, DosyaIzi> = {};
  for (const [y, s] of ugranan) {
    const p = parcalar.get(y)!;
    const adli: Record<string, string> = {};
    for (const k of s) { const x = p.adli.get(k); if (!x) return null; adli[k] = x.ozet; }
    dosyalar[y] = { adli, ust: p.ust, isaret: p.isaret };
  }
  return { dosyalar, duz };
}

/** Bu komutun sonucu, son gectigi hale gore degismis olabilir mi? Iz yoksa evet. */
export function etkilendiMi(kok: string, komut: string, hal: ProjeHali): boolean {
  let iz: Iz;
  try { iz = JSON.parse(readFileSync(izYolu(kok, komut), 'utf8')) as Iz; } catch { return true; }
  if (iz.bicim !== IZ_BICIMI || iz.test !== hal.test(komut)) return true;
  if (!iz.dosyalar) return iz.program !== hal.program;
  for (const [y, o] of Object.entries(iz.duz ?? {})) { const b = oku(kok, y); if ((b ? ozetle(b) : '-') !== o) return true; }
  for (const [y, d] of Object.entries(iz.dosyalar)) {
    const p = hal.parcalar(y);
    if (!p || Object.entries(d.adli).some(([k, o]) => p.adli.get(k)?.ozet !== o)) return true;
    if (!yalnizEklendi(d.ust, p.ust) || !yalnizEklendi(d.isaret, p.isaret)) return true;
  }
  return false;
}

/** Yeniden kosmasi gereken komutlar, verilen sirayla. */
export function etkilenenler(kok: string, komutlar: readonly string[]): string[] {
  const hal = new ProjeHali(kok);
  return komutlar.filter((k) => etkilendiMi(kok, k, hal));
}

/** Kopru icin: V8'in calistigini soyledigi araliklar hangi adli parcalara dusuyor. betikNo: betigin sayfadaki sirasi. */
export function araliktanAdlar(p: Parcalar, araliklar: ReadonlyArray<readonly [number, number]>, betikNo: number): string[] {
  const t = betikNo * 1e9;
  const s = new Set<string>();
  for (const [ad, x] of p.adli) if (x.yerler.some(([b, e]) => araliklar.some(([i, j]) => i + t >= b && j + t <= e))) s.add(ad);
  return [...s];
}
