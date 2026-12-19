#!/usr/bin/env node
// Ekran denetimi komutu (Asama 92). Calisma klasoru projedir.
//   ekran-bin.js --denet <sayfa>            butun programi gezer; sorun varsa yazar ve 1 ile cikar (liste sonu isinin dogrulamasi)
//   ekran-bin.js --json <sayfa> [--uzun]    surucu icin: sonucu JSON yazar, 0 ile cikar
//   ekran-bin.js --dene <sayfa> [--tikla "Dugme"]... [--goruntu dosya.png]   ajan icin: adim adim dener, ekrandaki yaziyi yazar
// Tarayicinin gecici profili sistemin gecici klasorune degil projenin .mihenk klasorune yazilir ve silinir.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ekranBulgulari, ekranDene, ekranGez, KISA_GEZINTI, UZUN_GEZINTI } from './ekran.js';

const a = process.argv.slice(2);
const kip = a[0];
const sayfa = a[1];
const kok = process.cwd();
if (!['--denet', '--json', '--dene'].includes(kip ?? '') || !sayfa) {
  console.error('Kullanim: ekran-bin.js --denet <sayfa> | --dene <sayfa> [--tikla "Dugme"]... [--goruntu dosya.png]');
  process.exit(2);
}
const gecici = join(kok, '.mihenk', 'ciktilar', `ekran-${process.pid}`);
mkdirSync(gecici, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.TMPDIR = gecici;
let kod = 0;
try {
  if (kip === '--dene') {
    const tiklar = a.flatMap((x, i) => (x === '--tikla' && a[i + 1] ? [a[i + 1]!] : []));
    const g = a.indexOf('--goruntu');
    const r = await ekranDene(kok, sayfa, tiklar, g >= 0 ? a[g + 1] : undefined);
    console.log(r.metin);
    kod = r.tamam ? 0 : 1;
  } else {
    const r = await ekranGez(kok, sayfa, kip === '--denet' || a.includes('--uzun') ? UZUN_GEZINTI : KISA_GEZINTI);
    if (kip === '--json') console.log(JSON.stringify(r));
    else {
      const b = ekranBulgulari(r);
      console.log(!r.denetlendi ? `Ekran denetlenemedi: ${r.neden ?? ''}` : b.length ? b.join('\n') : `Ekranda sorun gorulmedi (${r.tiklanan} tiklama).`);
      kod = b.length || !r.denetlendi ? 1 : 0;
    }
  }
} finally {
  try { rmSync(gecici, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* kilitli: cikti temizligi alir */ }
}
process.exit(kod);
