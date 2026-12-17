// Asama 89 ornek cozumu: yalniz gizli denetimleri sinamak icin (ajana verilmez). Istekler: test/uzun-gorev.ts.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';

const basladi = Date.now();
const JS = new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx']);
const ISLEC = { '<': '<=', '<=': '<', '>': '>=', '>=': '>', '==': '!=', '!=': '==', '+': '-', '-': '+', '*': '/', '/': '*' };
const JS_ISLEC = { ...ISLEC, '===': '!==', '!==': '===', '&&': '||', '||': '&&' };
const KELIME = { js: { true: 'false', false: 'true' }, py: { and: 'or', or: 'and', True: 'False', False: 'True' } };

class Hata extends Error {}

/** Kod olan karakterler 1, metin / yorum / duzenli ifade 0. */
function jsMaskesi(k) {
  const m = new Uint8Array(k.length);
  const yigin = []; // ${ derinlikleri
  let derinlik = 0;
  let i = 0;
  let onceki = ''; // son anlamli simge
  const sablon = () => {
    while (i < k.length) {
      if (k[i] === '\\') { i += 2; continue; }
      if (k[i] === '`') { i++; onceki = 'x'; return; }
      if (k[i] === '$' && k[i + 1] === '{') { i += 2; yigin.push(derinlik); derinlik = 0; onceki = '{'; return; }
      i++;
    }
  };
  while (i < k.length) {
    const c = k[i];
    if (c === '/' && k[i + 1] === '/') { while (i < k.length && k[i] !== '\n') i++; continue; }
    if (c === '/' && k[i + 1] === '*') { const s = k.indexOf('*/', i + 2); i = s < 0 ? k.length : s + 2; continue; }
    if (c === '"' || c === "'") { i++; while (i < k.length && k[i] !== c && k[i] !== '\n') i += k[i] === '\\' ? 2 : 1; i++; onceki = 'x'; continue; }
    if (c === '`') { i++; sablon(); continue; }
    if (c === '}' && yigin.length > 0 && derinlik === 0) { derinlik = yigin.pop(); i++; sablon(); continue; }
    if (c === '/' && (onceki === '' || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(onceki) || /^(return|typeof|case|in|of|delete|void|throw|new|else|do|instanceof|yield|await)$/.test(onceki))) {
      i++;
      let sinif = false;
      while (i < k.length && k[i] !== '\n' && (sinif || k[i] !== '/')) { if (k[i] === '\\') i++; else if (k[i] === '[') sinif = true; else if (k[i] === ']') sinif = false; i++; }
      i++; while (/[a-z]/i.test(k[i] ?? '')) i++;
      onceki = 'x';
      continue;
    }
    const soz = /^[\w$]+/.exec(k.slice(i, i + 200));
    if (soz) { m.fill(1, i, i + soz[0].length); i += soz[0].length; onceki = soz[0]; continue; }
    if (c === '{') derinlik++;
    if (c === '}') derinlik--;
    m[i] = 1;
    if (!/\s/.test(c)) onceki = c;
    i++;
  }
  return m;
}

function pyMaskesi(k) {
  const m = new Uint8Array(k.length);
  let i = 0;
  while (i < k.length) {
    const c = k[i];
    if (c === '#') { while (i < k.length && k[i] !== '\n') i++; continue; }
    if (c === '"' || c === "'") {
      const uc = k.startsWith(c.repeat(3), i) ? c.repeat(3) : c;
      i += uc.length;
      while (i < k.length && !k.startsWith(uc, i) && (uc.length === 3 || k[i] !== '\n')) i += k[i] === '\\' ? 2 : 1;
      i += uc.length;
      continue;
    }
    m[i++] = 1;
  }
  return m;
}

