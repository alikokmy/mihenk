// Yolunda ASCII disi harf olan projede (C:\Users\Ömer) silme, kopyalama ve kaldirma calisir (2026-12-19: Node 24.13'te rmSync recursive
// sessizce hicbir sey yapmiyor, cpSync sureci cokertiyordu).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agacKopyala, agacSil } from '../src/agac.js';
import { Defter } from '../src/defter.js';
import { kaldir } from '../src/kaldir.js';
import { kur } from '../src/kur.js';

const AD = 'mihenk-Ömer işleri ğüşıçİ-';
test('KABUL agac: ASCII disi yolda kopyalar ve siler; bagin hedefine inmez; olmayan yol sorun degil', () => {
  const k = mkdtempSync(join(tmpdir(), AD));
  mkdirSync(join(k, 'a', 'ç'), { recursive: true }); mkdirSync(join(k, 'hedef'));
  writeFileSync(join(k, 'a', 'ç', 'ş.txt'), 'x'); writeFileSync(join(k, 'hedef', 'kalir.txt'), 'x');
  symlinkSync(join(k, 'hedef'), join(k, 'a', 'bag'), 'junction');
  agacKopyala(join(k, 'a'), join(k, 'b'));
  assert.equal(readFileSync(join(k, 'b', 'ç', 'ş.txt'), 'utf8'), 'x');
  agacSil(join(k, 'a')); agacSil(join(k, 'yok'));
  assert.deepEqual(readdirSync(k).sort(), ['b', 'hedef']);
  assert.ok(existsSync(join(k, 'hedef', 'kalir.txt')));
  agacSil(k);
  assert.equal(existsSync(k), false);
});

test('KABUL Turkce harfli klasorde kur ve kaldir: cokmez, iz birakmaz, defter arsive tasinir', () => {
  const k = mkdtempSync(join(tmpdir(), AD));
  const arsivDizini = mkdtempSync(join(tmpdir(), AD));
  kur(k, { araclar: ['claude'] });
  new Defter(k).kapat();
  const s = kaldir(k, { arsivDizini });
  assert.deepEqual(readdirSync(k), [], JSON.stringify(s));
  assert.ok(existsSync(join(arsivDizini, readdirSync(arsivDizini)[0]!, 'defter.db')));
  agacSil(k); agacSil(arsivDizini);
});

test('KABUL kaynakta rmSync ya da cpSync yok: hepsi agac.ts uzerinden (2026-12-20: tek dosya silen rmSync de sessizce silmiyor)', () => {
  const src = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');
  for (const d of readdirSync(src).filter((x) => x !== 'sabitler.ts')) assert.doesNotMatch(readFileSync(join(src, d), 'utf8'), /\b(rmSync|cpSync)\(/, d);
});
