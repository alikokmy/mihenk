// Asama 48 kabul olcutu: arac yoksa pencere OpenCode'u onerir; tek tikla son surumu indirir, SHA-256'yi surumun ozetiyle dogrular,
// Windows tar'iyla kullanici klasorune acar. Ozet uymazsa dosya silinir ve kurulmaz. Sahte GitHub sunucusuyla (internet yok).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { opencodeKur, opencodeZipAdi, type OpencodeKurDurumu } from '../src/opencode-kur.js';
import { pencereAc } from '../src/pencere.js';

const WIN = process.platform === 'win32';

async function sahteGithub(ozetBozuk = false): Promise<{ api: string; kapat: () => void }> {
  const dizin = mkdtempSync(join(tmpdir(), 'mihenk-oc-zip-'));
  writeFileSync(join(dizin, 'opencode.exe'), 'sahte opencode');
  const zip = join(dizin, 'oc.zip');
  const r = spawnSync(join(process.env.SystemRoot ?? 'C:\Windows', 'System32', 'tar.exe'), ['-a', '-cf', zip, 'opencode.exe'], { cwd: dizin });
  assert.equal(r.status, 0, 'test zip uretildi');
  const icerik = readFileSync(zip);
  const ozet = createHash('sha256').update(ozetBozuk ? Buffer.from('baska') : icerik).digest('hex');
  let port = 0;
  const s: Server = createServer((q, y) => {
    if (q.url === '/repos/anomalyco/opencode/releases/latest') {
      y.writeHead(200, { 'content-type': 'application/json' });
      y.end(JSON.stringify({ tag_name: 'v9.9.9', assets: [{ name: opencodeZipAdi(), size: icerik.length, digest: `sha256:${ozet}`, browser_download_url: `http://127.0.0.1:${port}/dl` }] }));
    } else if (q.url === '/dl') { y.writeHead(200); y.end(icerik); } else { y.writeHead(404); y.end(); }
  });
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  port = (s.address() as { port: number }).port;
  return { api: `http://127.0.0.1:${port}`, kapat: () => s.close() };
}

test('KABUL opencode kurulumu: indirir, ozeti dogrular, acar; ilerleme bildirilir; zip kalmaz', { skip: !WIN }, async () => {
  const g = await sahteGithub();
  const hedef = join(mkdtempSync(join(tmpdir(), 'mihenk-oc-hedef-')), 'opencode');
  const durumlar: OpencodeKurDurumu['durum'][] = [];
  try {
    const r = await opencodeKur({ api: g.api, hedef, surumDenetle: false, ilerleme: (d) => durumlar.push(d.durum) });
    assert.equal(r.surum, '9.9.9');
    assert.equal(readFileSync(join(hedef, 'opencode.exe'), 'utf8'), 'sahte opencode');
    assert.deepEqual([...new Set(durumlar)], ['indiriliyor', 'aciliyor', 'tamam']);
    assert.deepEqual(readdirSync(join(hedef, '..')), ['opencode'], 'indirilen zip ve gecici klasor silindi');
  } finally {
    g.kapat();
  }
});

test('KABUL opencode kurulumu: ozet uymazsa kurulmaz, dosya silinir, duz dille hata', { skip: !WIN }, async () => {
  const g = await sahteGithub(true);
  const hedef = join(mkdtempSync(join(tmpdir(), 'mihenk-oc-bozuk-')), 'opencode');
  try {
    await assert.rejects(opencodeKur({ api: g.api, hedef, surumDenetle: false }), /dogrulanamadi \(SHA-256 uymuyor\)/);
    assert.equal(existsSync(hedef), false);
    assert.deepEqual(readdirSync(join(hedef, '..')), []);
  } finally {
    g.kapat();
  }
});

test('KABUL pencere: arac yoksa "arac_var" false ve tek tikla kurulum sonunda "tamam"; arac varsa true', { skip: !WIN }, async () => {
  const g = await sahteGithub();
  const hedef = join(mkdtempSync(join(tmpdir(), 'mihenk-oc-pencere-')), 'opencode');
  const p = await pencereAc(null, { ajanlar: {}, opencodeApi: g.api, opencodeHedef: hedef, opencodeSurumDenetle: false });
  const api = async (yol: string, govde?: unknown) => (await fetch(`http://127.0.0.1:${p.port}${yol}`, {
    method: govde === undefined ? 'GET' : 'POST', headers: { 'x-mihenk-anahtar': p.anahtar, 'content-type': 'application/json' }, body: govde === undefined ? undefined : JSON.stringify(govde),
  })).json() as Promise<any>;
  try {
    assert.equal((await api('/api/durum')).arac_var, false);
    await api('/api/opencode-kur', {});
    let d: any;
    for (let i = 0; i < 50; i++) { d = await api('/api/opencode-kur'); if (d.durum === 'tamam' || d.durum === 'hata') break; await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(d.durum, 'tamam', JSON.stringify(d));
    assert.ok(existsSync(join(hedef, 'opencode.exe')));
  } finally {
    await p.kapat();
    g.kapat();
  }
  const p2 = await pencereAc(null, { ajanlar: { var: { ad: 'var', komutBul: () => ({ program: 'x', onEk: [] }) } as any } });
  try {
    const r = await (await fetch(`http://127.0.0.1:${p2.port}/api/durum`, { headers: { 'x-mihenk-anahtar': p2.anahtar } })).json() as any;
    assert.equal(r.arac_var, true);
  } finally {
    await p2.kapat();
  }
});
