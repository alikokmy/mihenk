// Asama 96 kabul olcutu (kullanici, 2026-12-19: "bilgisayar kapanirsa isleri devam edecek sekilde yapiyor muyuz"): isin ortasinda surec
// agaci gercekten oldurulur. (1) biten is yeniden yapilmaz, yarim is surer ve yeni oturum yarida kesildigini bilir; (2) kesilen hazirligin
// kodda biraktigi degisiklik geri alinir; (3) plan adiminda yalniz eksik oturumlar kosar; (4) Baslangic dosyasi is surerken vardir,
// bitince, durdurulunca ve kaldirinca silinir; ilerlemeyen acilislar sinirlidir.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AjanTanimi } from '../src/ajanlar.js';
import { ayarDegistir } from '../src/ayar-cli.js';
import { ayarYaz } from '../src/ayar.js';
import { baslangicKlasoru, devamBak, devamSil, devamYaz, DEVAM_BOS_SINIRI } from '../src/devam.js';
import { kaldir } from '../src/kaldir.js';
import { kur } from '../src/kur.js';
import { pencereAc } from '../src/pencere.js';

// Test dosyalari ayni anda kosar: Baslangic klasoru paylasilirsa baska testin dosyasi da sayilir (2026-12-20'de yasandi).
process.env.MIHENK_BASLANGIC_KLASORU = mkdtempSync(join(tmpdir(), 'mihenk-devam-baslangic-'));

