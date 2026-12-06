// Paketteki Node (Asama 49 bulgusu, 2026-12-06): OpenCode'lu paket Node.js kurulu olmayan bilgisayarda acildiginda dogrulama komutu
// ("node kontrol.js"), ajanin kendi komutlari ve kapi "node"u PATH'te bulamiyordu; is yapildigi halde dogrulama hic baslamiyordu.
// mihenk'in giris noktalari bunu ilk is olarak cagirir: calisan Node'un klasoru PATH'te yoksa basa eklenir. Butun alt surecler gorur.
import { dirname, delimiter } from 'node:path';

export function nodeYolunuEkle(env: NodeJS.ProcessEnv = process.env, node = process.execPath): void {
  const dizin = dirname(node);
  const anahtar = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  const parcalar = (env[anahtar] ?? '').split(delimiter).filter(Boolean);
  const ayni = (a: string): boolean => (process.platform === 'win32' ? a.toLowerCase() === dizin.toLowerCase() : a === dizin);
  if (!parcalar.some(ayni)) env[anahtar] = [dizin, ...parcalar].join(delimiter);
}

nodeYolunuEkle();
