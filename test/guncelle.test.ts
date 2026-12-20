// Asama 98 kabul olcutu: paket yeni surumu kendisi bulur, dogrular, dener ve yerine koyar; kullanimdaysa bekler, acilmazsa eskisine doner,
// yarida kesilirse kaldigi yonden surer; proje dosyalari yenilenir ama kullanicinin degistirdigi dosya korunur. Sahte GitHub (internet yok).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gdOku, gdYaz, gec, kilitAl, PARCALAR } from '../src/gecis.js';
import { geriDonusuHazirla, guncellemeBak, projeyiYenile } from '../src/guncelle.js';
import { kur } from '../src/kur.js';
import { pencereAc } from '../src/pencere.js';
import { dahaYeni, surumOku } from '../src/surum.js';

const WIN = { skip: process.platform !== 'win32' };
const GUN = 86_400_000;

/** Sahte paket: node.exe yerine yazi; surum her parcada yazar. */
function parcaYaz(kok: string, surum: string): void {
  mkdirSync(join(kok, 'node'), { recursive: true });
  mkdirSync(join(kok, 'app', 'dist', 'src'), { recursive: true });
  writeFileSync(join(kok, 'node', 'node.exe'), surum);
  writeFileSync(join(kok, 'app', 'package.json'), JSON.stringify({ version: surum }));
  for (const d of ['gecis.js', 'agac.js']) writeFileSync(join(kok, 'app', 'dist', 'src', d), surum);
  for (const p of PARCALAR.slice(2)) writeFileSync(join(kok, p), surum);
}
function paketKur(surum = '1.0.0'): string {
  const p = join(mkdtempSync(join(tmpdir(), 'mihenk-gun-')), 'Ömer (ev)');
  parcaYaz(p, surum);
  mkdirSync(join(p, 'opencode'));
  return p;
}
const surumler = (p: string): string[] => [...new Set([readFileSync(join(p, 'node', 'node.exe'), 'utf8'), surumOku(join(p, 'app')), ...PARCALAR.slice(2).map((x) => readFileSync(join(p, x), 'utf8'))])];
function yeniKoy(p: string, surum = '1.1.0'): void {
  parcaYaz(join(p, 'guncelleme', 'yeni'), surum);
  gdYaz(p, { ...gdOku(p), hazir: surum, yon: 'ileri' });
}

async function sahteGithub(surum: string, ozetBozuk = false) {
  const d = mkdtempSync(join(tmpdir(), 'mihenk-gun-zip-'));
  parcaYaz(join(d, `mihenk-${surum}`), surum);
  assert.equal(spawnSync(join(process.env.SystemRoot!, 'System32', 'tar.exe'), ['-a', '-cf', 'm.zip', `mihenk-${surum}`], { cwd: d }).status, 0);
  const zip = readFileSync(join(d, 'm.zip'));
  let port = 0;
  const istekler: string[] = [];
  const s = createServer((q, y) => {
    istekler.push(q.url!);
    if (q.url === '/repos/alikokmy/mihenk/releases/latest') {
      y.end(JSON.stringify({ tag_name: `v${surum}`, assets: [{ name: 'mihenk-windows.zip', size: zip.length, digest: `sha256:${createHash('sha256').update(ozetBozuk ? 'x' : zip).digest('hex')}`, browser_download_url: `http://127.0.0.1:${port}/zip` }] }));
    } else y.end(zip);
  });
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  port = (s.address() as { port: number }).port;
  return { api: `http://127.0.0.1:${port}`, istekler, kapat: () => s.close() };
}

test('surum karsilastirma: yalniz gercekten yeni olan', () => {
  assert.ok(dahaYeni('0.16.0', '0.15.2') && dahaYeni('0.10.0', '0.9.9') && dahaYeni('1.0.0', '0.99.9'));
  assert.ok(!dahaYeni('0.15.2', '0.15.2') && !dahaYeni('0.15.1', '0.15.2') && !dahaYeni('bozuk', '0.1.0') && !dahaYeni('', '0.1.0'));
});

