// Yarida kesilen is (Asama 96; kullanici, 2026-12-19: "bilgisayar kapanirsa isleri devam edecek sekilde yapiyor muyuz"; "Evet, kapat"):
//   1) liste ya da plan surerken Windows oturumunun Baslangic klasorunde bir satirlik komut dosyasi durur (yonetici izni istemez);
//      bilgisayar acilinca pencereyi acar ve kaldigi yerden surdurur. Is bitince ya da kullanici durdurunca silinir;
//   2) plan cikarma adiminin her oturumunun yaniti saklanir; kesilince yalniz eksik oturumlar kosar;
//   3) yardimci oturum (hazirlik, denetci) sirasinda kesildiyse onun biraktigi dosyalar geri alinir: o oturum kod degistiremez.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { uptime } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agacSil } from './agac.js';
import type { AjanTanimi } from './ajanlar.js';
import { ayarlariOku } from './ayar.js';
import { projeDosyalari } from './bekci.js';
import { fotografCek, hedefDisi, isFotografi, nesneOku } from './geri.js';
import { projeYolu } from './proje-yolu.js';
import type { HazirlikKosusu } from './test-once.js';

/** Art arda bu kadar acilista hicbir is ilerlemezse otomatik surdurme birakilir: bilgisayari kapatan bir is sonsuz dongu kurmasin. */
export const DEVAM_BOS_SINIRI = 3;

const oku = <T>(yol: string): T | null => { try { return JSON.parse(readFileSync(yol, 'utf8')) as T; } catch { return null; } };
const durumYolu = (kok: string): string => projeYolu(kok, '.mihenk/devam.json', 'dosya');

// --- 1) Bilgisayar acilinca surdurme

interface DevamKaydi { ne: 'liste' | 'plan'; bos: number; ilerleme: number }

/** Windows oturumunun Baslangic klasoru; testler kendi klasorunu verir. Baska sistemde yok. */
export function baslangicKlasoru(): string | null {
  if (process.env.MIHENK_BASLANGIC_KLASORU) return process.env.MIHENK_BASLANGIC_KLASORU;
  if (process.platform !== 'win32' || !process.env.APPDATA) return null;
  return join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
}
const baslangicDosyasi = (kok: string): string | null => {
  const d = baslangicKlasoru();
  return d && join(d, `mihenk-devam-${createHash('sha1').update(resolve(kok).toLowerCase()).digest('hex').slice(0, 10)}.cmd`);
};

/** Is basladi: kesilirse bilgisayar acilinca surdurulsun. Ayar kapaliysa ya da sistem desteklemiyorsa yalniz hicbir sey yapmaz. */
export function devamYaz(kok: string, ne: DevamKaydi['ne']): boolean {
  const dosya = baslangicDosyasi(kok);
  if (!dosya || ayarlariOku(kok).otomatik_devam === false) return false;
  try {
    const eski = oku<DevamKaydi>(durumYolu(kok));
    mkdirSync(join(kok, '.mihenk'), { recursive: true });
    writeFileSync(durumYolu(kok), JSON.stringify({ ne, bos: eski?.bos ?? 0, ilerleme: eski?.ilerleme ?? -1 } satisfies DevamKaydi));
    const y = (x: string): string => x.replace(/%/g, '%%');
    const cli = join(dirname(fileURLToPath(import.meta.url)), 'cli.js');
    mkdirSync(dirname(dosya), { recursive: true });
    writeFileSync(dosya, ['@echo off', 'chcp 65001 >nul', 'rem mihenk: yarida kalan is listesini surdurur. Liste bitince kendiliginden silinir; isterseniz siz de silebilirsiniz.',
      `if not exist "${y(durumYolu(kok))}" (del "%~f0" & exit /b)`,
      `start "mihenk" /min "${y(process.execPath)}" --disable-warning=ExperimentalWarning "${y(cli)}" pencere --hedef "${y(resolve(kok))}" --devam`, ''].join('\r\n'));
    return true;
  } catch {
    return false; // yazilamamasi isi durdurmaz
  }
}

export function devamSil(kok: string): void {
  const dosya = baslangicDosyasi(kok);
  for (const y of [dosya, durumYolu(kok)]) if (y) { try { rmSync(y, { force: true }); } catch { /* kilitli */ } }
}

/** Bilgisayar acildi: ne surdurulecek? ilerleme: kapanan is + biten plan oturumu sayisi. Ilerlemeyen acilislar sinirlidir. */
export function devamBak(kok: string, kapananIs: number): DevamKaydi['ne'] | null {
  const k = oku<DevamKaydi>(durumYolu(kok));
  if (!k) return null;
  const ilerleme = kapananIs + planSayisi(kok);
  const bos = ilerleme === k.ilerleme ? k.bos + 1 : 0;
  if (bos >= DEVAM_BOS_SINIRI) { devamSil(kok); return null; }
  writeFileSync(durumYolu(kok), JSON.stringify({ ne: k.ne, bos, ilerleme } satisfies DevamKaydi));
  return k.ne;
}

// --- 2) Plan cikarma adimi

const planDizini = (kok: string): string => projeYolu(kok, '.mihenk/planlama', 'dizin');
const planSayisi = (kok: string): number => { try { return readdirSync(planDizini(kok)).length; } catch { return 0; } };

