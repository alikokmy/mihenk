// Is basina geri alma (Asama 13). Git'ten bagimsiz: is acilinca ve kapaninca projenin fotografi alinir (yol -> icerik ozeti);
// icerikler .mihenk/nesneler/ altinda icerik adiyla bir kez saklanir. Geri alma iki fotograf arasindaki farki tersine cevirir.
// Is bittikten sonra baska bir is ya da kullanici bir dosyayi degistirdiyse ona dokunulmaz ("cakisma" diye bildirilir).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { agacSil } from './agac.js';
import { projeDosyalari } from './bekci.js';
import { t } from './dil.js';
import { goreliYolMu, projeYolu } from './proje-yolu.js';

/** Bundan buyuk dosyalar fotografa girmez (geri alinamaz; atlananlar listesine yazilir). */
const EN_BUYUK = 5 * 1024 * 1024;

export interface Fotograf {
  zaman: string;
  /** goreli yol -> sha256 */
  dosyalar: Record<string, string>;
  /** Buyuklugu ya da okunamamasi yuzunden alinmayanlar. */
  atlanan: string[];
}

export interface GeriAlmaSonucu {
  is_id: number;
  /** Is sirasinda degisen dosya, ise girdigi halinden geri yuklendi. */
  geri_yuklenen: string[];
  /** Is sirasinda eklenen dosya silindi. */
  silinen: string[];
  /** Is sirasinda silinen dosya geri getirildi. */
  geri_getirilen: string[];
  /** Is bittikten sonra degismis (baska is ya da kullanici): dokunulmadi. */
  cakisan: string[];
  /** Fotografta olmayan (buyuk) dosyalar: geri alinamadi. */
  atlanan: string[];
  deneme: boolean;
}

const dizin = (kok: string): string => projeYolu(kok, '.mihenk/geri', 'dizin');
const SHA256 = /^[a-f0-9]{64}$/;
const nesneYolu = (kok: string, ozet: string): string => projeYolu(kok, `.mihenk/nesneler/${ozet.slice(0, 2)}/${ozet}`, 'dosya');
const fotografYolu = (kok: string, isId: number, an: 'bas' | 'son'): string => projeYolu(kok, `.mihenk/geri/is-${isId}-${an}.json`, 'dosya');
const ozetle = (b: Buffer): string => createHash('sha256').update(b).digest('hex');

/** Fotograftaki bir dosya surumunu ozetiyle okur (yoksa ya da bozuksa null). Test kurcalama bekcisi eski test metnini buradan alir. */
export function nesneOku(kok: string, ozet: string): Buffer | null {
  if (!/^[a-f0-9]{64}$/.test(ozet)) return null;
  try {
    const b = readFileSync(nesneYolu(kok, ozet));
    return ozetle(b) === ozet ? b : null;
  } catch {
    return null;
  }
}

/** Isin basindaki ya da sonundaki fotograf; yoksa ya da okunamiyorsa null. */
export function isFotografi(kok: string, isId: number, an: 'bas' | 'son'): Fotograf | null {
  try {
    return fotografOku(fotografYolu(kok, isId, an));
  } catch {
    return null;
  }
}

export function hedefDisi(yol: string): boolean {
  return !goreliYolMu(yol) || /^(\.mihenk|\.git|node_modules)(\/|$)/i.test(yol);
}

function fotografOku(yol: string): Fotograf {
  const f = JSON.parse(readFileSync(yol, 'utf8')) as Fotograf | null;
  if (!f || !f.dosyalar || typeof f.dosyalar !== 'object' || Array.isArray(f.dosyalar) ||
      !Array.isArray(f.atlanan) || f.atlanan.some((g) => typeof g !== 'string') ||
      Object.entries(f.dosyalar).some(([g, o]) => hedefDisi(g) || typeof o !== 'string' || !SHA256.test(o))) {
    throw new Error(t('g_fotograf_gecersiz'));
  }
  return { ...f, dosyalar: Object.assign(Object.create(null), f.dosyalar) };
}

