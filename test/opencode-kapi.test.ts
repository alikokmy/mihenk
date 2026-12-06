// Asama 50 kabul olcutu: kurulum OpenCode icin kapi eklentisini yazar; eklenti kabuk komutundan once kapi-bin'i cagirir ve kanitsiz
// commit'i reddeder (hata firlatir), baska komuta dokunmaz; Durum eklentiyi TAMAM gorur. (Gercek OpenCode 2.4.5 denemesi: SONUCLAR.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { doktor } from '../src/doktor.js';
import { kur } from '../src/kur.js';

test('KABUL OpenCode kapisi: kanitsiz commit reddedilir, baska komut gecer; Durum TAMAM', async () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-oc-kapi-'));
  const git = (...a: string[]) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: kok, encoding: 'utf8' });
  git('init', '-q');
  writeFileSync(join(kok, 'a.txt'), 'ilk\n');
  kur(kok, { araclar: ['opencode'] });
  git('add', '-A');
  git('commit', '-q', '-m', 'kurulum');
  const eklenti = join(kok, '.opencode', 'plugins', 'mihenk-kapi.js');
  assert.ok(existsSync(eklenti));
  assert.equal(doktor(kok).find((x) => x.kimlik === 'kanca_opencode')?.durum, 'tamam');
  const kancalar: Record<string, (e: unknown) => void> = {};
  const m = (await import(pathToFileURL(eklenti).href)) as { default: { id: string; setup(ctx: unknown): Promise<void> } };
  assert.equal(m.default.id, 'mihenk-kapi');
  await m.default.setup({ tool: { hook: async (ad: string, f: (e: unknown) => void) => { kancalar[ad] = f; } } });
  const once = kancalar['execute.before']!;
  writeFileSync(join(kok, 'a.txt'), 'ilk\nikinci\n');
  assert.doesNotThrow(() => once({ tool: 'shell', input: { command: 'git status' } }));
  assert.throws(() => once({ tool: 'shell', input: { command: 'git commit -am degisiklik' } }), /proje dosyasi degisti|commit/);
});
