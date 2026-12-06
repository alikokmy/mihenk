// Asama 45 kabul olcutu (metamorfik D21 "unut halkasi" ve KP7 disk tabani): gunlukler ust sinirla doner, diskte iki sinirdan fazla yer
// tutmaz; disk tabaninin altinda surucu once ciktilari temizler, yetmezse yeni is acmadan temiz durur ve nedeni yazar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sinirliEkle } from '../src/sinirli-gunluk.js';
import { DISK_TABANI, listeyiYurut } from '../src/surucu.js';

test('KABUL gunluk sinirda doner: dosya sinirin altinda, eski parca .1, son satir yeni dosyada', () => {
  const yol = join(mkdtempSync(join(tmpdir(), 'mihenk-buyume-')), 'log.jsonl');
  for (let i = 0; i < 40; i++) sinirliEkle(yol, `${String(i).padStart(3, '0')} ${'x'.repeat(95)}\n`, 1000);
  assert.ok(statSync(yol).size <= 1000, 'yeni dosya sinirin altinda');
  assert.ok(statSync(`${yol}.1`).size <= 1000, 'tek eski parca, o da sinirin altinda');
  assert.match(readFileSync(yol, 'utf8').trim().split('\n').at(-1)!, /^039 /);
  assert.equal(existsSync(`${yol}.2`), false);
});

test('KABUL disk tabani: bos alan tabanin altinda kalirsa liste is acmadan durur ve nedeni yazilir; yeterliyse durmaz', async () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-disk-'));
  const satirlar: string[] = [];
  const liste = { isler: [{ tur: 'ozellik', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node -v', ajan: 'yok' }] };
  let olcum = 0;
  const r = await listeyiYurut({ kok, liste, saklama: 'yok', ajanlar: {}, korunanDizinler: [], yaz: (s) => satirlar.push(s), diskBos: () => { olcum++; return 10 * 1048576; } });
  assert.match(r.durdu ?? '', /diskte yer kalmadi \(10 MB bos/);
  assert.equal(r.isler.length, 0, 'yeni is acilmadi');
  assert.equal(olcum, 2, 'once olcer, ciktilari temizleyip yeniden olcer');
  assert.match(satirlar.join('\n'), /diskte yer kalmadı/);
  const r2 = await listeyiYurut({ kok, liste, saklama: 'yok', ajanlar: {}, korunanDizinler: [], yaz: () => {}, diskBos: () => DISK_TABANI * 2 });
  assert.equal(r2.durdu, undefined);
});