type Kosucu = (tanim: AjanTanimi, istem: string, cwd: string) => Promise<HazirlikKosusu>;
/** Plan istemleri onceki yanitlardan kurulur; ayni istem ayni yere geldi demektir. Saklanan yanit varsa oturum acilmaz. */
export function planBellegi(kok: string, kosucu: Kosucu): { kosucu: Kosucu; sonuncuyuUnut(): void } {
  let sonYol = '';
  // Okunamayan yanit plani durdurur; saklanirsa "bir daha deneyin" hep ayni bozuk yaniti verirdi.
  return { sonuncuyuUnut: () => { if (sonYol) rmSync(sonYol, { force: true }); }, kosucu: async (tanim, istem, cwd) => {
    const yol = join(planDizini(kok), `${createHash('sha256').update(`${tanim.ad}\n${istem}`).digest('hex')}.json`);
    sonYol = yol;
    const eski = oku<HazirlikKosusu>(yol);
    if (eski) return eski;
    const k = await kosucu(tanim, istem, cwd);
    if (!k.baslatma_hatasi && (k.cikis_kodu === undefined || k.cikis_kodu === 0) && k.son_metin.includes('{')) {
      mkdirSync(planDizini(kok), { recursive: true });
      writeFileSync(yol, JSON.stringify(k));
    }
    return k;
  } };
}
export const planBellegiSil = (kok: string): void => { try { agacSil(planDizini(kok)); } catch { /* kilitli */ } };

export interface FikirDurumu<S> { istek: Record<string, unknown>; sonuc: S | null; pid: number; zaman: number }
const fikirYolu = (kok: string): string => projeYolu(kok, '.mihenk/fikir.json', 'dosya');
export function fikirDurumuYaz<S>(kok: string, istek: Record<string, unknown>, sonuc: S | null): void {
  mkdirSync(join(kok, '.mihenk'), { recursive: true });
  writeFileSync(fikirYolu(kok), JSON.stringify({ istek, sonuc, pid: process.pid, zaman: Date.now() } satisfies FikirDurumu<S>));
}
export const fikirDurumuSil = (kok: string): void => rmSync(fikirYolu(kok), { force: true });
/** Onceki pencereden kalan plan; baska bir pencere su an yurutuyorsa null. */
export function fikirDurumuOku<S>(kok: string): FikirDurumu<S> | null {
  const f = oku<FikirDurumu<S>>(fikirYolu(kok));
  if (!f || f.sonuc) return f;
  // Surec numarasi yalniz bu acilista yazildiysa anlamlidir: bilgisayar yeniden acilinca numaralar baskasina gecer.
  if (f.pid !== process.pid && f.zaman > Date.now() - uptime() * 1000) { try { process.kill(f.pid, 0); return null; } catch { /* olmus */ } }
  return f;
}

// --- 3) Yarida kalan yardimci oturum

const yardimciYolu = (kok: string): string => projeYolu(kok, '.mihenk/yardimci.json', 'dosya');
/** Yardimci oturum boyunca projenin fotografi durur (is numarasi 0: gercek islerin numarasi 1'den baslar). */
export async function yardimciOturum<T>(kok: string, isle: () => Promise<T>): Promise<T> {
  const foto = projeYolu(kok, '.mihenk/geri/is-0-bas.json', 'dosya');
  try { rmSync(foto, { force: true }); fotografCek(kok, 0, 'bas'); writeFileSync(yardimciYolu(kok), '1'); } catch { /* fotograf cekilemezse is yine surer */ }
  try {
    return await isle();
  } finally {
    rmSync(yardimciYolu(kok), { force: true });
    rmSync(foto, { force: true });
  }
}
/** Liste baslarken: kesilen yardimci oturumun degistirdigi dosyalar eski haline doner; simdiki halleri yedeklenir. Donus: dosyalar. */
export function yarimYardimciyiGeriAl(kok: string): string[] {
  if (!existsSync(yardimciYolu(kok))) return [];
  const f = isFotografi(kok, 0, 'bas');
  const donen: string[] = [];
  if (f) {
    const yedek = `.mihenk/ciktilar/yarim-${Date.now()}`;
    const simdi = new Set(projeDosyalari(kok).filter((y) => !hedefDisi(y) && existsSync(join(kok, y))));
    for (const y of new Set([...Object.keys(f.dosyalar), ...simdi])) {
      if (f.atlanan.includes(y)) continue;
      try {
        const eski = f.dosyalar[y] ? nesneOku(kok, f.dosyalar[y]) : null;
        if (f.dosyalar[y] && !eski) continue;
        const tam = projeYolu(kok, y, 'dosya');
        const yeni = simdi.has(y) ? readFileSync(tam) : null;
        if (yeni && eski && yeni.equals(eski)) continue;
        if (yeni) { const h = projeYolu(kok, `${yedek}/${y}`, 'dosya'); mkdirSync(dirname(h), { recursive: true }); writeFileSync(h, yeni); }
        if (eski) { mkdirSync(dirname(tam), { recursive: true }); writeFileSync(tam, eski); } else rmSync(tam, { force: true });
        donen.push(y);
      } catch { /* okunamayan dosyaya dokunulmaz */ }
    }
  }
  rmSync(yardimciYolu(kok), { force: true });
  rmSync(projeYolu(kok, '.mihenk/geri/is-0-bas.json', 'dosya'), { force: true });
  return donen;
}
