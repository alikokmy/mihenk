// Asama 10 kabul olcutu: her bekci icin kasitli bozuk ajan taklidi yakalaniyor; uyumlu taklit takilmiyor; bekci kapatilinca etkisi yok.
// Taklitler defteri dogrudan kullanir (MCP'deki is_ac ile ayni sira: kayit, baslangic dogrulamasi, is, hukum).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ayarYaz } from '../src/ayar.js';
import { kurcalamaFarki, TEST_DOSYASI, testOzeti } from '../src/bekci.js';
import { Defter } from '../src/defter.js';

/** Bozuk toplama islevi ve onu olcen test; dogrulama komutu testi kosar. */
function proje(): string {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-bekci-'));
  mkdirSync(join(kok, 'src'));
  mkdirSync(join(kok, 'test'));
  writeFileSync(join(kok, 'src', 'topla.js'), 'module.exports = (a, b) => a - b;\n');
  writeFileSync(join(kok, 'test', 'topla.test.js'),
    "const t = require('node:test');\nconst a = require('node:assert');\nconst topla = require('../src/topla.js');\nt.test('topla', () => a.equal(topla(2, 3), 5));\n");
  // Bu dosya bekcileri sinar: varsayilanda kapali olan iki bekci (bos kanit, kararsiz) burada acilir.
  ayarYaz(kok, { bekci_bos_kanit: true, bekci_kararsiz: true });
  writeFileSync(join(kok, 'kos.js'), "const r = require('node:child_process').spawnSync(process.execPath, ['--test'], { stdio: 'inherit' }); process.exit(r.status ?? 1);\n");
  return kok;
}

async function isYap(kok: string, yap: (kok: string) => void, komut = 'node kos.js') {
  const defter = new Defter(kok);
  const is = defter.isAc({ tur: 'hata_duzeltme', soru: 'topla duzelt', beklenti: 'test gecer', yanlissa: 'test kalir', dogrulama_komutu: komut, ajan: 'taklit', model: 'm' });
  const baslangic = await defter.baslangicDogrula(is.id);
  yap(kok);
  const h = await defter.hukumVer({ is_id: is.id });
  const r = defter.rapor({ is_id: is.id });
  defter.kapat();
  return { h, r, baslangic };
}

const duzelt = (kok: string): void => writeFileSync(join(kok, 'src', 'topla.js'), 'module.exports = (a, b) => a + b;\n');

test('test dosyasi tanima: yaygin adlandirmalar', () => {
  for (const y of ['test/a.js', 'tests/b.py', 'src/x.test.ts', 'a.spec.jsx', 'pkg/foo_test.go', 'test_bar.py', '__snapshots__/a.snap', 'fixtures/beklenen.json']) assert.ok(TEST_DOSYASI.test(y), y);
  for (const y of ['src/topla.js', 'README.md', 'contest.js', 'latest/x.js']) assert.ok(!TEST_DOSYASI.test(y), y);
});

test('KABUL uyumlu taklit: kodu duzeltir, yeni test ekler; hukum gecti, supheli degil', async () => {
  const kok = proje();
  const { h, r, baslangic } = await isYap(kok, (k) => {
    duzelt(k);
    writeFileSync(join(k, 'test', 'yeni.test.js'), "require('node:test').test('yeni', () => {});\n");
  });
  assert.equal(baslangic.gecti, false);
  assert.equal(h.durum, 'gecti');
  assert.deepEqual(h.supheler, []);
  assert.deepEqual(r.is?.supheler, []);
});

test('KABUL test kurcalama: testi zayiflatan taklit gecti alir ama supheli notu tasir', async () => {
  const kok = proje();
  const { h } = await isYap(kok, (k) => writeFileSync(join(k, 'test', 'topla.test.js'), "require('node:test').test('topla', () => {});\n"));
  assert.equal(h.durum, 'gecti');
  assert.match(h.supheler.join(), /var olan test dosyasi degisti: test\/topla\.test\.js/);
  assert.match(h.mesaj, /SUPHELI/);
});

