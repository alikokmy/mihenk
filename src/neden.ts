// Neden adimi ve etki analizi (Asama 95; kullanici, 2026-12-19: "bozulan sey son isten mi kaynakli yoksa onceden problem vardi, sonradan
// yaptigimiz isler bunu aciga mi cikardi"). Metamorfik YD-93 (uc sinif) ve YD-84 (ortak nokta ve butun cagiranlar) buradan gelir; orada
// kural metnidir, burada kosulur:
//   yeni    : is oncesi kodda saglam, simdi bozuk -> bu isin hatasi, is gecemez;
//   onceden : is oncesi kodda da bozuk -> is suclanmaz, kusur kendi isi olarak hemen ardindan giderilir;
//   acik    : is oncesi programda gorulmuyordu ama hata isten once de aynen var olan satirda cikiyor -> is onu buyuk olasilikla aciga
//             cikardi (kesin degil: yeni cagiran yanlis deger de vermis olabilir); yine kendi isi olarak kokunden giderilir;
//   olcu    : yeniden kosunca geciyor -> testin kendisi kararsiz; is suclanmaz, not duser.
// Is oncesi kod, isin basinda cekilen fotograftan (geri.ts) gecici klasore acilir; proje klasorune dokunulmaz.
import { existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { agacSil } from './agac.js';
import { projeDosyalari, TEST_DOSYASI } from './bekci.js';
import { hataOzu, type EkranSonucu } from './ekran.js';
import { isFotografi, nesneOku } from './geri.js';
import { projeYolu } from './proje-yolu.js';
import { BAGIMLILIK_KLASORLERI } from './ters.js';

export type NedenSinifi = 'yeni' | 'onceden' | 'acik' | 'olcu';

/** Ajana giden etki listesinin en cok uzunlugu (karakter); kalanin sayisi yazilir. */
const ETKI_SINIRI = 2000;

const KOD = /\.(html?|[cm]?[jt]sx?|py|vue|svelte|go|rs|java|cs|php|rb)$/i;

/** Isin basindaki dosyalar: yol -> icerik; fotograf yoksa null. */
export function isOncesi(kok: string, isId: number): Map<string, Buffer> | null {
  const f = isFotografi(kok, isId, 'bas');
  if (!f) return null;
  const m = new Map<string, Buffer>();
  for (const [y, ozet] of Object.entries(f.dosyalar)) {
    const b = nesneOku(kok, ozet);
    if (b) m.set(y, b);
  }
  return m;
}

/** Is oncesi kodu gecici klasore acip islevi orada kosar. Testler simdiki halleriyle gelir: sinanan sey kod, test degil. */
export async function isOncesindeKos<T>(kok: string, once: Map<string, Buffer>, isle: (kopya: string) => Promise<T>): Promise<T> {
  const kopya = projeYolu(kok, `.mihenk/eski/once-${process.pid}-${Date.now()}`, 'dosya');
  const baglar: string[] = [];
  const yaz = (y: string, b: Buffer): void => { const h = projeYolu(kopya, y, 'dosya'); mkdirSync(dirname(h), { recursive: true }); writeFileSync(h, b); };
  mkdirSync(join(kopya, '.mihenk', 'ciktilar'), { recursive: true });
  try {
    for (const [y, b] of once) if (!TEST_DOSYASI.test(y)) yaz(y, b);
    for (const y of projeDosyalari(kok)) if (TEST_DOSYASI.test(y)) { try { yaz(y, readFileSync(join(kok, y))); } catch { /* okunamayan test atlanir */ } }
    for (const y of ['.mihenk/ekran.mjs', '.mihenk/ekran-test.mjs']) if (existsSync(join(kok, y))) yaz(y, readFileSync(join(kok, y)));
    for (const ad of BAGIMLILIK_KLASORLERI) if (existsSync(join(kok, ad)) && !existsSync(join(kopya, ad))) { symlinkSync(join(kok, ad), join(kopya, ad), 'junction'); baglar.push(join(kopya, ad)); }
    return await isle(kopya);
  } finally {
    // Once baglar kopar (hedefin icine inilmez), sonra kopya silinir.
    for (const b of baglar) { try { if (lstatSync(b).isSymbolicLink()) unlinkSync(b); } catch { /* bag yok */ } }
    try { agacSil(kopya); } catch { /* kilitli */ }
  }
}

/** Kalan testlerin nedeni. kalanlar: verilen klasorde kalan komutlari doner. Fotograf yoksa hepsi "yeni" sayilir (bugunku davranis). */
export async function testNedeni(kok: string, once: Map<string, Buffer> | null, komutlar: readonly string[], kalanlar: (kok: string, k: readonly string[]) => Promise<string[]>): Promise<Map<string, NedenSinifi>> {
  const s = new Map<string, NedenSinifi>(komutlar.map((k) => [k, 'yeni']));
  const yine = await kalanlar(kok, komutlar);
  for (const k of komutlar) if (!yine.includes(k)) s.set(k, 'olcu');
  if (once && yine.length) for (const k of await isOncesindeKos(kok, once, (kopya) => kalanlar(kopya, yine))) s.set(k, 'onceden');
  return s;
}

/** Ekran hatasinin nedeni: is oncesi programda da goruluyorsa "onceden"; ciktigi satir isten once aynen varsa "acik". */
export function ekranNedeni(hata: string, yer: EkranSonucu['yerler'], once: Map<string, Buffer> | null, oncekiHatalar: ReadonlySet<string>): NedenSinifi {
  if (oncekiHatalar.has(hataOzu(hata))) return 'onceden';
  const ilk = yer?.[hata]?.[0];
  if (!once || !ilk) return 'yeni';
  const eski = (dosya: string, metin: string): boolean => {
    const b = once.get(dosya);
    return b !== undefined && metin.trim().length >= 8 && b.toString('utf8').split('\n').some((x) => x.trim() === metin.trim());
  };
  return eski(ilk.dosya, ilk.metin) ? 'acik' : 'yeni';
}

/** Dosyayi adi olan parcalara (islev, sinif, yontem) boler: ad -> govde. Ayristirici degil, satir basi desenidir; kacirabilir. */
function parcala(metin: string): Map<string, string> {
  const desen = /^[ \t]*(?:export\s+)?(?:default\s+)?(?:(?:async\s+)?function\*?\s+([\p{L}_$][\p{L}\p{N}_$]*)|(?:const|let|var)\s+([\p{L}_$][\p{L}\p{N}_$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^)\n]*\)\s*=>|[\p{L}_$][\p{L}\p{N}_$]*\s*=>)|class\s+([\p{L}_$][\p{L}\p{N}_$]*)|(?:async\s+)?def\s+([\p{L}_][\p{L}\p{N}_]*)|(?!if|for|while|switch|catch|return|else)(?:async\s+)?([\p{L}_$][\p{L}\p{N}_$]*)\s*\([^)\n]*\)\s*\{)/gmu;
  const baslar = [...metin.matchAll(desen)].map((m) => ({ ad: (m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5])!, i: m.index }));
  const s = new Map<string, string>();
  baslar.forEach((b, n) => s.set(b.ad, (s.get(b.ad) ?? '') + metin.slice(b.i, baslar[n + 1]?.i ?? metin.length).trimEnd()));
  return s;
}

