#!/usr/bin/env node
// mihenk defteri: stdio uzerinden MCP sunucusu.
// Kullanim: mihenk-defter [--kok <proje dizini>]   (yoksa MIHENK_KOK, o da yoksa calisma dizini)
// stdout protokole aittir; insan icin her sey stderr'e yazilir.
import './node-yolu.js';
import { resolve } from 'node:path';

// node:sqlite henuz "deneysel" uyarisi basiyor; istemcilerin stderr'ini kirletmesin. Baska uyarilar aynen gecer.
const asilUyari = process.emitWarning.bind(process);
process.emitWarning = ((uyari: string | Error, ...gerisi: unknown[]) => {
  const metin = typeof uyari === 'string' ? uyari : uyari.message;
  if (metin.includes('SQLite is an experimental feature')) return;
  (asilUyari as (...a: unknown[]) => void)(uyari, ...gerisi);
}) as typeof process.emitWarning;

const { serveStdio } = await import('@modelcontextprotocol/server/stdio');
const { Defter } = await import('./defter.js');
const { sunucuKur } = await import('./sunucu.js');

const argumanlar = process.argv.slice(2);
const kokSirasi = argumanlar.indexOf('--kok');
// Bu dosya yalniz defter sunucusudur (Asama 78; izlek): "bin.js kuyruk --denetle" gibi bir alt komut sessizce sunucuyu acip 0 ile
// cikmasin (liste doluyken "bitti" gibi gorunurdu). --kok disinda arguman varsa komut satirina yonlendirip 2 ile cikar.
const fazla = argumanlar.filter((a, i) => !(i === kokSirasi || (kokSirasi >= 0 && i === kokSirasi + 1)));
if (fazla.length > 0) {
  console.error(`mihenk-defter: bu dosya yalniz defter sunucusudur ve yalniz --kok alir; "${fazla.join(' ')}" anlasilmadi. ` +
    'Komutlar icin cli.js (mihenk) kullanin: ornegin "node dist/src/cli.js kuyruk --denetle".');
  process.exit(2);
}
const kok = resolve((kokSirasi >= 0 ? argumanlar[kokSirasi + 1] : undefined) ?? process.env.MIHENK_KOK ?? process.cwd());

const defter = new Defter(kok);
console.error(`mihenk-defter: defter ${defter.dizin}`);

serveStdio(() => sunucuKur(defter), {
  onerror: (e) => console.error(`mihenk-defter hata: ${e.message}`),
});