test('KABUL yeni surum iner, denenir, hazirlanir; gecince butun parcalar yeni, onceki surum yedekte, OpenCode yerinde', WIN, async () => {
  const p = paketKur();
  const g = await sahteGithub('1.1.0');
  try {
    let denenen = '';
    assert.equal(await guncellemeBak({ paket: p, api: g.api, dene: async (y) => { denenen = surumOku(join(y, 'app')); return true; } }), 'hazir');
    assert.equal(denenen, '1.1.0');
    assert.deepEqual(surumler(p), ['1.0.0'], 'calisan surum degismedi');
    assert.ok(existsSync(join(p, 'guncelleme', 'arac', 'gecis.js')) && existsSync(join(p, 'guncelleme', 'arac', 'node.exe')));
    assert.ok(!readdirSync(join(p, 'guncelleme')).some((x) => /zip|ham|kilit/.test(x)), 'gecici dosya kalmadi');
    assert.equal(gec(p, () => true), 'gecildi');
    assert.deepEqual(surumler(p), ['1.1.0']);
    assert.ok(existsSync(join(p, 'opencode')));
    const d = gdOku(p);
    assert.equal(d.onceki, '1.0.0'); assert.equal(d.hazir, null); assert.equal(d.sonuc?.eski, '1.0.0');
    assert.equal(surumOku(join(p, 'guncelleme', 'onceki', 'app')), '1.0.0');
    assert.equal(gec(p, () => true), 'yok', 'ikinci kez bir sey yapmaz');
  } finally { g.kapat(); }
});

test('KABUL gunde en cok bir denetim; kapaliyken hic; ayni ya da eski surum ve istenmeyen surum inmez', WIN, async () => {
  const p = paketKur('1.1.0');
  const g = await sahteGithub('1.1.0');
  try {
    const s = { paket: p, api: g.api, dene: async () => true };
    assert.equal(await guncellemeBak({ ...s, simdi: GUN }), 'guncel');
    assert.equal(await guncellemeBak({ ...s, simdi: GUN + 1000 }), 'erken');
    assert.equal(g.istekler.length, 1);
    gdYaz(p, { kapali: true });
    assert.equal(await guncellemeBak(s), 'kapali');
    writeFileSync(join(p, 'app', 'package.json'), '{"version":"1.0.0"}');
    gdYaz(p, { istenmeyen: ['1.1.0'] });
    assert.equal(await guncellemeBak(s), 'guncel');
    assert.ok(!g.istekler.includes('/zip'));
  } finally { g.kapat(); }
});

test('KABUL bozuk dosya kurulmaz; internet yoksa sessiz ve sonra yinelenir; acilmayan surum bir daha inmez', WIN, async () => {
  const p = paketKur();
  const bozuk = await sahteGithub('1.1.0', true);
  try { assert.equal(await guncellemeBak({ paket: p, api: bozuk.api, dene: async () => true }), 'bozuk'); } finally { bozuk.kapat(); }
  assert.ok(!gdOku(p).hazir && !existsSync(join(p, 'guncelleme', 'yeni')) && !existsSync(join(p, 'guncelleme', 'indirilen.zip')));
  gdYaz(p, {});
  assert.equal(await guncellemeBak({ paket: p, api: 'http://127.0.0.1:1', dene: async () => true }), 'ag');
  assert.equal(gdOku(p).son_denetim, undefined, 'sonraki acilista yeniden sorulur');
  const g = await sahteGithub('1.1.0');
  try { assert.equal(await guncellemeBak({ paket: p, api: g.api, dene: async () => false }), 'bozuk'); } finally { g.kapat(); }
  assert.deepEqual(gdOku(p).istenmeyen, ['1.1.0']);
  assert.ok(!gdOku(p).hazir);
});

