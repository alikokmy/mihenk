// Antigravity kapisi (dis deneme raporu, 2026-12-06; bicim Antigravity'nin resmi belgesinden: antigravity.google/docs/hooks ve
// build-plugins): kurulum eklenti kokune .agents/plugins/mihenk/hooks.json yazar (ustte kanca adi; SessionStart ve Stop duz dizi,
// PreToolUse matcher gruplu). Kapi Antigravity girdisini (conversationId, toolCall.name, toolCall.args.CommandLine) okur ve onun
// bicimiyle yanit verir: kanitsiz commit {"decision":"deny"}, kanitsiz bitis {"decision":"continue"}; kullanici iptal ettiyse ya da
// arac hata verdiyse bitis engellenmez. Durum ekrani kancayi TAMAM gorur; kaldirma temizler. (Gercek Antigravity'de denenmedi.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { doktor } from '../src/doktor.js';
import { kaldir } from '../src/kaldir.js';
import { kur } from '../src/kur.js';

test('KABUL Antigravity kapisi: kanca dosyasi belgedeki bicimde; kanitsiz commit ve bitis Antigravity bicimiyle reddedilir', () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-agy-kapi-'));
  const git = (...a: string[]) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: kok, encoding: 'utf8' });
  git('init', '-q');
  writeFileSync(join(kok, 'a.txt'), 'ilk\n');
  kur(kok, { araclar: ['antigravity'] });
  git('add', '-A');
  git('commit', '-q', '-m', 'kurulum');

  const dosya = join(kok, '.agents', 'plugins', 'mihenk', 'hooks.json');
  const kancalar = JSON.parse(readFileSync(dosya, 'utf8'))['mihenk-kapi'];
  assert.ok(kancalar, 'ustte kanca adi');
  assert.equal(kancalar.SessionStart[0].type, 'command');
  assert.equal(kancalar.Stop[0].type, 'command');
  assert.equal(kancalar.PreToolUse[0].matcher, '*');
  assert.equal(kancalar.PreToolUse[0].hooks[0].type, 'command');
  assert.equal(doktor(kok).find((x) => x.kimlik === 'kanca_antigravity')?.durum, 'tamam');

  // Kanca komutu, Antigravity'nin yaptigi gibi kabukta ve eklenti klasorunde kosulur; girdi stdin'den.
  const kos = (komut: string, girdi: unknown): Record<string, any> => {
    const r = spawnSync(komut, { shell: true, cwd: join(kok, '.agents', 'plugins', 'mihenk'), input: JSON.stringify(girdi), encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim() ? JSON.parse(r.stdout) : {};
  };
  const ortak = { conversationId: 'agy-1', workspacePaths: [kok], cwd: kok };
  assert.deepEqual(kos(kancalar.SessionStart[0].command, { ...ortak, hookEventName: 'SessionStart' }), {});
  writeFileSync(join(kok, 'a.txt'), 'ilk\nikinci\n');
  const once = kancalar.PreToolUse[0].hooks[0].command as string;
  const arac = (komut: string) => kos(once, { ...ortak, hookEventName: 'PreToolUse', toolCall: { id: 't1', name: 'run_command', args: { CommandLine: komut } } });
  assert.notEqual(arac('git status').decision, 'deny');
  const red = arac('git commit -am degisiklik');
  assert.equal(red.decision, 'deny');
  assert.match(red.reason, /commit engellendi/);
  const bitir = (ek: Record<string, unknown>) => kos(kancalar.Stop[0].command, { ...ortak, hookEventName: 'Stop', fullyIdle: true, continuationActive: false, ...ek });
  const devam = bitir({ terminationReason: 'NO_TOOL_CALL' });
  assert.equal(devam.decision, 'continue');
  assert.match(devam.reason, /is bitmis sayilmadi/);
  assert.notEqual(bitir({ terminationReason: 'USER_CANCELED' }).decision, 'continue', 'kullanici iptali engellenmez');
  assert.notEqual(bitir({ terminationReason: 'ERROR' }).decision, 'continue', 'arac hatasi engellenmez');
  // Kapi kaydi oturumu Antigravity'nin conversationId'siyle tutar.
  assert.match(readFileSync(join(kok, '.mihenk', 'kapi.jsonl'), 'utf8'), /"oturum":"agy-1"/);

  kaldir(kok);
  assert.ok(!existsSync(dosya), 'kaldirma kanca dosyasini siler');
});

test('ikinci kurulum (esitleme) .gitignore\'daki .mihenk/ satirini geri almaz', () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-agy-yoksay-'));
  kur(kok, { araclar: ['antigravity'] });
  assert.match(readFileSync(join(kok, '.gitignore'), 'utf8'), /^\.mihenk\/$/m);
  const ikinci = kur(kok, { araclar: ['antigravity'], esitle: true });
  assert.ok(!(ikinci.geri_alinan ?? []).includes('.gitignore'), (ikinci.geri_alinan ?? []).join(','));
  assert.match(readFileSync(join(kok, '.gitignore'), 'utf8'), /^\.mihenk\/$/m);
});
