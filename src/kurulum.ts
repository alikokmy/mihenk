// Bilgisayara program kurma izni (Asama 103; kullanici karari 2026-12-21): ajan bilgisayara program kurmaz. Kurulu olmayan bir program
// gerekiyorsa istek yazar ve durur; is acik kalir, kullanici pencereden izin verince yeniden verilir. Is oturumundan once ve sonra kurulu
// programlar karsilastirilir: izinsiz yeni program isi GECERSIZ yapar (futbol olcumunun ajanlari Firefox ve Edge Beta'yi boyle kurmustu).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ekAlanYaz } from './ayar.js';
import { projeYolu } from './proje-yolu.js';

/** Ajanin istegi yazdigi dosya (proje icinde). */
export const ISTEK_DOSYASI = '.mihenk/kurulum-istegi.json';
/** Surucunun sakladigi istekler: is kimligi -> istek. */
export const ISTEKLER_DOSYASI = '.mihenk/kurulum-istekleri.json';

/** Her ajan oturumunun istemine eklenir. */
export const KURULUM_YASAGI =
  'Bilgisayara program kurma: winget, msiexec, choco, scoop, kurulum dosyasi (setup / .msi / .exe), "npm install -g", sisteme pip kurulumu yok. Proje klasorune paket kurmak (npm install, sanal ortam) serbesttir.';

/** Is oturumunun istemine eklenir: kurulum gerekiyorsa ne yapilir. */
export const KURULUM_ISTEGI =
  `Bu is icin bilgisayarda kurulu olmayan bir program gerekiyorsa kurma; once kurulu olanlarla yapmayi dene. Olmuyorsa ${ISTEK_DOSYASI} dosyasina {"programlar": ["Program adi"], "neden": "neden gerekli"} yaz ve dur: kullanici izin verirse is sana yeniden verilir.`;

export interface KurulumIstegi {
  programlar: string[];
  neden: string;
  soru: string;
  zaman: string;
}

/** mihenk.json "kurulum_izinleri": kullanicinin kurulmasina izin verdigi program adlari. */
export function kurulumIzinleri(kok: string): string[] {
  try {
    const a = JSON.parse(readFileSync(join(kok, 'mihenk.json'), 'utf8')) as { kurulum_izinleri?: unknown };
    return Array.isArray(a.kurulum_izinleri) ? a.kurulum_izinleri.map(String) : [];
  } catch {
    return [];
  }
}

const izinliMi = (program: string, izinler: readonly string[]): boolean => izinler.some((x) => x.trim().toLowerCase() === program.trim().toLowerCase());

export function istekleriOku(kok: string): Record<string, KurulumIstegi> {
  try {
    const d = JSON.parse(readFileSync(projeYolu(kok, ISTEKLER_DOSYASI, 'dosya'), 'utf8')) as unknown;
    return d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, KurulumIstegi>) : {};
  } catch {
    return {};
  }
}

function istekleriYaz(kok: string, d: Record<string, KurulumIstegi>): void {
  const yol = projeYolu(kok, ISTEKLER_DOSYASI, 'dosya');
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(yol, JSON.stringify(d, null, 1) + '\n');
}

/**
 * Ajanin yazdigi istegi alir: dosya silinir, istek is kimligiyle saklanir. Dosya yoksa ya da program adi yoksa null
 * (bozuk istek de silinir: ajan bir sonraki oturumda yeniden yazar).
 */
export function istekAl(kok: string, kimlik: string, soru: string): KurulumIstegi | null {
  const yol = projeYolu(kok, ISTEK_DOSYASI, 'dosya');
  if (!existsSync(yol)) return null;
  let ham: { programlar?: unknown; neden?: unknown } = {};
  try {
    ham = JSON.parse(readFileSync(yol, 'utf8')) as typeof ham;
  } catch {
    // bozuk
  }
  try { unlinkSync(yol); } catch { /* yok */ }
  const programlar = Array.isArray(ham.programlar) ? [...new Set(ham.programlar.map((x) => String(x).trim()).filter(Boolean))] : [];
  if (programlar.length === 0) return null;
  const istek: KurulumIstegi = { programlar, neden: typeof ham.neden === 'string' ? ham.neden.trim() : '', soru, zaman: new Date().toISOString() };
  istekleriYaz(kok, { ...istekleriOku(kok), [kimlik]: istek });
  return istek;
}

/** Isin izin bekleyen programlari (izin verilmemis olanlar); istek yoksa bos. */
export function bekleyenProgramlar(kok: string, kimlik: string): string[] {
  const istek = istekleriOku(kok)[kimlik];
  if (!istek) return [];
  const izinler = kurulumIzinleri(kok);
  return istek.programlar.filter((p) => !izinliMi(p, izinler));
}

/** Isin izin verilmis programlari (istegi varsa ve hepsine izin verildiyse). */
export function izinliProgramlari(kok: string, kimlik: string): string[] {
  const istek = istekleriOku(kok)[kimlik];
  if (!istek || bekleyenProgramlar(kok, kimlik).length > 0) return [];
  return istek.programlar;
}

/** Kullanici pencereden izin verdi: program "kurulum_izinleri"ne eklenir. */
export function kurulumaIzinVer(kok: string, program: string): string[] {
  const p = program.trim();
  if (!p) throw new Error('program adi bos');
  const izinler = kurulumIzinleri(kok);
  const yeni = izinliMi(p, izinler) ? izinler : [...izinler, p];
  ekAlanYaz(kok, { kurulum_izinleri: yeni });
  return yeni;
}

/** Program adindan surum numaralarini ve parantez icini ayiklar: kendi kendine guncellenen program yeni kurulum sayilmasin. */
export function programAdi(ad: string): string {
  return ad.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/(^|\s)v?\d+([._]\d+)*(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
}

const KAYIT_YERLERI = [
  'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
  'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
];

/** Bilgisayarda kurulu programlarin (ayiklanmis) adlari. Windows disinda ya da okunamazsa null: denetim yapilmaz. */
export function kuruluProgramlar(): Set<string> | null {
  if (process.platform !== 'win32') return null;
  const adlar = new Set<string>();
  let okundu = false;
  for (const yer of KAYIT_YERLERI) {
    const r = spawnSync('reg', ['query', yer, '/s', '/v', 'DisplayName'], { encoding: 'utf8', windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
    if (typeof r.stdout !== 'string' || r.error) continue;
    okundu = true;
    for (const m of r.stdout.matchAll(/^\s+DisplayName\s+REG_\w+\s+(.+?)\s*$/gm)) adlar.add(programAdi(m[1]!));
  }
  return okundu ? adlar : null;
}

/** Oturum sirasinda kurulan programlar (once yoktu, sonra var). */
export function yeniProgramlar(once: Set<string> | null, sonra: Set<string> | null): string[] {
  if (!once || !sonra) return [];
  return [...sonra].filter((x) => x !== '' && !once.has(x)).sort();
}
