// Arka planda dogrulama (Asama 71; izlek geri bildirimi c): saatler suren dogrulama (ajan simulasyonu gibi) MCP cagrisini ve oturumu
// bekletmesin. hukum_ver arka_plan ile cagrilinca dogrulama ayri bir surecte ("mihenk hukum") kosar, sonucu deftere yazar; is o zamana
// kadar acik kalir (kapi da acik isi bilir). Ayni is icin ikinci kosu baslatilmaz.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ret } from './hata.js';

export interface ArkaPlanKosusu {
  pid: number;
  baslangic: string;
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
  const cocuk = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', cli, 'hukum', '--hedef', kok, '--is', String(isId)],
    { cwd: kok, detached: true, stdio: 'ignore', windowsHide: true });
  cocuk.unref();
  const k: ArkaPlanKosusu = { pid: cocuk.pid ?? 0, baslangic: new Date().toISOString() };
  mkdirSync(dirname(dosya(kok, isId)), { recursive: true });
  writeFileSync(dosya(kok, isId), JSON.stringify(k));
  return k;
}
