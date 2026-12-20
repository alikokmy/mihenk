// mihenk'in kendi surumu ve paketten mi calistigi (Asama 98). Surum package.json'dan okunur: depoda kokteki, pakette app/ icindeki.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOD = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'); // depo koku ya da paketteki app

export function surumOku(app = KOD): string {
  try { return String((JSON.parse(readFileSync(join(app, 'package.json'), 'utf8')) as { version?: string }).version ?? ''); } catch { return ''; }
}

/** Zip'ten acilan paketin klasoru; depodan calisirken null (gelistirme kopyasi kendini guncellemez). */
export function paketKoku(): string | null {
  const p = dirname(KOD);
  return process.platform === 'win32' && existsSync(join(p, 'Mihenk-Ac.cmd')) && resolve(process.execPath).toLowerCase() === join(p, 'node', 'node.exe').toLowerCase() ? p : null;
}

/** a surumu b'den yeni mi (1.2.3 bicimi; baska bicim yeni sayilmaz). */
export function dahaYeni(a: string, b: string): boolean {
  const coz = (s: string): number[] | null => (/^\d+\.\d+\.\d+$/.test(s) ? s.split('.').map(Number) : null);
  const [x, y] = [coz(a), coz(b)];
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! > y[i]!;
  return false;
}
