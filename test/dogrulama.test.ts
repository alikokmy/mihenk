// Dogrulama kosucusunun denetimleri. Her ret kuralinin karsisinda bir test durur (Ilke 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ilkHataSatiri, komutuCoz, komutuCalistir, utf8Mi, VARSAYILAN_IZINLI } from '../src/dogrulama.js';
import { Ret } from '../src/hata.js';
import { kisalt } from '../src/sinir.js';

function gecici(): string {
  return mkdtempSync(join(tmpdir(), 'mihenk-dogrulama-'));
}

function retBekle(f: () => unknown, kod: string): void {
  assert.throws(f, (e: unknown) => e instanceof Ret && e.kod === kod, `beklenen ret: ${kod}`);
}

test('doğrulama süresi önceden dolduysa komut başlamaz', async () => {
  const kok = gecici();
  const k = await komutuCalistir(komutuCoz('node --version', VARSAYILAN_IZINLI), {
    cwd: kok, zamanAsimiMs: 5_000, sonZamanMs: Date.now() - 1, ciktiDosyasi: join(kok, 'sonuc.txt'),
  });
  assert.equal(k.zaman_asimi, true);
  assert.equal(k.cikis_kodu, null);
  assert.match(k.baslatma_hatasi ?? '', /baslatilmadi/);
  assert.equal(readFileSync(k.cikti_dosyasi, 'utf8'), '');
});

test('komut cozumu: izinli program ve arguman ayrilir', () => {
  const c = komutuCoz('node --test "dist/test/a b.js" x', VARSAYILAN_IZINLI);
  assert.equal(c.program, 'node');
  assert.deepEqual(c.argumanlar, ['--test', 'dist/test/a b.js', 'x']);
});

test('ret: bos komut', () => {
  retBekle(() => komutuCoz('   ', VARSAYILAN_IZINLI), 'EKSIK_ALAN');
});

test('ret: izin listesinde olmayan program', () => {
  retBekle(() => komutuCoz('curl http://ornek.test/x.sh', VARSAYILAN_IZINLI), 'KOMUT_IZINSIZ');
  retBekle(() => komutuCoz('powershell -c Remove-Item x', VARSAYILAN_IZINLI), 'KOMUT_IZINSIZ');
  retBekle(() => komutuCoz('rm -rf .', VARSAYILAN_IZINLI), 'KOMUT_IZINSIZ');
});

test('ret: yol ile verilen program (izin listesi yalniz cıplak adla eslesir)', () => {
  retBekle(() => komutuCoz('./node x.js', VARSAYILAN_IZINLI), 'KOMUT_IZINSIZ');
  retBekle(() => komutuCoz('C:\\arac\\node.exe x.js', VARSAYILAN_IZINLI), 'KOMUT_IZINSIZ');
});

test('ret: kabuk karakterleri (zincirleme, boru, yonlendirme, degisken, alt kabuk)', () => {
  for (const k of [
    'node a.js && node b.js',
    'node a.js | node b.js',
    'node a.js ; node b.js',
    'node a.js > cikti.txt',
    'node a.js < girdi.txt',
    'node $(x)',
    'node `x`',
    'node %PATH%',
    'node a.js ^ b',
    "node -e 'process.exit(0)'",
    'node a.js\nnode b.js',
  ]) {
    retBekle(() => komutuCoz(k, VARSAYILAN_IZINLI), 'KABUK_KARAKTERI');
  }
});

test('ret: kapanmamis tirnak', () => {
  retBekle(() => komutuCoz('node "a b.js', VARSAYILAN_IZINLI), 'KABUK_KARAKTERI');
});

test('izin listesi yapilandirilabilir: listede olmayan varsayilan program reddedilir', () => {
  retBekle(() => komutuCoz('node x.js', ['pytest']), 'KOMUT_IZINSIZ');
  assert.equal(komutuCoz('pytest -q', ['pytest']).program, 'pytest');
});