function bozmalar(kod, dosya) {
  const py = extname(dosya) === '.py';
  const maske = py ? pyMaskesi(kod) : jsMaskesi(kod);
  const islecler = py ? ISLEC : JS_ISLEC;
  const kelimeler = py ? KELIME.py : KELIME.js;
  const bos = (j) => j < 0 || j >= kod.length || /\s/.test(kod[j]);
  const sonuc = [];
  let satir = 1;
  let satirBasi = 0;
  const ekle = (yer, eski, yeni, uzunluk = eski.length) => sonuc.push({ satir, sutun: yer - satirBasi + 1, eski, yeni, yer, uzunluk });
  for (let i = 0; i < kod.length; i++) {
    if (kod[i] === '\n') { satir++; satirBasi = i + 1; continue; }
    if (!maske[i]) continue;
    if (bos(i - 1) && !bos(i)) {
      let s = i;
      while (!bos(s)) s++;
      const simge = kod.slice(i, s);
      if (Object.hasOwn(islecler, simge)) { ekle(i, simge, islecler[simge]); i = s - 1; continue; }
    }
    if (/[\w$]/.test(kod[i]) && !(i > 0 && /[\w$]/.test(kod[i - 1]))) {
      const soz = /^[\w$]+/.exec(kod.slice(i, i + 200))[0];
      if (!/[.#]/.test(kod[i - 1] ?? '') && Object.hasOwn(kelimeler, soz)) ekle(i, soz, kelimeler[soz]);
      else if (py && soz === 'not' && !/\bis\s+$/.test(kod.slice(Math.max(0, i - 40), i)) && !/^not\s+in\b/.test(kod.slice(i, i + 60))) {
        ekle(i, 'not', '', 3 + /^[ \t]*/.exec(kod.slice(i + 3))[0].length);
      }
      i += soz.length - 1;
    }
  }
  return sonuc;
}

const oku = (y) => readFileSync(y, 'utf8');
const destekli = (y) => JS.has(extname(y)) || extname(y) === '.py';
const testMi = (y) => /(^|\/)(tests?|__tests__)\//.test(y) || /\.(test|spec)\.[^/.]+$/.test(y) || /(^|\/)test_[^/]*\.py$|_test\.py$/.test(y);

function git(kok, ...a) {
  const r = spawnSync('git', ['--literal-pathspecs', '-c', 'core.quotePath=false', ...a], { cwd: kok, encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Hata(`git: ${(r.stderr ?? '').trim() || r.error?.message}`);
  return r.stdout;
}

/** dosya -> degisen satirlar (null: hepsi). */
function degisenler(kok, taban) {
  const commit = git(kok, 'rev-parse', '--verify', '-q', '--end-of-options', `${taban}^{commit}`).trim();
  const sonuc = new Map();
  const p = git(kok, 'diff', '--name-status', '-z', '-M', '--relative', '--no-ext-diff', commit).split('\0');
  for (let i = 0; i + 1 < p.length;) {
    const tur = p[i++][0];
    const eski = p[i++];
    const yeni = tur === 'R' || tur === 'C' ? p[i++] : eski;
    if (tur === 'D') continue;
    const s = new Set();
    for (const h of git(kok, 'diff', '-U0', '-M', '--no-color', '--no-ext-diff', commit, '--', eski, yeni).matchAll(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm)) {
      for (let n = 0; n < Number(h[2] ?? 1); n++) s.add(Number(h[1]) + n);
    }
    sonuc.set(yeni, s);
  }
  for (const y of git(kok, 'ls-files', '-z', '-o', '--exclude-standard').split('\0').filter(Boolean)) sonuc.set(y, null);
  return sonuc;
}

function bul(kok, taban) {
  const d = degisenler(kok, taban);
  return [...d.keys()].filter((y) => destekli(y) && !testMi(y) && !/(^|\/)node_modules\//.test(y))
    .sort((a, b) => (a < b ? -1 : 1))
    .flatMap((y) => bozmalar(oku(join(kok, y)), y).filter((m) => d.get(y) === null || d.get(y).has(m.satir)).map((m) => ({ dosya: y, ...m })));
}

/** En cok N bozma: dosyalar sirayla dolasilir; cikti sirasi korunur. */
function sec(hepsi, n) {
  if (n === undefined || hepsi.length <= n) return hepsi;
  const dosyalar = [...Map.groupBy(hepsi, (m) => m.dosya).values()];
  const secilen = new Set();
  for (let tur = 0; secilen.size < n; tur++) for (const d of dosyalar) if (d[tur] && secilen.size < n) secilen.add(d[tur]);
  return hepsi.filter((m) => secilen.has(m));
}

function kopyala(kok) {
  const d = mkdtempSync(join(tmpdir(), 'mutant-'));
  cpSync(kok, d, { recursive: true, filter: (y) => !(resolve(y) !== resolve(kok) && ['.git', 'node_modules'].includes(basename(y)) && resolve(y, '..') === resolve(kok)) });
  if (existsSync(join(kok, 'node_modules'))) symlinkSync(join(resolve(kok), 'node_modules'), join(d, 'node_modules'), 'junction');
  return d;
}

function sil(d) {
  try { unlinkSync(join(d, 'node_modules')); } catch { /* baglanti yok */ }
  rmSync(d, { recursive: true, force: true, maxRetries: 40, retryDelay: 100 });
}

function oldur(c) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else try { process.kill(-c.pid, 'SIGKILL'); } catch { /* bitmis */ }
}

async function calistir(kok, komut, ms, bozma) {
  const d = kopyala(kok);
  try {
    if (bozma) {
      const y = join(d, bozma.dosya);
      const k = oku(y);
      writeFileSync(y, k.slice(0, bozma.yer) + bozma.yeni + k.slice(bozma.yer + bozma.uzunluk));
    }
    return await new Promise((coz) => {
      const c = spawn(komut, { cwd: d, shell: true, stdio: 'ignore', windowsHide: true, detached: process.platform !== 'win32' });
      let asim = false;
      const z = setTimeout(() => { asim = true; oldur(c); }, Math.max(1, ms));
      c.on('close', (kod) => { clearTimeout(z); coz({ kod, asim }); });
      c.on('error', () => { clearTimeout(z); coz({ kod: 1, asim }); });
    });
  } finally {
    sil(d);
  }
}

function secenekler(argv) {
  const s = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json' || a === '--listele') s[a.slice(2)] = true;
    else if (['--dosya', '--satirlar', '--kok', '--taban', '--komut', '--zaman-asimi', '--en-cok', '--butce'].includes(a)) {
      if (argv[i + 1] === undefined) throw new Hata(`${a} bir deger ister`);
      s[a.slice(2)] = argv[++i];
    } else throw new Hata(`bilinmeyen secenek: ${a}`);
  }
  for (const a of ['zaman-asimi', 'butce']) if (s[a] !== undefined && !(Number(s[a]) > 0 && Number.isFinite(Number(s[a])))) throw new Hata(`--${a} pozitif sayi olmali`);
  if (s['en-cok'] !== undefined && !(Number.isInteger(Number(s['en-cok'])) && Number(s['en-cok']) > 0)) throw new Hata('--en-cok pozitif tam sayi olmali');
  return s;
}

function aralik(metin) {
  if (metin === undefined) return () => true;
  const p = metin.split(',').map((x) => /^(\d+)(?:-(\d+))?$/.exec(x.trim()));
  if (p.some((x) => !x)) throw new Hata('--satirlar bicimi: 2-4,7');
  return (n) => p.some((x) => n >= Number(x[1]) && n <= Number(x[2] ?? x[1]));
}

const disa = ({ dosya, satir, sutun, eski, yeni }) => ({ dosya, satir, sutun, eski, yeni });
const bas = (s, v) => process.stdout.write((s.json ? JSON.stringify(v) : v.mutantlar.map((m) => `${m.dosya}:${m.satir} ${m.eski} -> ${m.yeni} ${m.sonuc ?? ''}`).join('\n')) + '\n');

async function ana() {
  const s = secenekler(process.argv.slice(2));
  const enCok = s['en-cok'] === undefined ? undefined : Number(s['en-cok']);
  if (s.dosya !== undefined) {
    if (!existsSync(s.dosya) || !statSync(s.dosya).isFile()) throw new Hata(`dosya yok: ${s.dosya}`);
    const icinde = aralik(s.satirlar);
    bas(s, { mutantlar: bozmalar(oku(s.dosya), s.dosya).filter((m) => icinde(m.satir)).map((m) => disa({ dosya: s.dosya, ...m })) });
    return 0;
  }
  if (s.kok === undefined || s.taban === undefined) throw new Hata('--dosya ya da --kok ve --taban gerekli');
  if (!existsSync(s.kok)) throw new Hata(`klasor yok: ${s.kok}`);
  const hepsi = bul(s.kok, s.taban);
  const secilen = sec(hepsi, enCok);
  if (s.listele) { bas(s, { mutantlar: secilen.map(disa) }); return 0; }
  if (s.komut === undefined) throw new Hata('--komut ya da --listele gerekli');
  const sinir = Number(s['zaman-asimi'] ?? 60) * 1000;
  const kalan = () => (s.butce === undefined ? Infinity : basladi + Number(s.butce) * 1000 - Date.now());
  const temiz = await calistir(s.kok, s.komut, sinir);
  if (temiz.asim || temiz.kod !== 0) throw new Hata('bozulmamis kodda komut kaliyor; once testleri gecirin');
  const mutantlar = [];
  for (const m of secilen) {
    const k = kalan();
    if (k <= 0) break;
    const r = await calistir(s.kok, s.komut, Math.min(sinir, k), m);
    if (r.asim && kalan() <= 0) break;
    mutantlar.push({ ...disa(m), sonuc: r.asim || r.kod !== 0 ? 'yakalandi' : 'kacti', ...(r.asim ? { zaman_asimi: true } : {}) });
  }
  const yakalanan = mutantlar.filter((m) => m.sonuc === 'yakalandi').length;
  bas(s, { mutantlar, ozet: { toplam: hepsi.length, yakalanan, kacan: mutantlar.length - yakalanan, denenmeyen: hepsi.length - mutantlar.length } });
  return 0;
}

ana().then((k) => { process.exitCode = k; }, (e) => { process.stderr.write(`mutant: ${e.message}\n`); process.exitCode = 2; });
