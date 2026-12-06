// Asama 41 kabul olcutu: sonradan hukum dort isaretten kendiliginden dolar (geri alma, kabul, yeniden acilma, bozulmadan durma);
// kullaniciya soru yok; oneri ajan basina sonradan tutma satiri verir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Defter } from '../src/defter.js';
import { geriAl } from '../src/geri.js';
import { isabetler, isabetSatiri, sonradanHesapla, SONRAKI_ESIK, type SonradanGirdi } from '../src/sonradan.js';

test('KABUL sonradan hukum: dort isaret ve oncelik sirasi (geri alma > kabul > eski yapi > yeniden acilma > bozulmama)', () => {
  const g = (id: number, durum: string, anahtar: string, ajan = 'a'): SonradanGirdi => ({ id, durum, anahtar, ajan });
  const isler = [g(1, 'gecti', 'x'), g(2, 'gecti', 'y'), g(3, 'gecti', 'z'), g(4, 'gecti', 'x'), g(5, 'kaldi', 'w', 'b'), g(6, 'gecti', 'v', 'b'), g(7, 'gecti', 'u')];
  const h = sonradanHesapla(isler, { geriAlinan: new Set([3]), onaylanan: new Map([[5, '2026-12-06T10:00']]) });
  assert.equal(h.get(1)!.hukum, 'kismen', 'ayni anahtar (x) is 4 olarak yeniden acildi');
  assert.equal(h.get(2)!.hukum, 'dogru', `ardindan ${SONRAKI_ESIK}+ is kapandi`);
  assert.equal(h.get(3)!.hukum, 'yanlis');
  assert.equal(h.get(4)!.hukum, 'dogru', 'ardindan tam esik kadar (3) is kapandi');
  assert.equal(h.get(6)!.hukum, 'bilinmiyor', 'ardindan tek is var');
  assert.equal(h.get(5)!.hukum, 'dogru', 'kullanici kabul etti');
  assert.equal(h.get(7)!.hukum, 'bilinmiyor', 'son is: henuz sinanmadi');
  assert.equal(sonradanHesapla(isler, { geriAlinan: new Set([5]), onaylanan: new Map([[5, 'z']]) }).get(5)!.hukum, 'yanlis', 'geri alma kabulden once gelir');
  assert.deepEqual(isabetler(isler, h), [{ ajan: 'a', dogru: 2, bilinen: 4 }]);
  assert.equal(isabetSatiri(isler, h, (l) => `T: ${l}`), 'T: a 2/4');
  assert.equal(isabetSatiri([], new Map(), (l) => l), '');
});

test('KABUL sonradan hukum gercek defterde: geri alinan is "yanlis", kabul edilen "dogru", hesap kapanmis isi degistirmez', async () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-sonradan-'));
  writeFileSync(join(kok, 'gecer.js'), 'process.exit(0);');
  const d = new Defter(kok);
  try {
    const ac = (soru: string) => d.isAc({ tur: 't', soru, beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node gecer.js', ajan: 'kilo', model: 'm' }).id;
    const a = ac('a.txt yaz');
    writeFileSync(join(kok, 'a.txt'), 'a');
    await d.hukumVer({ is_id: a });
    const b = ac('b yap');
    await d.hukumVer({ is_id: b });
    d.kararOnayla(b);
    assert.deepEqual(geriAl(kok, a).silinen, ['a.txt']);
    const h = d.sonradanHukumler();
    assert.equal(h.get(a)!.hukum, 'yanlis');
    assert.equal(h.get(b)!.hukum, 'dogru');
    assert.equal(d.rapor({ is_id: a }).is!.durum, 'gecti', 'kapanan is degismez');
  } finally {
    d.kapat();
  }
});