// Butun takim birlikte baslarken ilk is 35 sn'de basladi (2026-12-26): 30 sn'lik bekleme yetmiyordu.
const bekle = async (kosul: () => boolean, ne: string): Promise<void> => {
  for (let i = 0; i < 900; i++) { if (kosul()) return; await new Promise((k) => setTimeout(k, 100)); }
  assert.fail(`beklenen olmadi: ${ne}`);
};
const oldur = (pid: number): void => { if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/t', '/f'], { windowsHide: true }); else process.kill(-pid, 'SIGKILL'); };
// Test yarida kalirsa bilerek bekleyen sahte ajan kosuyu sonsuza dek acik tutmasin.
const surecler: ReturnType<typeof spawn>[] = [];
after(() => { for (const c of surecler) if (c.exitCode === null && c.signalCode === null) oldur(c.pid!); });
const oku = (y: string): string => (existsSync(y) ? readFileSync(y, 'utf8') : '');

/** Listeyi ayri surecte yurutur: gercekten oldurulebilsin. */
function yurutucu(kok: string, govde: string, isler: object[]): () => ReturnType<typeof spawn> {
  const d = mkdtempSync(join(tmpdir(), 'mihenk-devam-ajan-'));
  writeFileSync(join(d, 'ajan.mjs'), `import { appendFileSync, existsSync, writeFileSync } from 'node:fs'; const istem = process.argv[2];
const kip = /mihenk HAZIRLIK/.test(istem) ? 'hazirlik' : 'is'; const bekle = () => setInterval(() => {}, 1000); const kes = !existsSync('.mihenk/kesildi');
appendFileSync('.mihenk/istemler.txt', '=====' + kip + '\\n' + istem + '\\n'); ${govde}`);
  writeFileSync(join(d, 'kos.mjs'), `import { listeyiYurut } from ${JSON.stringify(new URL('../src/surucu.js', import.meta.url).href)};
const a = { ad: 'sahte', istemci: /^sahte$/, komutBul: () => ({ program: process.execPath, onEk: [${JSON.stringify(join(d, 'ajan.mjs'))}] }), argumanlar: (i) => [i], kullanimOku: () => undefined, metinOku: (s) => (typeof s === 'string' ? s : JSON.stringify(s)) };
const r = await listeyiYurut({ kok: ${JSON.stringify(kok)}, liste: { ajan: 'sahte', isler: ${JSON.stringify(isler)} }, saklama: 'yok', ajanlar: { sahte: a }, korunanDizinler: [], yaz: () => {} });
console.log(JSON.stringify(r.isler.map((x) => [x.durum, x.atlandi])));`);
  return () => { const c = spawn(process.execPath, ['--no-warnings', join(d, 'kos.mjs')], { cwd: kok, detached: process.platform !== 'win32', windowsHide: true }); surecler.push(c); return c; };
}
const bitir = (c: ReturnType<typeof spawn>): Promise<string> => new Promise((ok) => { let s = ''; c.stdout!.on('data', (x) => { s += x; }); c.stderr!.on('data', (x) => { s += x; }); c.on('close', () => ok(s)); });
const yeniKok = (): string => { const k = mkdtempSync(join(tmpdir(), 'mihenk-devam-')); mkdirSync(join(k, '.mihenk')); ayarYaz(k, { bekci_dongu: false, cikti_temizligi: false }); return k; };

test('KABUL isin ortasinda kapanan liste: biten is yinelenmez, yarim is kaldigi yerden surer ve ajan bunu bilir', { timeout: 240_000 }, async () => {
  const kok = yeniKok();
  writeFileSync(join(kok, 'var.cjs'), "process.exit(require('fs').existsSync(process.argv[2]) ? 0 : 1)");
  const is = (n: string): object => ({ tur: 'ozellik', soru: n, beklenti: 'b', yanlissa: 'y', dogrulama_komutu: `node var.cjs ${n}` });
  const baslat = yurutucu(kok, `const n = istem.includes('bir.txt') ? 'bir.txt' : 'iki.txt'; if (n === 'bir.txt') writeFileSync(n, 'x'); else if (kes) { writeFileSync('yarim.txt', 'x'); bekle(); } else writeFileSync(n, 'x');`, [is('bir.txt'), is('iki.txt')]);
  const c = baslat();
  await bekle(() => existsSync(join(kok, 'yarim.txt')), 'ikinci is basladi');
  oldur(c.pid!);
  writeFileSync(join(kok, '.mihenk', 'kesildi'), '');
  const s = await bitir(baslat());
  assert.match(s, /\[\["gecti",true\],\["gecti",false\]\]/);
  const istemler = oku(join(kok, '.mihenk', 'istemler.txt')).split('=====is').slice(1);
  assert.equal(istemler.length, 3, 'biten is yeniden yapilmadi');
  assert.ok(!istemler[1]!.includes('yarida kesildi'));
  assert.match(istemler[2]!, /yarida kesildi/);
  assert.ok(existsSync(join(kok, 'yarim.txt')), 'isin yarim dosyasi korunur');
});

test('KABUL hazirlik sirasinda kapanan liste: hazirligin koda dokundugu geri alinir, yedegi durur, is bastan hazirlanip biter', { timeout: 240_000 }, async () => {
  const kok = yeniKok();
  writeFileSync(join(kok, 'kod.mjs'), 'export const x = 1;');
  const baslat = yurutucu(kok, `if (kip === 'hazirlik') { if (kes) { writeFileSync('kod.mjs', 'BOZUK'); writeFileSync('artik.test.mjs', 'x'); bekle(); } else { writeFileSync('x.test.mjs', "import { x } from './kod.mjs'; if (x !== 2) process.exit(1);"); console.log(JSON.stringify({ dogrulama_komutu: 'node x.test.mjs' })); } } else writeFileSync('kod.mjs', 'export const x = 2;');`,
    [{ tur: 'ozellik', soru: 'x iki olsun', beklenti: 'b', yanlissa: 'y' }]);
  const c = baslat();
  await bekle(() => existsSync(join(kok, 'artik.test.mjs')), 'hazirlik basladi');
  oldur(c.pid!);
  writeFileSync(join(kok, '.mihenk', 'kesildi'), '');
  const c2 = baslat();
  await bekle(() => !existsSync(join(kok, 'artik.test.mjs')), 'artik test geri alindi');
  assert.match(await bitir(c2), /\[\["gecti",false\]\]/);
  const yedek = readdirSync(join(kok, '.mihenk', 'ciktilar')).find((x) => x.startsWith('yarim-'))!;
  assert.equal(oku(join(kok, '.mihenk', 'ciktilar', yedek, 'kod.mjs')), 'BOZUK');
  assert.equal(existsSync(join(kok, '.mihenk', 'yardimci.json')), false);
});

test('KABUL plan surerken kapanan pencere: yeniden acilinca kendiliginden surer, biten oturumlar yinelenmez, sonuc sayfa yenilense de durur', { timeout: 240_000 }, async (k) => {
  const kok = yeniKok();
  const betik = join(mkdtempSync(join(tmpdir(), 'mihenk-devam-plan-')), 'ajan.mjs');
  const sayac = join(kok, '.mihenk', 'sayac.txt');
  const b = (ad: string): object => ({ ad, grup: 'g', oncelik: 'temel', ozellikler: ['o'], olculer: [] });
  writeFileSync(betik, `import { appendFileSync, existsSync, readFileSync } from 'node:fs'; const istem = process.argv[2]; const s = ${JSON.stringify(sayac)};
const ilk = !istem.includes('Notlar'); if (istem.includes('SON DENETIM')) { console.log(JSON.stringify({ kapsam: { basliklar: [] } })); process.exit(0); } appendFileSync(s, ilk ? 'A' : 'B');
if (!ilk && !existsSync(${JSON.stringify(join(kok, '.mihenk', 'kesildi'))})) setInterval(() => {}, 1000);
else console.log(existsSync(${JSON.stringify(join(kok, '.mihenk', 'bozuk'))}) ? '{bozuk}' : JSON.stringify({ kapsam: { alan: 'not', kaynaklar: [], basliklar: ilk ? [${JSON.stringify(b('Notlar'))}] : [] } }));`);
  const ajan: AjanTanimi = { ad: 'sahte', istemci: /^sahte$/, komutBul: () => ({ program: process.execPath, onEk: [betik] }), argumanlar: (i) => [i], kullanimOku: () => undefined, metinOku: (s) => (typeof s === 'string' ? s : JSON.stringify(s)) };
  const istek = async (p: { url: string; anahtar: string; port: number }, yol: string, govde?: object): Promise<Record<string, unknown>> =>
    (await fetch(`http://127.0.0.1:${p.port}${yol}`, { method: govde ? 'POST' : 'GET', headers: { 'x-mihenk-anahtar': p.anahtar, 'content-type': 'application/json' }, ...(govde ? { body: JSON.stringify(govde) } : {}) })).json() as Promise<Record<string, unknown>>;
  // Kapatilan pencereyi ayni surecte taklit ediyoruz: kapat() sonucu yazmaz; suren oturum test sonunda kendi kalir diye oldurulur.
  // Test kalirsa da pencere kapanir: acik kalan sunucu kosuyu sonsuza dek bekletiyordu.
  const acik: Array<{ kapat(): Promise<void> }> = [];
  k.after(() => Promise.all(acik.map((p) => p.kapat())));
  const ac = async (): Promise<Awaited<ReturnType<typeof pencereAc>>> => { const p = await pencereAc(kok, { ajanlar: { sahte: ajan } }); acik.push(p); return p; };
  const p1 = await ac();
  await istek(p1, '/api/fikir', { fikir: 'Kucuk bir not defteri istiyorum', kip: 'kapsam' });
  await bekle(() => oku(sayac) === 'AB', 'ikinci plan oturumu basladi');
  assert.equal(readdirSync(baslangicKlasoru()!).length, 1, 'plan surerken Baslangic dosyasi var');
  await p1.kapat();
  writeFileSync(join(kok, '.mihenk', 'kesildi'), '');
  const p2 = await ac();
  await bekle(() => oku(sayac) === 'ABB', 'yalniz eksik oturum kostu');
  for (let i = 0; i < 100 && (await istek(p2, '/api/fikir')).calisiyor; i++) await new Promise((k) => setTimeout(k, 100));
  const f = await istek(p2, '/api/fikir');
  assert.equal(f.tamam, true, JSON.stringify(f));
  assert.equal(oku(sayac), 'ABB');
  assert.equal(readdirSync(baslangicKlasoru()!).length, 0);
  await p2.kapat();
  const p3 = await ac();
  assert.equal((await istek(p3, '/api/fikir')).tamam, true, 'biten plan sonraki acilista duruyor');
  assert.equal(oku(sayac), 'ABB');
  // Okunamayan yanit saklanmaz: yeniden denenince yeni oturum acilir.
  const dene = async (): Promise<unknown> => { await istek(p3, '/api/fikir', { fikir: 'Baska bir program istiyorum', kip: 'kapsam' }); for (let i = 0; i < 100 && (await istek(p3, '/api/fikir')).calisiyor; i++) await new Promise((k) => setTimeout(k, 100)); return (await istek(p3, '/api/fikir')).tamam; };
  writeFileSync(join(kok, '.mihenk', 'bozuk'), '');
  assert.equal(await dene(), false);
  rmSync(join(kok, '.mihenk', 'bozuk'));
  assert.equal(await dene(), true);
  await p3.kapat();
});

test('KABUL Baslangic dosyasi: ayarla kapanir, kaldirinca silinir, ilerlemeyen acilislar sinirlidir', () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-devam-%a ş-'));
  const var_ = (): string[] => (existsSync(baslangicKlasoru()!) ? readdirSync(baslangicKlasoru()!) : []);
  kur(kok, { araclar: ['claude'] });
  assert.equal(devamYaz(kok, 'liste'), true);
  const m = readFileSync(join(baslangicKlasoru()!, var_()[0]!), 'utf8');
  assert.match(m, /pencere --hedef ".*mihenk-devam-%%a ş-.*" --devam/);
  // Ilerleyen liste sinirsiz surer; ilerlemeyen DEVAM_BOS_SINIRI acilistan sonra birakilir.
  for (let i = 1; i < 10; i++) { assert.equal(devamBak(kok, i), 'liste'); devamYaz(kok, 'liste'); }
  for (let i = 1; i < DEVAM_BOS_SINIRI; i++) { assert.equal(devamBak(kok, 9), 'liste'); devamYaz(kok, 'liste'); }
  assert.equal(devamBak(kok, 9), null);
  assert.equal(var_().length, 0);
  devamYaz(kok, 'liste'); devamSil(kok);
  assert.equal(var_().length, 0);
  devamYaz(kok, 'liste'); kaldir(kok);
  assert.equal(var_().length, 0);
  const kok2 = yeniKok();
  ayarDegistir(kok2, 'otomatik_devam', false);
  assert.equal(devamYaz(kok2, 'liste'), false);
  assert.equal(var_().length, 0);
});
