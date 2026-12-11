// Arka planda dogrulama (Asama 71; izlek geri bildirimi c): saatler suren dogrulama (ajan simulasyonu gibi) MCP cagrisini ve oturumu
// bekletmesin. hukum_ver arka_plan ile cagrilinca dogrulama ayri bir surecte ("mihenk hukum") kosar, sonucu deftere yazar; is o zamana
// kadar acik kalir (kapi da acik isi bilir). Ayni is icin ikinci kosu baslatilmaz.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ret } from './hata.js';

export interface ArkaPlanKosusu {
  pid: number;
  baslangic: string;
  /** Kosu basladigindaki izlenen kodun ozeti (Asama 75); git deposu degilse yok. */
  agac?: string;
}

/**
 * Izlenen kodun ozeti (Asama 75; izlek'in kosu raporundaki sha256'nin genellemesi): HEAD ve izlenen dosyalardaki commit'lenmemis
 * fark. Dogrulamanin yazdigi izlenmeyen dosyalar (rapor, onbellek) ozeti degistirmez. Git deposu degilse null.
 */
export function agacOzeti(kok: string): string | null {
  // git stash create: izlenen dosyalarin o anki halini (stash'e eklemeden) bir nesneye yazar ve ozetini verir; degisiklik yoksa bos
  // doner, o zaman HEAD yeter. Ozetler kisa: buyuk fark bellekte tutulmaz.
  // Commit nesnesinin ozeti tarih tasir; karsilastirma icerige, yani agacin (tree) ozetine bakar.
  const git = (a: string[]) => spawnSync('git', a, { cwd: kok, encoding: 'utf8', windowsHide: true });
  const durum = git(['stash', 'create']);
  if (durum.status !== 0) return null;
  const agac = git(['rev-parse', `${durum.stdout.trim() || 'HEAD'}^{tree}`]);
  return agac.status === 0 ? agac.stdout.trim() : null;
}

const dosya = (kok: string, isId: number): string => join(kok, '.mihenk', 'arka', `${isId}.json`);

function yasiyorMu(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Isin arka plan dogrulamasi suruyor mu (kayit var ve surec yasiyor)? Olu surecin kaydi silinir. */
export function arkaPlanKosusu(kok: string, isId: number): ArkaPlanKosusu | null {
  const yol = dosya(kok, isId);
  if (!existsSync(yol)) return null;
  try {
    const k = JSON.parse(readFileSync(yol, 'utf8')) as ArkaPlanKosusu;
    if (yasiyorMu(k.pid)) return k;
  } catch {
    // bozuk kayit
  }
  rmSync(yol, { force: true });
  return null;
}

export function arkaPlanBitti(kok: string, isId: number): void {
  rmSync(dosya(kok, isId), { force: true });
}

/** Dogrulamayi ayri, bagimsiz bir surecte baslatir; o surec bitince sonucu deftere yazar. */
export function arkaPlandaBaslat(kok: string, isId: number): ArkaPlanKosusu {
  if (arkaPlanKosusu(kok, isId)) {
    throw new Ret('ARKA_PLAN_SURUYOR', `is ${isId} icin arka plan dogrulamasi zaten suruyor; rapor(is_id=${isId}) ile bakin.`);
  }
  const cli = join(dirname(fileURLToPath(import.meta.url)), 'cli.js');
  const agac = agacOzeti(kok);
  const cocuk = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', cli, 'hukum', '--hedef', kok, '--is', String(isId), ...(agac ? ['--agac', agac] : [])],
    { cwd: kok, detached: true, stdio: 'ignore', windowsHide: true });
  cocuk.unref();
  const k: ArkaPlanKosusu = { pid: cocuk.pid ?? 0, baslangic: new Date().toISOString(), ...(agac ? { agac } : {}) };
  mkdirSync(dirname(dosya(kok, isId)), { recursive: true });
  writeFileSync(dosya(kok, isId), JSON.stringify(k));
  return k;
}
