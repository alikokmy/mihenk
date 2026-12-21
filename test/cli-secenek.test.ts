// Asama 104: komut satiri tanimadigi secenegi yok saymaz, hicbir is yapmadan hata verir.
// 2026-12-21: "kur --kok izlek" --kok'u yok sayip mihenk'i bulunulan klasore (mihenk deposunun kendisine) kurdu.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KOMUT_SECENEKLERI, secenekHatasi } from '../src/cli-secenek.js';

const BURASI = dirname(fileURLToPath(import.meta.url));
const CLI = join(BURASI, '..', 'src', 'cli.js');

test('secenek denetimi: bilinmeyen secenek, eksik deger ve fazla arguman hata; bilinenler gecer', () => {
  assert.match(secenekHatasi('kur', ['--kok', 'E:/izlek']) ?? '', /--kok/);
  assert.match(secenekHatasi('kur', ['E:/izlek']) ?? '', /E:\/izlek/);
  assert.match(secenekHatasi('kur', ['--hedef']) ?? '', /--hedef/);
  assert.match(secenekHatasi('kur', ['--hedef', '--arac', 'claude']) ?? '', /--hedef/);
  assert.match(secenekHatasi('kaldir', ['--hedf', 'x']) ?? '', /--hedf/);
  assert.equal(secenekHatasi('kur', ['--hedef', 'x', '--arac', 'claude']), null);
  assert.equal(secenekHatasi('sur', ['--hedef', 'x', '--deneme', '3', '--uyanik-tut']), null);
  assert.equal(secenekHatasi('kaldir', ['--hedef', 'x', '--deneme', '--defter-dahil']), null);
  assert.equal(secenekHatasi('geri-al', ['5', '--deneme']), null);
  assert.equal(secenekHatasi('ayar', ['dil', 'en']), null, 'ayar kendi ayristiricisiyla denetlenir');
  assert.equal(secenekHatasi(undefined, []), null);
});

test('KABUL "kur --kok <klasor>" hata verir ve bulunulan klasore hicbir sey yazmaz', () => {
  const bulunulan = mkdtempSync(join(tmpdir(), 'mihenk-cs-'));
  for (const argumanlar of [['--kok', join(bulunulan, 'baska')], [join(bulunulan, 'baska')], ['--hedef']]) {
    const r = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', CLI, 'kur', ...argumanlar], { cwd: bulunulan, encoding: 'utf8' });
    assert.equal(r.status, 2, `${argumanlar.join(' ')}: ${r.stdout}${r.stderr}`);
    assert.deepEqual(readdirSync(bulunulan), [], `${argumanlar.join(' ')} bir sey yazdi`);
  }
});

test('cli.ts\'te okunan her secenek tabloda bir komutta tanimli', () => {
  const kaynak = readFileSync(join(BURASI, '..', '..', 'src', 'cli.ts'), 'utf8');
  const okunan = new Set([...kaynak.matchAll(/(?:secenek|sayi|oran|includes)\('(--[a-z-]+)'/g)].map((m) => m[1]!));
  okunan.delete('--help');
  const tanimli = new Set(Object.values(KOMUT_SECENEKLERI).flatMap((k) => [...k.deger, ...k.bayrak]));
  const eksik = [...okunan].filter((s) => !tanimli.has(s));
  assert.deepEqual(eksik, [], 'tabloya eklenmemis secenek');
  assert.ok(okunan.size >= 20, `yalniz ${okunan.size} secenek bulundu; desen bozulmus olabilir`);
});