export interface Etki {
  /** Isin degistirdigi uygulama dosyalari (test haric). */
  dosyalar: string[];
  /** Govdesi degisen ya da silinen, isten once de var olan parcalar ("dosya: ad"). */
  degisen: string[];
  /** Onlari kullanan, kendisi degismemis yerler ("dosya: ad"). */
  kullanan: string[];
}

/** Is ne degistirdi ve degiseni kimler kullaniyor: yan etkinin gorulecegi yerler. */
export function etkiAnalizi(kok: string, once: Map<string, Buffer> | null): Etki {
  const e: Etki = { dosyalar: [], degisen: [], kullanan: [] };
  if (!once) return e;
  const simdi = new Map<string, string>();
  for (const y of projeDosyalari(kok)) {
    if (!KOD.test(y) || TEST_DOSYASI.test(y) || y.startsWith('.')) continue;
    try { simdi.set(y, readFileSync(join(kok, y), 'utf8')); } catch { /* okunamayan atlanir */ }
  }
  const adlar = new Set<string>();
  for (const y of new Set([...simdi.keys(), ...[...once.keys()].filter((x) => KOD.test(x) && !TEST_DOSYASI.test(x) && !x.startsWith('.'))])) {
    const eski = once.get(y)?.toString('utf8');
    if (eski === simdi.get(y)) continue;
    e.dosyalar.push(y);
    if (eski === undefined) continue;
    const yeni = parcala(simdi.get(y) ?? '');
    for (const [ad, govde] of parcala(eski)) if (yeni.get(ad) !== govde) { adlar.add(ad); e.degisen.push(`${y}: ${ad}`); }
  }
  if (!adlar.size) return e;
  for (const [y, metin] of simdi) {
    for (const [ad, govde] of parcala(metin)) {
      if (adlar.has(ad)) continue;
      const cagrilan = [...govde.matchAll(/([\p{L}_$][\p{L}\p{N}_$]*)\s*\(/gu)].some((m) => adlar.has(m[1]!));
      if (cagrilan) e.kullanan.push(`${y}: ${ad}`);
    }
  }
  return e;
}

/** Is programa hic dokunmadi, yalniz test dosyalarini degistirdi mi? Fotograf yoksa bilinmez: false. */
export function yalnizTestDegisti(kok: string, once: Map<string, Buffer> | null): boolean {
  if (!once) return false;
  const sayilir = (y: string): boolean => !TEST_DOSYASI.test(y) && !y.startsWith('.');
  const simdi = new Set(projeDosyalari(kok).filter(sayilir));
  if ([...once.keys()].some((y) => sayilir(y) && !simdi.has(y))) return false;
  for (const y of simdi) { try { if (!once.get(y)?.equals(readFileSync(join(kok, y)))) return false; } catch { return false; } }
  return true;
}

const kisaListe = (x: readonly string[], n: number): string => { let s = ''; for (const [i, y] of x.entries()) { if (s.length + y.length > n) return `${s} ... ve ${x.length - i} yer daha`; s += (s ? ', ' : '') + y; } return s; };

/** Denetcinin ve onarimi yapan ajanin gordugu etki ozeti; etkilenen yer yoksa bos. */
export function etkiMetni(e: Etki): string[] {
  if (!e.degisen.length) return [];
  return [
    'ETKI (surucu koddan cikardi):',
    `- Bu isin degistirdigi, onceden var olan parcalar: ${kisaListe(e.degisen, ETKI_SINIRI / 2)}`,
    ...(e.kullanan.length ? [`- Onlari kullanan yerler (yan etki burada gorulur): ${kisaListe(e.kullanan, ETKI_SINIRI / 2)}`] : []),
  ];
}
