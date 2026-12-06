import { lstatSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';

export function goreliYolMu(yol: string): boolean {
  return yol.split('/').every((parca) => parca !== '' && parca !== '.' && parca !== '..' &&
    !/[\\:\x00-\x1f]/.test(parca) && (process.platform !== 'win32' ||
      (!/[. ]$/.test(parca) && !/[<>"|?*]/.test(parca) &&
        !/^(con|prn|aux|nul|conin\$|conout\$|com[0-9\u00b9\u00b2\u00b3]|lpt[0-9\u00b9\u00b2\u00b3])(?:\.|$)/i.test(parca))));
}

/** Proje yolunu ve mevcut her bileşenini doğrular. Yeni dosya ve dizin adları da kabul edilir. */
export function projeYolu(kok: string, goreli: string, tur?: 'dosya' | 'dizin'): string {
  const hata = (): Error => new Error(`Guvensiz proje yolu / unsafe project path: ${JSON.stringify(goreli)}`);
  if (!goreliYolMu(goreli)) throw hata();
  const gercekKok = realpathSync.native(kok);
  const parcalar = goreli.split('/');
  let yol = gercekKok;
  for (const [i, parca] of parcalar.entries()) {
    yol = join(yol, parca);
    let bilgi;
    try {
      bilgi = lstatSync(yol);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return join(yol, ...parcalar.slice(i + 1));
      throw e;
    }
    if (bilgi.isSymbolicLink() || (bilgi.isFile() && bilgi.nlink > 1)) throw hata();
    const beklenen = i < parcalar.length - 1 ? 'dizin' : tur;
    if ((beklenen === 'dizin' && !bilgi.isDirectory()) || (beklenen === 'dosya' && !bilgi.isFile())) throw hata();
    const fark = relative(gercekKok, realpathSync.native(yol));
    const yazilan = parcalar.slice(0, i + 1).join(sep);
    if (isAbsolute(fark) || (process.platform === 'win32' ? fark.toLowerCase() !== yazilan.toLowerCase() : fark !== yazilan)) throw hata();
  }
  return yol;
}