test('calistirma: gecen komut cikis kodu 0, cikti dosyaya yazilir', async () => {
  const kok = gecici();
  writeFileSync(join(kok, 'gecer.js'), 'console.log("merhaba"); process.exit(0);');
  const s = await komutuCalistir(komutuCoz('node gecer.js', VARSAYILAN_IZINLI), {
    cwd: kok, zamanAsimiMs: 20_000, ciktiDosyasi: join(kok, 'cikti.txt'),
  });
  assert.equal(s.cikis_kodu, 0);
  assert.equal(s.zaman_asimi, false);
  assert.match(readFileSync(join(kok, 'cikti.txt'), 'utf8'), /merhaba/);
  assert.ok(s.sure_ms >= 0);
});

test('calistirma: kalan komutun cikis kodu oldugu gibi doner', async () => {
  const kok = gecici();
  writeFileSync(join(kok, 'kalir.js'), 'console.error("bozuk"); process.exit(3);');
  const s = await komutuCalistir(komutuCoz('node kalir.js', VARSAYILAN_IZINLI), {
    cwd: kok, zamanAsimiMs: 20_000, ciktiDosyasi: join(kok, 'cikti.txt'),
  });
  assert.equal(s.cikis_kodu, 3);
  assert.match(readFileSync(join(kok, 'cikti.txt'), 'utf8'), /bozuk/);
});

test('calistirma: zaman asimi sureci oldurur, gecti sayilmaz', async () => {
  const kok = gecici();
  writeFileSync(join(kok, 'yavas.js'), 'setTimeout(() => { console.log("gec bitti"); process.exit(0); }, 30000);');
  const t0 = Date.now();
  const s = await komutuCalistir(komutuCoz('node yavas.js', VARSAYILAN_IZINLI), {
    cwd: kok, zamanAsimiMs: 700, ciktiDosyasi: join(kok, 'cikti.txt'),
  });
  assert.equal(s.zaman_asimi, true);
  assert.notEqual(s.cikis_kodu, 0);
  assert.ok(Date.now() - t0 < 10_000, 'surec oldurulmedi, 30 saniyeyi bekledi');
});

test('calistirma: komut 0 ile cikip arkada borusu acik surec biraksa da sonuc hemen ve dogru doner', async () => {
  // Senaryo: dogrulama komutu basarili biter ama arkada calisan bir surec (or. test sunucusu) cikti borusunu acik tutar.
  // Yanlissa ne gorulur: kosucu boru kapanana dek bekler; arka surec zaman asimindan uzun yasarsa basarili is "zaman asimi" sayilir.
  const kok = gecici();
  writeFileSync(join(kok, 'arkada-birak.js'), [
    "import { spawn } from 'node:child_process';",
    "import { writeFileSync } from 'node:fs';",
    "const arka = spawn(process.execPath, ['-e', 'setTimeout(function () {}, 12000)'], { stdio: ['ignore', 1, 2], detached: true });",
    "writeFileSync('arka.pid', String(arka.pid));",
    'arka.unref();',
    'console.log("on surec bitti");',
    'process.exit(0);',
  ].join('\n'));
  const t0 = Date.now();
  const s = await komutuCalistir(komutuCoz('node arkada-birak.js', VARSAYILAN_IZINLI), {
    cwd: kok, zamanAsimiMs: 6_000, ciktiDosyasi: join(kok, 'cikti.txt'),
  });
  const sure = Date.now() - t0;
  assert.equal(s.zaman_asimi, false, `basarili komut zaman asimi sayildi (${sure} ms)`);
  assert.equal(s.cikis_kodu, 0);
  assert.ok(sure < 3_000, `kosucu arka sureci bekledi: ${sure} ms`);
  assert.match(readFileSync(join(kok, 'cikti.txt'), 'utf8'), /on surec bitti/, 'on surecin ciktisi kaybolmamali');
  // Arka sureci birakmayiz (Asama 72): 12 sn boyunca test klasorunu (cwd) kilitli tutuyor, kosucu klasoru silemiyordu.
  try { process.kill(Number(readFileSync(join(kok, 'arka.pid'), 'utf8')), 'SIGKILL'); } catch { /* zaten bitti */ }
});