/** Projenin fotografini alir ve kaydeder. Var olan fotograf ezilmez (is basina bir kez). */
export function fotografCek(kok: string, isId: number, an: 'bas' | 'son'): Fotograf {
  const yol = fotografYolu(kok, isId, an);
  if (existsSync(yol)) return fotografOku(yol);
  const f: Fotograf = { zaman: new Date().toISOString(), dosyalar: Object.create(null), atlanan: [] };
  for (const g of projeDosyalari(kok)) {
    if (hedefDisi(g)) continue;
    try {
      const tam = projeYolu(kok, g, 'dosya');
      // Git'in listesinde olup diskte olmayan dosya fotografta yoktur.
      if (!existsSync(tam)) continue;
      const st = statSync(tam);
      if (!st.isFile()) continue;
      if (st.size > EN_BUYUK) {
        f.atlanan.push(g);
        continue;
      }
      const icerik = readFileSync(tam);
      const o = ozetle(icerik);
      const n = nesneYolu(kok, o);
      if (!existsSync(n)) {
        mkdirSync(dirname(n), { recursive: true });
        writeFileSync(n, icerik);
      }
      f.dosyalar[g] = o;
    } catch {
      f.atlanan.push(g);
    }
  }
  mkdirSync(dizin(kok), { recursive: true });
  writeFileSync(yol, JSON.stringify(f));
  return f;
}

const tutYolu = (kok: string): string => projeYolu(kok, '.mihenk/geri/tut.json', 'dosya');
/** Liste surerken gecen islerin fotografi budanmaz: eski testin uyarlamasi o isin degisikligiyle sinanir (Asama 97). Liste bitince birakilir. */
export function fotografTut(kok: string, isId: number): void {
  try { writeFileSync(tutYolu(kok), JSON.stringify([...new Set([...tutulanlar(kok), isId])])); } catch { /* yazilamazsa is suren budamayla kalir */ }
}
export const fotograflariBirak = (kok: string): void => agacSil(tutYolu(kok));
function tutulanlar(kok: string): number[] {
  try { const x = JSON.parse(readFileSync(tutYolu(kok), 'utf8')) as unknown; return Array.isArray(x) ? x.filter((y): y is number => typeof y === 'number') : []; } catch { return []; }
}

/**
 * Eski fotograflari temizler: en son `sakla` kapanan isin fotografi kalir (0: hicbiri); acik islerinki hep kalir.
 * Sonra hicbir fotografin kullanmadigi icerikler silinir. Silinen is numaralarini doner.
 */
export function fotograflariBuda(kok: string, sakla: number): number[] {
  const d = dizin(kok);
  if (!existsSync(d)) return [];
  const adlar = readdirSync(d);
  const kapali = [...new Set(adlar.map((a) => /^is-(\d+)-son\.json$/.exec(a)?.[1]).filter((x): x is string => x !== undefined).map(Number))].sort((a, b) => b - a);
  const tut = new Set(tutulanlar(kok));
  const silinecek = kapali.slice(Math.max(0, sakla)).filter((x) => !tut.has(x));
  for (const id of silinecek) {
    for (const an of ['bas', 'son'] as const) {
      try {
        unlinkSync(fotografYolu(kok, id, an));
      } catch {
        // zaten yok
      }
    }
  }
  // Kullanilmayan icerikler.
  const kullanilan = new Set<string>();
  for (const a of readdirSync(d).filter((x) => /^is-\d+-(bas|son)\.json$/.test(x))) {
    try {
      const yol = projeYolu(kok, `.mihenk/geri/${a}`, 'dosya');
      for (const o of Object.values(fotografOku(yol).dosyalar)) kullanilan.add(o);
    } catch {
      // bozuk fotograf: iceriklerini korumak icin temizlik durur
      return silinecek;
    }
  }
  const nesneler = projeYolu(kok, '.mihenk/nesneler', 'dizin');
  if (existsSync(nesneler)) {
    for (const g of readdirSync(nesneler, { withFileTypes: true })) {
      const alt = g.name;
      if (!g.isDirectory() || !/^[a-f0-9]{2}$/.test(alt)) continue;
      const ad = join(nesneler, alt);
      for (const n of readdirSync(ad, { withFileTypes: true })) {
        if (n.isFile() && SHA256.test(n.name) && !kullanilan.has(n.name)) unlinkSync(join(ad, n.name));
      }
      if (readdirSync(ad).length === 0) rmdirSync(ad);
    }
  }
  return silinecek;
}

/**
 * Degisiklikleri gercekten geri alinmis isler (Asama 21). Kapanmis is kaydi degistirilemez; bilgi geri almanin biraktigi kayittan okunur.
 * Fotograf temizligi bu kayitlara dokunmaz.
 */
