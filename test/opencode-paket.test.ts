// Asama 49 kabul olcutu: OpenCode'lu paket "opencode" klasorunu (program + lisans) tasir, adi "mihenk-opencode-..." olur, KURULUM.txt
// soyler; paketin icinden calisan mihenk OpenCode'u PATH'te ve kullanici klasorunde yokken paketin yanindan bulur (Asama 47'nin dorduncu yeri).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { paketle } from '../src/paketle.js';

test('KABUL OpenCode\'lu paket: klasor, ad, KURULUM notu; paketteki mihenk OpenCode\'u paketin yanindan bulur', { timeout: 300_000 }, () => {
  const oc = mkdtempSync(join(tmpdir(), 'mihenk-oc-kaynak-'));
  writeFileSync(join(oc, 'opencode.exe'), 'sahte');
  writeFileSync(join(oc, 'LICENSE'), 'MIT License');
  const cikis = mkdtempSync(join(tmpdir(), 'mihenk-oc-paket-'));
  const p = paketle(cikis, { zip: false, opencode: oc });
  assert.match(basename(p.klasor), /^mihenk-opencode-\d+\.\d+\.\d+-/);
  assert.ok(existsSync(join(p.klasor, 'opencode', 'opencode.exe')));
  assert.equal(readFileSync(join(p.klasor, 'opencode', 'LICENSE'), 'utf8'), 'MIT License');
  assert.match(readFileSync(join(p.klasor, 'KURULUM.txt'), 'utf8'), /OpenCode da bu pakette/);
  if (existsSync(join(process.execPath, '..', 'node_modules', 'npm'))) assert.ok(existsSync(join(p.klasor, 'node', 'npm.cmd')) && existsSync(join(p.klasor, 'node', 'node_modules', 'npm', 'bin', 'npm-cli.js')), 'npm pakette');
  const bos = mkdtempSync(join(tmpdir(), 'mihenk-oc-bosyerel-'));
  mkdirSync(join(bos, 'yol'));
  const node = join(p.klasor, 'node', process.platform === 'win32' ? 'node.exe' : 'node');
  const modul = 'file:///' + join(p.klasor, 'app', 'dist', 'src', 'ajanlar.js').split('\\').join('/');
  const betik = 'import(' + JSON.stringify(modul) + ').then((a) => console.log(JSON.stringify(a.OPENCODE.komutBul())))';
  const r = spawnSync(node, ['--input-type=module', '-e', betik], { encoding: 'utf8', env: { ...process.env, PATH: join(bos, 'yol'), LOCALAPPDATA: bos } });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout.trim()).program, join(p.klasor, 'opencode', 'opencode.exe'));
});

test('KABUL (Asama 49 bulgusu) calisan Node\'un klasoru PATH\'te yoksa basa eklenir; varsa ikinci kez eklenmez', async () => {
  const { nodeYolunuEkle } = await import('../src/node-yolu.js');
  const { delimiter, join: j } = await import('node:path');
  const node = j('C:', 'paket', 'node', 'node.exe');
  const env: NodeJS.ProcessEnv = { Path: ['C:\Windows\System32'].join(delimiter) };
  nodeYolunuEkle(env, node);
  assert.equal(env.Path!.split(delimiter)[0], j('C:', 'paket', 'node'));
  const once = env.Path;
  nodeYolunuEkle(env, node);
  assert.equal(env.Path, once);
  assert.equal(env.PATH, undefined, 'var olan anahtar (Path) kullanilir, ikinci PATH acilmaz');
});
