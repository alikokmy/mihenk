// Kurulum izni (Asama 103; kullanici karari 2026-12-21): ajan bilgisayara program kurmaz, gerekiyorsa izin ister. Ajan yerine kucuk
// betikler kosar; kurulu programlar sahte bir okuyucudan gelir (gercek kurulum yapilmaz).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AjanTanimi } from '../src/ajanlar.js';
import { Defter } from '../src/defter.js';
import { listeDenetimi } from '../src/liste-denetim.js';
import { KURULUM_ISTEGI, KURULUM_YASAGI, kurulumaIzinVer, kurulumIzinleri, programAdi, yeniProgramlar } from '../src/kurulum.js';
import { isKimligi, listeyiYurut, type ListeIsi } from '../src/surucu.js';
import { PENCERE_SAYFASI } from '../src/pencere-sayfa.js';

const BETIKLER = mkdtempSync(join(tmpdir(), 'mihenk-kurulum-ajan-'));
const sahte = (ad: string, govde: string): AjanTanimi => {
  const yol = join(BETIKLER, `${ad}.mjs`);
  writeFileSync(yol, `import { appendFileSync, writeFileSync } from 'node:fs';
const istem = process.argv[2] ?? '';
appendFileSync('istemler.txt', istem + '\\n=====\\n');
${govde}
console.log(JSON.stringify({ metin: 'bitti' }));`);
  return {
    ad, istemci: new RegExp(`^${ad}$`), komutBul: () => ({ program: process.execPath, onEk: [yol] }), argumanlar: (istem) => [istem],
    kullanimOku: () => undefined, metinOku: (s) => (s && typeof s === 'object' && 'metin' in s ? String((s as { metin: unknown }).metin) : undefined),
  };
};

const AJANLAR: Record<string, AjanTanimi> = {
  // Izinsiz kurar: "kurdu.txt" sahte okuyucuya yeni program gosterir; isi de yapar.
  kuran: sahte('kuran', `writeFileSync('kurdu.txt', 'x'); writeFileSync('hedef.txt', 'tamam');`),
  // Izin yoksa istek yazar ve durur; izin varsa kurar ve isi yapar.
  isteyen: sahte('isteyen', `
if (istem.includes('kurulmasina izin verdi: Firefox')) { writeFileSync('kurdu.txt', 'x'); writeFileSync('hedef.txt', 'tamam'); }
else writeFileSync('.mihenk/kurulum-istegi.json', JSON.stringify({ programlar: ['Firefox'], neden: 'oyun Firefox da denenecek' }));`),
};

function proje(): string {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-kurulum-'));
  writeFileSync(join(kok, 'var.js'), "process.exit(require('node:fs').existsSync(process.argv[2]) ? 0 : 1);");
  return kok;
}
const okuyucu = (kok: string) => (): Set<string> => new Set(['google chrome', ...(existsSync(join(kok, 'kurdu.txt')) ? ['mozilla firefox x64 en-us'] : [])]);
const is = (ek: Partial<ListeIsi> = {}): ListeIsi => ({
  tur: 'test', soru: 'hedef.txt dosyasini olustur', beklenti: 'Dosya olusur.', yanlissa: 'Dosya yoktur.', dogrulama_komutu: 'node var.js hedef.txt', ...ek,
});
const kos = (kok: string, ajan: string) => listeyiYurut({
  kok, liste: { isler: [is()], ajan }, saklama: 'yok', ajanlar: AJANLAR, yaz: () => undefined, korunanDizinler: [], programlariOku: okuyucu(kok),
});
const istemler = (kok: string): string[] => (existsSync(join(kok, 'istemler.txt')) ? readFileSync(join(kok, 'istemler.txt'), 'utf8').split('\n=====\n').filter(Boolean) : []);

test('kurulum: program adi surum numarasindan ayiklanir; guncelleme yeni kurulum sayilmaz', () => {
  assert.equal(programAdi('Mozilla Firefox 162.0.1 (x64 en-US)'), 'mozilla firefox');
  assert.equal(programAdi('Antigravity 2.33.0'), programAdi('Antigravity 2.34.1'));
  assert.equal(programAdi('7-Zip 24.08 (x64)'), '7-zip');
  const once = new Set([programAdi('Antigravity 2.33.0'), 'google chrome']);
  assert.deepEqual(yeniProgramlar(once, new Set([programAdi('Antigravity 2.34.1'), 'google chrome'])), []);
  assert.deepEqual(yeniProgramlar(once, new Set([...once, 'microsoft edge beta'])), ['microsoft edge beta']);
  assert.deepEqual(yeniProgramlar(null, new Set(['x'])), [], 'okunamayan liste denetlenmez');
});