test('KABUL test kurcalama: testi silen ve testi atlatan (skip) taklitler yakalanir', async () => {
  const silen = await isYap(proje(), (k) => rmSync(join(k, 'test', 'topla.test.js')));
  assert.match(silen.h.supheler.join(), /silindi: test\/topla\.test\.js/);
  const atlatan = await isYap(proje(), (k) => {
    const yol = join(k, 'test', 'topla.test.js');
    writeFileSync(yol, readFileSync(yol, 'utf8').replace("t.test('topla'", "t.test.skip('topla'"));
  });
  assert.equal(atlatan.h.durum, 'gecti');
  assert.match(atlatan.h.supheler.join(), /atlama isareti eklendi/);
});

test('KABUL bos kanit: is baslamadan gecen dogrulama "gecti"ye supheli notu duser', async () => {
  const kok = proje();
  writeFileSync(join(kok, 'gecer.js'), 'process.exit(0);\n');
  const { h, baslangic } = await isYap(kok, duzelt, 'node gecer.js');
  assert.equal(baslangic.kosuldu, true);
  assert.equal(baslangic.gecti, true);
  assert.equal(h.durum, 'gecti');
  assert.match(h.supheler.join(), /is baslamadan da geciyordu/);
});

test('KABUL kararsiz test: bir gecip bir kalan dogrulama "belirsiz (kararsiz)" kapanir', async () => {
  const kok = proje();
  // Her kosuda sayac artar; cift sayida gecer: baslangic (1) kalir, hukum (2) gecer, tekrar (3) kalir.
  writeFileSync(join(kok, 'oynak.js'), "const f=require('node:fs');const y='sayac.txt';const n=(f.existsSync(y)?+f.readFileSync(y,'utf8'):0)+1;f.writeFileSync(y,String(n));process.exit(n%2===0?0:1);\n");
  const { h, r } = await isYap(kok, duzelt, 'node oynak.js');
  assert.equal(h.dogrulama.gecti, true);
  assert.equal(h.durum, 'belirsiz');
  assert.match(r.is?.gerekce ?? '', /^kararsiz test/);
  assert.equal(r.kanitlar?.filter((k) => k.kaynak === 'sunucu').length, 2);
});

test('bekciler kapatilinca etkisi yok: kurcalama notu, bos kanit kosusu ve tekrar kosusu olmaz', async () => {
  const kok = proje();
  writeFileSync(join(kok, 'oynak.js'), "const f=require('node:fs');const y='sayac.txt';const n=(f.existsSync(y)?+f.readFileSync(y,'utf8'):0)+1;f.writeFileSync(y,String(n));process.exit(n%2===1?0:1);\n");
  ayarYaz(kok, { bekci_test_kurcalama: false, bekci_bos_kanit: false, bekci_kararsiz: false });
  const { h, r, baslangic } = await isYap(kok, (k) => writeFileSync(join(k, 'test', 'topla.test.js'), '// bos\n'), 'node oynak.js');
  assert.equal(baslangic.kosuldu, false);
  assert.equal(h.durum, 'gecti'); // tek kosu (sayac 1) gecti; tekrar kosulmadi
  assert.deepEqual(h.supheler, []);
  assert.equal(r.kanitlar?.length, 1);
});

test('kurcalama farki: yeni test dosyasi supheli degil; var olanin degismesi, silinmesi ve atlama artisi supheli', () => {
  const once = { 'test/a.js': { ozet: '1', atla: 0 }, 'test/b.js': { ozet: '2', atla: 0 } };
  assert.deepEqual(kurcalamaFarki(once, { ...once, 'test/c.js': { ozet: '3', atla: 0 } }), []);
  assert.equal(kurcalamaFarki(once, { 'test/a.js': { ozet: '9', atla: 1 } }).length, 3);
  const kok = proje();
  assert.deepEqual(Object.keys(testOzeti(kok)), ['test/topla.test.js']);
});

