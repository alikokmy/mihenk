// Klasor silme ve kopyalama. Node 24'un Windows'taki rmSync / cpSync recursive kipi, yolda ASCII disi harf varsa (C:\Users\Ömer) ya sessizce
// hicbir sey yapmiyor ya da sureci cokertiyor (2026-12-19, v24.13.0'da goruldu: "kaldir" yarida cokuyordu). Tek tek dosya islemleri saglam.
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmdirSync, unlinkSync, type Stats } from 'node:fs';
import { dirname, join } from 'node:path';

const SILME_DENEME = 5;
const SILME_BEKLE_MS = 100;

/** Kilitli dosyada (EBUSY, EPERM) kisa bekleyip yineler; olmayan dosya sorun degildir. */
function dayanikli(isle: () => void): void {
  for (let n = 1; ; n++) {
    try { isle(); return; } catch (e) {
      const kod = (e as NodeJS.ErrnoException).code ?? '';
      if (kod === 'ENOENT') return;
      if (n >= SILME_DENEME || !['EBUSY', 'EPERM', 'EACCES', 'ENOTEMPTY'].includes(kod)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, SILME_BEKLE_MS * n);
    }
  }
}

/** Klasoru (ya da dosyayi) icindekilerle siler; yoksa sessizce doner. Baglarin (junction) hedefine inilmez, yalniz bag kopar. */
export function agacSil(yol: string): void {
  let st: Stats;
  try { st = lstatSync(yol); } catch { return; }
  if (st.isSymbolicLink()) return dayanikli(() => { try { unlinkSync(yol); } catch { rmdirSync(yol); } });
  if (!st.isDirectory()) return dayanikli(() => unlinkSync(yol));
  for (const ad of readdirSync(yol)) agacSil(join(yol, ad));
  dayanikli(() => rmdirSync(yol));
}

/** Klasoru icindekilerle kopyalar. Baglar izlenmez ve kopyalanmaz. */
export function agacKopyala(kaynak: string, hedef: string): void {
  const st = lstatSync(kaynak);
  if (st.isSymbolicLink()) return;
  if (!st.isDirectory()) { mkdirSync(dirname(hedef), { recursive: true }); copyFileSync(kaynak, hedef); return; }
  if (!existsSync(hedef)) mkdirSync(hedef, { recursive: true });
  for (const ad of readdirSync(kaynak)) agacKopyala(join(kaynak, ad), join(hedef, ad));
}