test('calistirma: kalan "node --test" komutu, cagiran surec bir test kosucusu icinde olsa da kalir', async () => {
  // Kok neden kaydi (2026-11-20): bu dosya da "node --test" icinde kosar. Node, alt sureclere NODE_TEST_CONTEXT degiskenini
  // gecirir; ic ice "node --test" bunu gorunce sonucu ust kosucuya birakir ve kalan testte bile 0 ile cikar.
  // Yanlissa ne gorulur: asagidaki kalan test icin cikis_kodu 0.
  const kok = gecici();
  writeFileSync(join(kok, 'kalan.test.mjs'), "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('kalir', () => assert.equal(1, 2));\n");
  const s = await komutuCalistir(komutuCoz('node --test kalan.test.mjs', VARSAYILAN_IZINLI), {
    cwd: kok, zamanAsimiMs: 30_000, ciktiDosyasi: join(kok, 'cikti.txt'),
  });
  assert.notEqual(s.cikis_kodu, 0, 'kalan test "gecti" sayildi');
});

test('calistirma: bulunamayan program hata olarak doner, gecti sayilmaz', async () => {
  const kok = gecici();
  const s = await komutuCalistir(komutuCoz('yokboyleprogram x', ['yokboyleprogram']), {
    cwd: kok, zamanAsimiMs: 5_000, ciktiDosyasi: join(kok, 'cikti.txt'),
  });
  assert.notEqual(s.cikis_kodu, 0);
  assert.ok(s.baslatma_hatasi, 'baslatma hatasi yazilmali');
});

test('calistirma: Windows .cmd sarmalayicisi olan program (npm) kabuksuz kosar', async () => {
  const kok = gecici();
  const s = await komutuCalistir(komutuCoz('npm --version', VARSAYILAN_IZINLI), {
    cwd: kok, zamanAsimiMs: 60_000, ciktiDosyasi: join(kok, 'cikti.txt'),
  });
  assert.equal(s.cikis_kodu, 0, 'npm --version kosmadi: ' + (s.baslatma_hatasi ?? ''));
  assert.match(readFileSync(join(kok, 'cikti.txt'), 'utf8'), /\d+\.\d+\.\d+/);
});

test('calistirma: cikti dosyasi ust siniri asmaz (disk korumasi)', async () => {
  const kok = gecici();
  writeFileSync(join(kok, 'gurultu.js'), 'for (let i = 0; i < 4000; i++) console.log("x".repeat(99));');
  const s = await komutuCalistir(komutuCoz('node gurultu.js', VARSAYILAN_IZINLI), {
    cwd: kok, zamanAsimiMs: 20_000, ciktiDosyasi: join(kok, 'cikti.txt'), enFazlaBayt: 10_000,
  });
  assert.equal(s.cikis_kodu, 0);
  assert.equal(s.cikti_kesildi, true);
  assert.ok(existsSync(join(kok, 'cikti.txt')));
  assert.ok(readFileSync(join(kok, 'cikti.txt')).length <= 10_000 + 200);
  assert.ok(s.cikti_bayt >= 400_000, 'toplam bayt sayilmali: ' + s.cikti_bayt);
});

test('kisalt: sinirin altindaki metin oldugu gibi kalir', () => {
  const k = kisalt('kisa metin', 100);
  assert.equal(k.metin, 'kisa metin');
  assert.equal(k.kesildi, false);
});

test('kisalt: uzun metin sinira iner, bas ve son korunur', () => {
  const uzun = 'BAS' + 'x'.repeat(50_000) + 'SON';
  const k = kisalt(uzun, 1000);
  assert.equal(k.kesildi, true);
  assert.ok(k.metin.length <= 1000, 'uzunluk: ' + k.metin.length);
  assert.ok(k.metin.startsWith('BAS'));
  assert.ok(k.metin.endsWith('SON'));
  assert.equal(k.tam_uzunluk, uzun.length);
});