test('KABUL kurulum: izinsiz kurulan program isi GECERSIZ yapar; not program adini soyler; istem yasagi soyler', async () => {
  const kok = proje();
  const r = await kos(kok, 'kuran');
  const s = r.isler[0]!;
  assert.equal(s.gecersiz, true);
  assert.match(s.not, /izinsiz program kurdu \(mozilla firefox x64 en-us\)/);
  assert.notEqual(s.durum, 'gecti', 'dogrulama gecse de izinsiz kurulum gecemez');
  const ist = istemler(kok);
  assert.ok(ist.length >= 1);
  for (const x of ist) assert.ok(x.includes(KURULUM_YASAGI), 'her oturum kurulum yasagini alir');
  assert.ok(ist.some((x) => x.includes(KURULUM_ISTEGI)), 'is oturumu istek yolunu ogrenir');
  assert.match(readFileSync(join(kok, '.mihenk', 'surucu.jsonl'), 'utf8'), /"olay":"izinsiz_kurulum"/);
});

test('KABUL kurulum: istek yazan is acik kalir, izin gelene dek ajana verilmez; izin verilince yeniden verilir ve kurulum gecer', async () => {
  const kok = proje();
  // 1) Ajan istek yazar: is kapanmaz, not istegi soyler, liste uyarisi izin dugmesi verir.
  const r1 = await kos(kok, 'isteyen');
  assert.equal(r1.isler[0]!.durum, 'acik');
  assert.equal(r1.isler[0]!.gecersiz, false);
  assert.match(r1.isler[0]!.not, /kurulum izni bekliyor: Firefox \(oyun Firefox da denenecek\)/);
  assert.equal(existsSync(join(kok, '.mihenk', 'kurulum-istegi.json')), false, 'ajanin istek dosyasi surucuye alinir');
  const uyari = listeDenetimi(kok, [is()]).find((u) => u.kurulum);
  assert.equal(uyari?.kurulum, 'Firefox');
  assert.equal(uyari?.is, 1);
  assert.match(uyari!.uyari, /Firefox.*oyun Firefox da denenecek/);
  // 2) Izin yokken yeniden calistirma: ajan cagrilmaz, liste surer.
  const once = istemler(kok).length;
  const r2 = await kos(kok, 'isteyen');
  assert.equal(r2.isler[0]!.atlandi, true);
  assert.match(r2.isler[0]!.not, /kurulum izni bekliyor: Firefox/);
  assert.equal(istemler(kok).length, once, 'izin beklerken ajan cagrilmaz');
  // 3) Kullanici pencereden izin verir: is yeniden verilir, istem izni soyler, kurulum GECERSIZ yapmaz, is gecer.
  assert.deepEqual(kurulumaIzinVer(kok, 'Firefox'), ['Firefox']);
  assert.deepEqual(kurulumIzinleri(kok), ['Firefox']);
  assert.equal(listeDenetimi(kok, [is()]).some((u) => u.kurulum), false, 'izin verilince uyari kalkar');
  const r3 = await kos(kok, 'isteyen');
  assert.equal(r3.isler[0]!.durum, 'gecti');
  assert.equal(r3.isler[0]!.gecersiz, false);
  assert.ok(istemler(kok).at(-1)!.includes('kurulmasina izin verdi: Firefox'));
  const kimlik = isKimligi(is());
  const d = new Defter(kok);
  const kayit = d.etiketleBul(kimlik);
  assert.ok(kayit);
  assert.match(JSON.stringify(d.rapor({ is_id: kayit.id })), /izinle kuruldu: mozilla firefox x64 en-us/);
  d.kapat();
});

test('kurulum: pencerenin liste uyarisinda "kurulmasina izin ver" dugmesi var', () => {
  assert.match(PENCERE_SAYFASI, /'data-kurulum-izni': x\.kurulum/);
  assert.match(PENCERE_SAYFASI, /api\('\/api\/kurulum-izni', \{ program \}\)/);
});
