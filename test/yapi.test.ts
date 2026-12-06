// Asama 43 kabul olcutu (metamorfik D23 "kanit ayni yapidan gelir"): her is mihenk surumunu ve hukum yapisini tasir; eski yapidan isler
// oneri ve sampiyon olcumune girmez, sonradan hukumleri "eskidi" olur ve sayilari soylenir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Defter, HUKUM_YAPISI, MIHENK_SURUMU } from '../src/defter.js';

test('KABUL yapi: yeni is surum ve yapi tasir; eski yapidan is olcume girmez ve "eskidi" olur', async () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-yapi-'));
  writeFileSync(join(kok, 'gecer.js'), 'process.exit(0);');
  const G = { tur: 't', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node gecer.js', ajan: 'kilo', model: 'm' };
  const d1 = new Defter(kok);
  const eski = d1.isAc({ ...G, soru: 'eski is' }).id;
  d1.kapat();
  // Eski surumun acik birakdigi is: yapisi bir eksik (kapanan is degismez; yapi acikken yazilir).
  const db = new DatabaseSync(join(kok, '.mihenk', 'defter.db'));
  db.prepare('UPDATE isler SET hukum_yapisi = ?, mihenk_surumu = ? WHERE id = ?').run(HUKUM_YAPISI - 1, '0.0.1', eski);
  db.close();
  const d = new Defter(kok);
  try {
    await d.hukumVer({ is_id: eski });
    const yeni = d.isAc({ ...G, soru: 'yeni is' }).id;
    await d.hukumVer({ is_id: yeni });
    assert.match(MIHENK_SURUMU, /^\d+\.\d+\.\d+$/);
    assert.deepEqual([...d.eskiYapiIsleri()], [eski]);
    assert.deepEqual(d.olcumler().map((o) => o.id), [yeni], 'eski yapidan is oneriye girmez');
    assert.equal(d.sonradanHukumler().get(eski)!.hukum, 'eskidi');
    assert.notEqual(d.sonradanHukumler().get(yeni)!.hukum, 'eskidi');
  } finally {
    d.kapat();
  }
});
