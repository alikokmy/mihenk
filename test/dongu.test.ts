// Kullanici dongude en az (kullanici karari 2026-12-06; IS_PLANI "Ilke 3"): son kullanici yalniz geri alinamaz adimda (kaldirma, geri alma)
// ve kurulumda bir kez onay verir. Liste calistirma, gonderim, supheli is gibi otomatik adimlar onay sormaz. Yeni bir onay adimi eklemek
// bu listeyi degistirmeyi gerektirir; o degisiklik kullanici onayiyla yapilir (AGENTS.md "Kullanici dongude en az").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PENCERE_SAYFASI } from '../src/pencere-sayfa.js';

const KAYNAK = join(import.meta.dirname, '..', '..', 'src');
const IZINLI_ONAYLAR = ['geri-al-eminim', 'kaldir-eminim'];

test('KABUL dongu: pencerede yalniz izinli onay adimlari var; tarayici onay kutusu (confirm / prompt) yok', () => {
  const onaylar = [...new Set([...PENCERE_SAYFASI.matchAll(/'data-eylem': '([a-z-]*eminim)'/g)].map((m) => m[1]!))].sort();
  assert.deepEqual(onaylar, IZINLI_ONAYLAR, 'yeni onay adimi: kullanici onayi olmadan eklenmez');
  assert.doesNotMatch(PENCERE_SAYFASI, /\b(confirm|prompt)\(/);
});

test('KABUL dongu: liste calistirma komut satirinda da soru sormaz', () => {
  const cli = readFileSync(join(KAYNAK, 'cli.ts'), 'utf8');
  assert.doesNotMatch(cli, /readline|\.question\(/, 'mihenk sur kullaniciyi beklemez; ayarlar pencereden ya da listeden gelir');
});