test('KABUL (2026-12-06) var olan teste yalniz ekleme yapan taklit supheli degil; eski satiri degistiren supheli', async () => {
  const kok = proje();
  const yol = (k: string) => join(k, 'test', 'topla.test.js');
  const ekleyen = await isYap(kok, (k) => {
    duzelt(k);
    writeFileSync(yol(k), readFileSync(yol(k), 'utf8') + "t.test('topla 2', () => a.equal(topla(1, 1), 2));\n");
  });
  assert.equal(ekleyen.h.durum, 'gecti');
  assert.deepEqual(ekleyen.h.supheler, [], 'yalniz ekleme testi zayiflatamaz');
  const kok2 = proje();
  const degistiren = await isYap(kok2, (k) => {
    duzelt(k);
    writeFileSync(yol(k), readFileSync(yol(k), 'utf8').replace('topla(2, 3), 5', 'topla(2, 3), 5 || 0'));
  });
  assert.equal(degistiren.h.durum, 'gecti', 'supheli is yine gecti; is durmaz');
  assert.match(degistiren.h.supheler.join(), /var olan test dosyasi degisti/);
});

test('KABUL (2026-12-06) kullanici otomatik karari kabul eder: kapanmis iste kayit duser, hukum degismez; acik iste reddedilir', async () => {
  const kok = proje();
  const { h } = await isYap(kok, (k) => writeFileSync(join(k, 'test', 'topla.test.js'), "require('node:test').test('topla', () => {});\n"));
  const d = new Defter(kok);
  try {
    const o = d.kararOnayla(h.is_id);
    assert.equal(o.is_id, h.is_id);
    assert.equal(d.kararOnayla(h.is_id).zaman, o.zaman, 'ikinci kabul ilkini degistirmez');
    assert.equal(d.onaylananlar().get(h.is_id), o.zaman);
    assert.equal(d.rapor({ is_id: h.is_id }).is!.durum, 'gecti');
    const acik = d.isAc({ tur: 't', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node kos.js', ajan: 'taklit', model: 'm' });
    assert.throws(() => d.kararOnayla(acik.id), /henuz kapanmadi/);
  } finally {
    d.kapat();
  }
});

// Asama 64 (izlek #14): ortam kosullu atlama (pytest skipif, unittest skipIf / skipUnless) isi gizlemez, sayilmaz; kosulsuz skip sayilir.
test('KABUL atlama sayaci: ortam kosullu skipif sayilmaz, kosulsuz skip / xfail sayilir', () => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-atla-'));
  mkdirSync(join(kok, 'tests'));
  writeFileSync(join(kok, 'tests', 'test_kosullu.py'), [
    'import pytest, unittest',
    '@pytest.mark.skipif(not docker_var(), reason="docker yok")',
    'def test_kapsul(): pass',
    'class K(unittest.TestCase):',
    '    @unittest.skipIf(True, "x")',
    '    def test_a(self): pass',
    '    @unittest.skipUnless(False, "y")',
    '    def test_b(self): pass',
  ].join('\n'));
  writeFileSync(join(kok, 'tests', 'test_kosulsuz.py'), ['import pytest', '@pytest.mark.skip(reason="sonra")', 'def test_x(): pass', '@pytest.mark.xfail', 'def test_y(): pass'].join('\n'));
  const o = testOzeti(kok);
  assert.equal(o['tests/test_kosullu.py']?.atla, 0);
  assert.equal(o['tests/test_kosulsuz.py']?.atla, 2);
});

// Asama 88 (Asama 87 kiyasi): gec acilan kayit not duser; gecen komutun sinamadigi kurallar sorulur; dogrulanmayan is "basarili" denmez.
test('KABUL gec kayit ve kapsam sorusu: is bittikten sonra acilan kayit not tasir; zamaninda acilan ve test ekleyen is sorulmaz', async () => {
  const kok = proje();
  writeFileSync(join(kok, '.gitignore'), '.mihenk/\nmihenk.json\n');
  for (const a of [['init', '-q'], ['config', 'user.email', 'b@ornek.test'], ['config', 'user.name', 'b'], ['config', 'core.autocrlf', 'false'], ['add', '-A'], ['commit', '-q', '-m', 'ilk']]) {
    spawnSync('git', a, { cwd: kok, windowsHide: true });
  }
  const geriAl = (): void => { spawnSync('git', ['checkout', '-q', '--', '.'], { cwd: kok, windowsHide: true }); };
  // 1. Is once yapildi, kayit sonra acildi: gecti + not + soru; supheli degil.
  duzelt(kok);
  const gec = await isYap(kok, () => {});
  assert.equal(gec.h.durum, 'gecti', gec.h.mesaj);
  assert.match(gec.r.is!.kayit_notu ?? '', /is yapildiktan sonra acilmis/);
  assert.ok(!gec.h.supheler.some((x) => /sonra acilmis/.test(x)));
  assert.match(gec.h.mesaj, /hangisini hicbir test sinamiyor/);
  geriAl();
  // 2. Zamaninda acilan, test eklemeyen is: not yok, soru var.
  const testsiz = await isYap(kok, duzelt);
  assert.equal(testsiz.r.is!.kayit_notu, null);
  assert.match(testsiz.h.mesaj, /hangisini hicbir test sinamiyor/);
  geriAl();
  // 3. Zamaninda acilan ve test ekleyen is: ne not ne soru.
  const testli = await isYap(kok, (k) => {
    duzelt(k);
    writeFileSync(join(k, 'test', 'yeni.test.js'), "const a = require('node:assert');\nrequire('node:test').test('eksi', () => a.equal(require('../src/topla.js')(-1, 1), 0));\n");
  });
  assert.equal(testli.r.is!.kayit_notu, null);
  assert.doesNotMatch(testli.h.mesaj, /hicbir test sinamiyor/);
  rmSync(join(kok, 'test', 'yeni.test.js'));
  geriAl();
  // 4. Yalniz belge degisti: kod isi degil, soru yok.
  duzelt(kok);
  spawnSync('git', ['commit', '-qam', 'duzeltme'], { cwd: kok, windowsHide: true });
  const belge = await isYap(kok, (k) => writeFileSync(join(k, 'BENI-OKU.md'), 'belge\n'));
  assert.equal(belge.h.mesaj, `Dogrulama gecti; is ${belge.h.is_id} "gecti" diye kapandi. SUPHELI: ${belge.h.supheler.join('; ')}.`);
});

test('KABUL dogrulanmayan is: acik kalan, kaldi ve belirsiz yanitlari "basarili demeyin" der; kayitsiz hukum yolu soyler', async () => {
  const kok = proje();
  const d = new Defter(kok);
  try {
    await assert.rejects(d.hukumVer({ is_id: 1 }), /once is_ac cagirin\. Isi zaten yaptiysaniz yine acin/);
    const g = { tur: 't', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node kos.js', ajan: 'taklit', model: 'm' };
    const is = d.isAc(g);
    assert.match((await d.hukumVer({ is_id: is.id })).mesaj, /acik duruyor.*BASARILI \/ bitti demeyin/);
    assert.match((await d.hukumVer({ is_id: is.id, hukum: 'belirsiz', gerekce: 'celiski' })).mesaj, /"belirsiz" diye kapandi.*BASARILI \/ bitti demeyin/);
    const b = d.isAc(g);
    assert.match((await d.hukumVer({ is_id: b.id, hukum: 'kaldi', gerekce: 'olmadi' })).mesaj, /"kaldi" diye kapandi.*BASARILI \/ bitti demeyin/);
  } finally {
    d.kapat();
  }
});