export function geriAlinanIsler(kok: string): Set<number> {
  const d = dizin(kok);
  const s = new Set<number>();
  if (!existsSync(d)) return s;
  for (const ad of readdirSync(d)) {
    const m = /^is-(\d+)-geri-alindi-\d+\.json$/.exec(ad);
    if (!m) continue;
    try {
      const yol = projeYolu(kok, `.mihenk/geri/${ad}`, 'dosya');
      const r = JSON.parse(readFileSync(yol, 'utf8')) as GeriAlmaSonucu;
      if (r.geri_yuklenen.length + r.silinen.length + r.geri_getirilen.length > 0) s.add(Number(m[1]));
    } catch {
      // bozuk kayit sayilmaz
    }
  }
  return s;
}

/**
 * Isin degisikliklerini geri alir. Yalniz kapanmis (iki fotografi olan) is geri alinir. deneme: hicbir sey yazmadan ne yapilacagini doner.
 * Kural: bir dosya ancak simdiki hali isin biraktigi halle ayniysa geri alinir; degilse cakismadir.
 */
export function geriAl(kok: string, isId: number, o: { deneme?: boolean } = {}): GeriAlmaSonucu {
  if (!existsSync(fotografYolu(kok, isId, 'bas'))) {
    throw new Error(t('g_fotograf_yok', { id: isId }));
  }
  if (!existsSync(fotografYolu(kok, isId, 'son'))) {
    throw new Error(t('g_acik', { id: isId }));
  }
  const bas = fotografOku(fotografYolu(kok, isId, 'bas'));
  const son = fotografOku(fotografYolu(kok, isId, 'son'));
  const s: GeriAlmaSonucu = { is_id: isId, geri_yuklenen: [], silinen: [], geri_getirilen: [], cakisan: [], atlanan: [...new Set([...bas.atlanan, ...son.atlanan])], deneme: o.deneme === true };
  const yollar = [...new Set([...Object.keys(bas.dosyalar), ...Object.keys(son.dosyalar)])].sort();
  const silinecekDizinler = new Set<string>();
  for (const g of yollar) {
    const b = bas.dosyalar[g] ?? null;
    const e = son.dosyalar[g] ?? null;
    if (b === e) continue; // is bu dosyaya dokunmadi
    if (s.atlanan.includes(g)) continue;
    let tam: string;
    let simdi: string | null;
    try {
      tam = projeYolu(kok, g, 'dosya');
      simdi = existsSync(tam) ? ozetle(readFileSync(tam)) : null;
    } catch {
      s.cakisan.push(g);
      continue;
    }
    if (simdi === b) continue; // zaten isten onceki halinde
    if (simdi !== e) {
      s.cakisan.push(g);
      continue;
    }
    if (b === null) {
      if (!s.deneme) unlinkSync(tam);
      s.silinen.push(g);
      silinecekDizinler.add(dirname(g));
    } else {
      let icerik: Buffer;
      try {
        icerik = readFileSync(nesneYolu(kok, b));
        if (ozetle(icerik) !== b) {
          s.atlanan.push(g);
          continue;
        }
      } catch {
        s.atlanan.push(g);
        continue;
      }
      if (!s.deneme) {
        mkdirSync(dirname(tam), { recursive: true });
        writeFileSync(tam, icerik, { flag: e === null ? 'wx' : 'w' });
      }
      (e === null ? s.geri_getirilen : s.geri_yuklenen).push(g);
    }
  }
  // Isin olusturdugu ve artik bos kalan dizinler (baslangicta icinde dosya olmayanlar).
  if (!s.deneme) {
    const basDizinleri = new Set(Object.keys(bas.dosyalar).flatMap((g) => g.split('/').slice(0, -1).map((_, i, p) => p.slice(0, i + 1).join('/'))));
    for (const d of [...silinecekDizinler].sort((a, b) => b.length - a.length)) {
      for (let x = d; x && x !== '.' && !basDizinleri.has(x); x = dirname(x) === '.' ? '' : dirname(x).replace(/\\/g, '/')) {
        try {
          const tam = projeYolu(kok, x.replace(/\\/g, '/'), 'dizin');
          if (existsSync(tam) && readdirSync(tam).length === 0) rmdirSync(tam);
          else break;
        } catch {
          break;
        }
      }
    }
    const yol = projeYolu(kok, `.mihenk/geri/is-${isId}-geri-alindi-${Date.now()}.json`, 'dosya');
    writeFileSync(yol, JSON.stringify(s), { flag: 'wx' });
  }
  return s;
}