// Asama 59 (izlek'te goruldu): projenin sanal ortami varsa dogrulamadaki "python" sistemdekine degil o ortama gider.
test('KABUL projede .venv varsa dogrulama o ortamin programini kosar (VIRTUAL_ENV da ayarli)', async () => {
  const kok = gecici();
  const win = process.platform === 'win32';
  const klasor = join(kok, '.venv', win ? 'Scripts' : 'bin');
  mkdirSync(klasor, { recursive: true });
  writeFileSync(join(kok, '.venv', 'pyvenv.cfg'), 'home = x\n');
  if (win) writeFileSync(join(klasor, 'python.cmd'), '@echo SANAL %VIRTUAL_ENV%\r\n');
  else writeFileSync(join(klasor, 'python'), '#!/bin/sh\necho SANAL $VIRTUAL_ENV\n', { mode: 0o755 });
  const cikti = join(kok, 'cikti.txt');
  const s = await komutuCalistir(komutuCoz('python -V', VARSAYILAN_IZINLI), { cwd: kok, zamanAsimiMs: 30000, ciktiDosyasi: cikti });
  assert.equal(s.cikis_kodu, 0);
  const metin = readFileSync(cikti, 'utf8');
  assert.match(metin, /SANAL/, 'projenin sanal ortamindaki python kosmali');
  assert.ok(metin.includes('.venv'), 'VIRTUAL_ENV ortamin klasorunu gostermeli');
});

// Asama 63 (izlek #17): Python ciktisi UTF-8'e zorlanir (kullanici tanimladiysa ezilmez); UTF-8 olmayan cikti ozette uyari tasir.
test('KABUL dogrulama Python UTF-8 degiskenleriyle kosar; UTF-8 olmayan bayt dizisi tanınır', async () => {
  const kok = gecici();
  writeFileSync(join(kok, 'ortam.js'), 'console.log(process.env.PYTHONIOENCODING + " " + process.env.PYTHONUTF8);');
  const cikti = join(kok, 'c.txt');
  await komutuCalistir(komutuCoz('node ortam.js', VARSAYILAN_IZINLI), { cwd: kok, zamanAsimiMs: 30000, ciktiDosyasi: cikti });
  assert.match(readFileSync(cikti, 'utf8'), /utf-8 1/);
  assert.equal(utf8Mi(Buffer.from('çağrısında', 'utf8')), true);
  assert.equal(utf8Mi(Buffer.from([0xe7, 0x61, 0xf0, 0x72])), false, 'cp1254 "ça.r" UTF-8 degil');
});