test('KABUL yerinde acilmayan surumde eskisine doner ve o surum istenmez', () => {
  const p = paketKur();
  yeniKoy(p);
  assert.equal(gec(p, (x) => { assert.deepEqual(surumler(x), ['1.1.0']); return false; }), 'olmadi');
  assert.deepEqual(surumler(p), ['1.0.0']);
  assert.deepEqual(gdOku(p).istenmeyen, ['1.1.0']);
  assert.equal(gdOku(p).sonuc?.durum, 'olmadi');
});

test('KABUL mihenk kullanimdayken (paketin node\'u calisiyor) hicbir sey degismez, kapaninca gecer', WIN, async () => {
  const p = paketKur();
  copyFileSync(process.execPath, join(p, 'node', 'node.exe'));
  yeniKoy(p);
  const c = spawn(join(p, 'node', 'node.exe'), ['-e', 'console.log(1);setTimeout(()=>{},60000)'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  await new Promise((ok) => c.stdout.once('data', ok));
  try {
    assert.equal(gec(p, () => true), 'mesgul');
    assert.equal(surumOku(join(p, 'app')), '1.0.0');
    assert.equal(gdOku(p).hazir, '1.1.0', 'sonraki firsata kalir');
  } finally { c.kill(); await new Promise((ok) => c.once('exit', ok)); }
  assert.equal(gec(p, () => true), 'gecildi');
  assert.deepEqual(surumler(p), ['1.1.0']);
});

test('KABUL gecis her adimda kesilebilir: yeniden calisinca yerlestirme tamamlanir, geri koyma da tamamlanir', () => {
  for (let adim = 0; adim <= PARCALAR.length * 2; adim++) {
    for (const yon of ['yerlestir', 'geri_koy'] as const) {
      const p = paketKur();
      yeniKoy(p);
      const g = join(p, 'guncelleme');
      mkdirSync(join(g, 'ara'));
      // adim kadar tasima yapilmis, sonra elektrik kesilmis.
      for (let i = 0; i < adim; i++) {
        const x = PARCALAR[Math.floor(i / 2)]!;
        if (i % 2 === 0) renameSync(join(p, x), join(g, 'ara', x)); else renameSync(join(g, 'yeni', x), join(p, x));
      }
      gdYaz(p, { ...gdOku(p), suren: yon });
      assert.equal(gec(p, () => true), yon === 'yerlestir' ? 'gecildi' : 'olmadi', `${yon} ${adim}`);
      assert.deepEqual(surumler(p), [yon === 'yerlestir' ? '1.1.0' : '1.0.0'], `${yon} ${adim}`);
      assert.equal(gdOku(p).suren, null);
    }
  }
});

test('KABUL onceki surume donus: kullanicinin biraktigi surum kendiliginden yeniden kurulmaz', () => {
  const p = paketKur();
  assert.equal(geriDonusuHazirla(p), false, 'onceki yokken');
  yeniKoy(p);
  gec(p, () => true);
  assert.equal(geriDonusuHazirla(p), true);
  assert.equal(gec(p, () => true), 'gecildi');
  assert.deepEqual(surumler(p), ['1.0.0']);
  assert.deepEqual(gdOku(p).istenmeyen, ['1.1.0']);
  assert.equal(gdOku(p).onceki, null);
});

test('kilit: yasayan sahip varken alinmaz; olen surecin kilidi devralinir', () => {
  const p = paketKur();
  const birak = kilitAl(p, 'k');
  assert.ok(birak);
  assert.equal(kilitAl(p, 'k'), null);
  birak();
  const olu = spawnSync(process.execPath, ['-e', 'console.log(process.pid)'], { encoding: 'utf8' }).stdout.trim();
  assert.ok(!existsSync(join(p, 'guncelleme', 'k')), 'birakilan kilit silinir');
  writeFileSync(join(p, 'guncelleme', 'k'), olu);
  assert.ok(kilitAl(p, 'k'));
});

test('KABUL proje baska surumle kurulmussa yenilenir; kullanicinin degistirdigi dosya korunur; ayni surumde dokunulmaz', () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-yenile-'));
  assert.equal(projeyiYenile(kok), null, 'kurulu olmayan projeye yazilmaz');
  assert.ok(!existsSync(join(kok, '.mihenk')));
  kur(kok, { esitle: true });
  assert.equal(projeyiYenile(kok), null, 'ayni surum');
  const kayitYolu = join(kok, '.mihenk', 'kurulum.json');
  const beceriler = readdirSync(join(kok, '.agents', 'skills'), { recursive: true }).map(String).filter((x) => x.endsWith('.md'));
  const [elle, eski, crlf] = beceriler.map((x) => join(kok, '.agents', 'skills', x));
  const asil = readFileSync(eski!, 'utf8');
  const k = JSON.parse(readFileSync(kayitYolu, 'utf8'));
  const goreli = (y: string): string => y.slice(kok.length + 1).replace(/\\/g, '/');
  k.mihenk_surumu = '0.0.1';
  const oz = (s: string): string => createHash('sha256').update(s).digest('hex');
  writeFileSync(elle!, 'benim yazdigim');
  writeFileSync(eski!, 'eski surumun metni\n'); k.dosyalar[goreli(eski!)].ozet = oz('eski surumun metni\n');
  writeFileSync(crlf!, 'a\r\nb\r\n'); k.dosyalar[goreli(crlf!)].ozet = oz('a\nb\n');
  writeFileSync(kayitYolu, JSON.stringify(k));
  writeFileSync(join(kok, 'AGENTS.md'), 'benim kuralim\n\n' + readFileSync(join(kok, 'AGENTS.md'), 'utf8'));
  const r = projeyiYenile(kok);
  assert.deepEqual(r?.korunan, [goreli(elle!)]);
  assert.equal(readFileSync(elle!, 'utf8'), 'benim yazdigim');
  assert.equal(readFileSync(eski!, 'utf8'), asil);
  assert.notEqual(readFileSync(crlf!, 'utf8'), 'a\r\nb\r\n', 'git satir sonu cevirmesi elle degisiklik sayilmaz');
  assert.match(readFileSync(join(kok, 'AGENTS.md'), 'utf8'), /^benim kuralim/);
  assert.equal(projeyiYenile(kok), null, 'bir kez');
});

test('KABUL pencere: surum gorunur, proje acilinca yenilenir ve soylenir; gecilecek surum yokken gecis reddedilir', async () => {
  process.env.MIHENK_VERI_DIZINI = mkdtempSync(join(tmpdir(), 'mihenk-gun-veri-'));
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-gun-proje-'));
  kur(kok, { esitle: true });
  const yol = join(kok, '.mihenk', 'kurulum.json');
  writeFileSync(yol, JSON.stringify({ ...JSON.parse(readFileSync(yol, 'utf8')), mihenk_surumu: '0.0.1' }));
  const p = await pencereAc(null);
  const api = async (y: string, g?: unknown): Promise<{ kod: number; veri: any }> => {
    const r = await fetch(`http://127.0.0.1:${p.port}${y}`, { method: g ? 'POST' : 'GET', headers: { 'x-mihenk-anahtar': p.anahtar }, ...(g ? { body: JSON.stringify(g) } : {}) });
    return { kod: r.status, veri: await r.json() };
  };
  try {
    const s = (await api('/api/surum')).veri;
    assert.equal(s.surum, surumOku()); assert.equal(s.paket, false, 'gelistirme kopyasi kendini guncellemez'); assert.equal(s.yenileme, null);
    assert.equal((await api('/api/surum', { eylem: 'gec' })).kod, 400);
    assert.equal((await api('/api/surum', { eylem: 'geri' })).kod, 400);
    await api('/api/proje', { kok });
    assert.equal((await api('/api/surum')).veri.yenileme.surum, surumOku());
    assert.equal(JSON.parse(readFileSync(yol, 'utf8')).mihenk_surumu, surumOku());
  } finally { await p.kapat(); delete process.env.MIHENK_VERI_DIZINI; }
});