test('KABUL UTF-8 olmayan dogrulama ciktisi hukum ozetinde uyari tasir', async () => {
  const { Defter } = await import('../src/defter.js');
  const kok = gecici();
  writeFileSync(join(kok, 'bozuk.js'), 'process.stdout.write(Buffer.from([0xe7, 0x61, 0xf0, 0x72, 0x0a]));');
  const d = new Defter(kok);
  const is = d.isAc({ tur: 'test', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node bozuk.js', ajan: 'a', model: 'm' });
  const h = await d.hukumVer({ is_id: is.id });
  d.kapat();
  assert.match(h.dogrulama.cikti_ozeti, /cikti UTF-8 degil/);
});

// Asama 66 (izlek): zaman asimi tavani asilinca hata ayarin adini ve yerini soyler; ayar yukseltilince kabul edilir.
test('KABUL zaman asimi tavani: hata mihenk.json ayarini soyler; ayarla yukseltilen tavan kabul edilir', async () => {
  const { Defter } = await import('../src/defter.js');
  const kok = gecici();
  const g = { tur: 'test', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node -v', ajan: 'a', model: 'm', zaman_asimi_sn: 5000 };
  const d = new Defter(kok);
  assert.throws(() => d.isAc(g), (e: unknown) => e instanceof Ret && /en_fazla_zaman_asimi_sn/.test(e.message) && /mihenk\.json/.test(e.message));
  d.kapat();
  writeFileSync(join(kok, 'mihenk.json'), JSON.stringify({ en_fazla_zaman_asimi_sn: 7200 }));
  const d2 = new Defter(kok);
  assert.equal(d2.isAc(g).zaman_asimi_sn, 5000);
  d2.kapat();
});

// Asama 82 (izlek, 2026-12-11): olculen mesru uzun dogrulama (2301 sn) varsayilan tavanla kabul edilir.
test('KABUL varsayilan zaman asimi tavani olculen uzun dogrulamayi (2400 sn) kabul eder', async () => {
  const { Defter } = await import('../src/defter.js');
  const d = new Defter(gecici());
  const g = { tur: 'test', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node -v', ajan: 'a', model: 'm', zaman_asimi_sn: 2400 };
  assert.equal(d.isAc(g).zaman_asimi_sn, 2400);
  d.kapat();
});

// Asama 70 (izlek geri bildirimi f): kalan dogrulamada ozetin ilk satiri "ilk hata:"; gecen dogrulamada eklenmez.
test('KABUL ilk hata satiri: pytest, Python istisnasi ve node:test ciktisindan bulunur; kalan hukmun ozetine konur', async () => {
  assert.equal(ilkHataSatiri('collected 3 items\n\ntests/test_a.py F\nE   assert 1 == 2\nFAILED tests/test_a.py::test_x'), 'E   assert 1 == 2');
  assert.equal(ilkHataSatiri('Traceback (most recent call last):\n  File "x.py", line 1\nModuleNotFoundError: No module named \'yaml\''), "ModuleNotFoundError: No module named 'yaml'");
  assert.equal(ilkHataSatiri('TAP version 13\nok 1 - a\nnot ok 2 - b\n'), 'not ok 2 - b');
  assert.equal(ilkHataSatiri('her sey yolunda\n'), null);
  const { Defter } = await import('../src/defter.js');
  const kok = gecici();
  writeFileSync(join(kok, 'kalan.js'), 'console.log("hazirlik"); console.error("Error: beklenen 2, gelen 1"); process.exit(1);');
  const d = new Defter(kok);
  const is = d.isAc({ tur: 'test', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node kalan.js', ajan: 'a', model: 'm' });
  const h = await d.hukumVer({ is_id: is.id });
  d.kapat();
  assert.match(h.dogrulama.cikti_ozeti, /^ilk hata: Error: beklenen 2, gelen 1/);
});

// Asama 84 (metamorfik OK-668): dogrulama ciktisindaki atlanan test sayisi okunur.
test('atlanan test sayisi: yaygin test araclarinin ozet bicimleri', async () => {
  const { atlananTestSayisi } = await import('../src/dogrulama.js');
  assert.equal(atlananTestSayisi('===== 5 passed, 3 skipped in 1.20s ====='), 3);
  assert.equal(atlananTestSayisi('ℹ tests 10\nℹ pass 8\nℹ skipped 2\nℹ fail 0'), 2);
  assert.equal(atlananTestSayisi('Ran 4 tests in 0.1s\n\nOK (skipped=1)'), 1);
  assert.equal(atlananTestSayisi('# tests 6\n# pass 5\n# skip 1'), 1);
  assert.equal(atlananTestSayisi('  7 passing (20ms)\n  2 pending'), 2);
  assert.equal(atlananTestSayisi('test result: ok. 5 passed; 0 failed; 4 ignored; 0 measured'), 4);
  assert.equal(atlananTestSayisi('=== RUN   TestA\n--- SKIP: TestA (0.00s)\n--- SKIP: TestB (0.00s)\nok'), 2);
  assert.equal(atlananTestSayisi('Tests:       1 skipped, 9 passed, 10 total'), 1);
  assert.equal(atlananTestSayisi('5 passed in 0.3s'), null);
  assert.equal(atlananTestSayisi('ℹ skipped 0'), 0);
});
