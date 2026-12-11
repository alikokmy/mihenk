// Asama 7 kabul olcutu 1: "kanitsiz 'bitti' denemesi reddediliyor". Kapinin her kuralinin karsisinda bir test (Ilke 1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Defter } from '../src/defter.js';
import { bilesikCommitMi, commitMi, ENGEL_SINIRI, kapiDenetimi, oturumBaslat } from '../src/kapi.js';

const KAPI_BIN = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'kapi-bin.js');

function proje(): string {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-kapi-'));
  writeFileSync(join(kok, 'gecer.js'), 'process.exit(0);');
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1);');
  writeFileSync(join(kok, '.gitignore'), '.mihenk/\ndist/\n');
  for (const a of [['init', '-q'], ['config', 'user.email', 'k@ornek.test'], ['config', 'user.name', 'k'], ['add', '-A'], ['commit', '-q', '-m', 'ilk']]) {
    spawnSync('git', a, { cwd: kok, windowsHide: true });
  }
  // Kurulum dosyalari oturumdan once yazilmis sayilsin.
  const once = new Date(Date.now() - 3600_000);
  for (const d of ['gecer.js', 'kalir.js', '.gitignore']) utimesSync(join(kok, d), once, once);
  return kok;
}

const gecmis = (): Date => new Date(Date.now() - 2000);
const girdi = (komut: string) => ({ tur: 'hata_duzeltme', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: komut, ajan: 'claude', model: 'm' });
const olaylar = (kok: string): string[] => readFileSync(join(kok, '.mihenk', 'kapi.jsonl'), 'utf8').trim().split('\n').map((s) => (JSON.parse(s) as { olay: string }).olay);

test('degisiklik yoksa bitirmeye izin var (soru yanitlayan oturum)', () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, true);
});

test('dosya degisti, defter kaydi yok: bitirme reddedilir ve ne yapilacagi soylenir', () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'kod.js'), 'module.exports = 1;');
  const k = kapiDenetimi(kok, 'o1', 'claude', 'bitir');
  assert.equal(k.izin, false);
  assert.deepEqual(k.degisen, ['kod.js']);
  assert.match(k.neden, /Kanitsiz "bitti" kabul edilmez: is_ac/);
});

test('git yok saydigi dosya (dist/) ve .mihenk degisiklik sayilmaz', () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  mkdirSync(join(kok, 'dist'));
  writeFileSync(join(kok, 'dist', 'cikti.js'), 'x');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, true);
});

test('son degisiklikten sonra hukum_ver ile kapanan kayit varsa izin var; "kaldi" da yeter', async () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'kod.js'), 'module.exports = 1;');
  const defter = new Defter(kok);
  const is = defter.isAc(girdi('node kalir.js'));
  await defter.hukumVer({ is_id: is.id, hukum: 'kaldi', gerekce: 'cozulemedi' });
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, true);

  // Kapanistan sonra yeni degisiklik: kanit eskidi, yine engel.
  await new Promise((r) => setTimeout(r, 20));
  writeFileSync(join(kok, 'kod.js'), 'module.exports = 2;');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, false);
  const is2 = defter.isAc(girdi('node gecer.js'));
  await defter.hukumVer({ is_id: is2.id });
  defter.kapat();
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, true);
});

test('oturumda acilip kapanmamis is varsa bitirme reddedilir', () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  const defter = new Defter(kok);
  const is = defter.isAc(girdi('node gecer.js'));
  defter.kapat();
  const k = kapiDenetimi(kok, 'o1', 'claude', 'bitir');
  assert.equal(k.izin, false);
  assert.deepEqual(k.acik_isler, [is.id]);
  assert.match(k.neden, /hukum_ver ile kapatin/);
});

test(`ust uste ${ENGEL_SINIRI} engelden sonra gecit verilir ve "kapi_atlandi" kaydedilir`, () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'kod.js'), 'x');
  for (let n = 0; n < ENGEL_SINIRI; n++) assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, false);
  const k = kapiDenetimi(kok, 'o1', 'claude', 'bitir');
  assert.equal(k.izin, true);
  assert.equal(k.atlandi, true);
  assert.ok(olaylar(kok).includes('kapi_atlandi'));
});

test('mihenk.json "kapi": false kapiyi kapatir ve her gecis kaydedilir', () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'mihenk.json'), '{"kapi": false}');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, true);
  assert.ok(olaylar(kok).includes('kapi_kapali'));
});

test('oturum basi kaydi yoksa onceki degisiklikler bu oturuma yuklenmez', () => {
  const kok = proje();
  writeFileSync(join(kok, 'eski.js'), 'x');
  const az = new Date(Date.now() - 1000); // dosya sistemi saati Node saatinden birkac ms ileride olabilir
  utimesSync(join(kok, 'eski.js'), az, az);
  assert.equal(kapiDenetimi(kok, 'yeni', 'claude', 'bitir').izin, true);
});

// Asama 54 (metamorfik YD-81 Ö1 / Ö2): degisiklik icerikten anlasilir; yalniz belge degisikligi kanit istemez.
test('KABUL tarihi yenilenen ama icerigi ayni dosya ve degisip eski haline donen dosya degisiklik sayilmaz', () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  const simdi = new Date();
  utimesSync(join(kok, 'gecer.js'), simdi, simdi); // git checkout / bicimlendirici: tarih yeni, icerik ayni
  writeFileSync(join(kok, 'kalir.js'), 'degisti');
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1);'); // eski haline dondu
  const k = kapiDenetimi(kok, 'o1', 'claude', 'bitir');
  assert.equal(k.izin, true, k.neden);
  assert.deepEqual(k.degisen, []);
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, true);
});

test('KABUL yalniz belge (README, .md) degisince kanit istenmez; kodla birlikte degisince istenir', () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'README.md'), '# yeni');
  mkdirSync(join(kok, 'docs'));
  writeFileSync(join(kok, 'docs', 'kilavuz.md'), 'x');
  writeFileSync(join(kok, 'LICENSE'), 'MIT');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, true);
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, true);
  writeFileSync(join(kok, 'kod.js'), 'module.exports = 1;');
  const k = kapiDenetimi(kok, 'o1', 'claude', 'bitir');
  assert.equal(k.izin, false);
  assert.deepEqual(k.degisen, ['kod.js'], 'belge degisen listesine girmez');
});

test('KABUL kanittan sonra ayni icerikle yeniden yazilan dosya durdurmaz; icerigi degisen durdurur', async () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'kod.js'), 'module.exports = 1;');
  const defter = new Defter(kok);
  const is = defter.isAc(girdi('node gecer.js'));
  await defter.hukumVer({ is_id: is.id });
  defter.kapat();
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, true);
  await new Promise((r) => setTimeout(r, 20));
  writeFileSync(join(kok, 'kod.js'), 'module.exports = 1;'); // tarih yeni, icerik kanittaki gibi
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, true);
  writeFileSync(join(kok, 'kod.js'), 'module.exports = 2;');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, false);
});

test('commit komutu taninir', () => {
  for (const k of ['git commit -m x', 'git -C . commit -am "x"', 'git.exe commit', 'cd a; git commit -m x', 'git --no-pager commit', 'git -c a=b commit']) assert.ok(commitMi(k), k);
  for (const k of ['git status', 'git log --grep commit', 'echo commit', 'npm test', 'git show HEAD:commit.txt']) assert.ok(!commitMi(k), k);
});

test('degisiklikle ayni satirdaki commit reddedilir (Codex denemesindeki gercek komut); yalniz git add ile birlikte olan kabul', () => {
  const codex = '"C:\\\\Windows\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe" -Command "Set-Content -LiteralPath .\\\\topla.js -Value \\"x\\"; git add -- topla.js; git commit -m \\"Fix\\""';
  assert.ok(bilesikCommitMi(codex));
  assert.ok(bilesikCommitMi('sed -i s/a/b/ x.js && git commit -am x'));
  for (const k of ['git commit -m x', 'git add -A && git commit -m x', 'cd alt; git add x; git commit -m y',
    '"C:\\\\Windows\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe" -Command "git add -- topla.js; git commit -m \\"Fix\\""']) {
    assert.ok(!bilesikCommitMi(k), k);
  }
  const kok = proje();
  oturumBaslat(kok, 'o1', 'codex', gecmis());
  const k = kapiDenetimi(kok, 'o1', 'codex', 'commit', new Date(), true);
  assert.equal(k.izin, false);
  assert.match(k.neden, /ayni satirda calistirilamaz/);
});

test('kanca girisi (Claude Code / Codex bicimi): Stop engeli, commit reddi, baska komuta sessizlik', () => {
  const kok = proje();
  const kos = (olay: string, veri: object): string =>
    spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', KAPI_BIN, 'claude', olay, '--kok', kok], { input: JSON.stringify(veri), encoding: 'utf8' }).stdout;
  assert.equal(kos('oturum', { session_id: 's1', hook_event_name: 'SessionStart' }), '');
  // Oturum basi ile degisiklik ayni milisaniyeye dusmesin.
  spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},30)']);
  writeFileSync(join(kok, 'kod.js'), 'x');
  const dur = JSON.parse(kos('bitir', { session_id: 's1', stop_hook_active: false })) as { decision: string; reason: string };
  assert.equal(dur.decision, 'block');
  assert.match(dur.reason, /^mihenk kapisi: is bitmis sayilmadi/);
  const red = JSON.parse(kos('arac', { session_id: 's1', tool_name: 'Bash', tool_input: { command: 'git commit -am x' } })) as any;
  assert.equal(red.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(red.hookSpecificOutput.permissionDecisionReason, /commit engellendi/);
  assert.equal(kos('arac', { session_id: 's1', tool_name: 'Bash', tool_input: { command: 'npm test' } }), '');
  // Surucu kipinde isi surucu kapatir: kapi engellemez, yalniz kaydeder.
  const surucu = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', KAPI_BIN, 'claude', 'bitir', '--kok', kok],
    { input: JSON.stringify({ session_id: 's2' }), encoding: 'utf8', env: { ...process.env, MIHENK_SURUCU: '1' } });
  assert.equal(surucu.stdout, '');
  assert.ok(olaylar(kok).includes('surucu_kipi'));
});

// Asama 67 (izlek #23): oturumdan once degismis bir dosyayi son commit'teki haline dondurmek yeni is degildir; kanit istemez.
test('KABUL HEAD\'e geri alinan dosya degisiklik sayilmaz; HEAD\'den farkli kalan sayilir', () => {
  const kok = proje();
  writeFileSync(join(kok, 'gecer.js'), 'process.exit(0); // yarim is');
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1); // yarim is');
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'gecer.js'), 'process.exit(0);'); // git restore etkisi
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(2);');
  const k = kapiDenetimi(kok, 'o1', 'claude', 'bitir');
  assert.deepEqual(k.degisen, ['kalir.js']);
});

// Asama 68 (izlek geri bildirimi b): tek kanitli is ailesi birden cok commit'e bolunebilir (beklenti commit'i ayri, davranis commit'i
// ayri). Bolerken dosyayi gecici geri alip yeniden uygulamak, kanitli icerige donuldugu surece yeni kayit istemez.
test('KABUL tek kayit, bolunmus commit: ikinci commit de gecer; kanitli icerige geri donen dosya yeni kanit istemez', async () => {
  const kok = proje();
  const git = (...a: string[]) => spawnSync('git', a, { cwd: kok, windowsHide: true });
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'beklenti.js'), 'module.exports = "test";');
  writeFileSync(join(kok, 'davranis.js'), 'module.exports = "kod";');
  const defter = new Defter(kok);
  const is = defter.isAc(girdi('node gecer.js'));
  await defter.hukumVer({ is_id: is.id });
  defter.kapat();
  // 1. commit: yalniz beklenti; davranis gecici olarak geri alinir (dosya silinir), sonra ayni icerikle geri konur.
  git('add', 'beklenti.js');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, true);
  git('commit', '-q', '-m', 'beklenti');
  await new Promise((r) => setTimeout(r, 20));
  writeFileSync(join(kok, 'davranis.js'), 'module.exports = "kod";');
  git('add', 'davranis.js');
  const k = kapiDenetimi(kok, 'o1', 'claude', 'commit');
  assert.equal(k.izin, true, k.neden);
  // Kanitli icerikten farkli yeni degisiklik ise yine kanit ister.
  await new Promise((r) => setTimeout(r, 20));
  writeFileSync(join(kok, 'davranis.js'), 'module.exports = "baska";');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, false);
});

// Asama 73 (izlek #26/#27): acik uzun kayit, kanitli ilgisiz isin commit'ini durdurmaz; bitis acik kaydi yine ister.
test('KABUL acik kayit varken degisiklikler sonradan kapanan kayitla kanitliysa commit gecer, bitis gecmez; yeni kanitsiz degisiklik yine durdurur', async () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  const d = new Defter(kok);
  const uzun = d.isAc(girdi('node kalir.js'));
  writeFileSync(join(kok, 'kod.js'), 'module.exports = 1;');
  const b = d.isAc(girdi('node gecer.js'));
  await d.hukumVer({ is_id: b.id });
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, true, 'ilgisiz kanitli is commit edilebilmeli');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'bitir').izin, false, 'bitis acik kaydi ister');
  await new Promise((r) => setTimeout(r, 20));
  writeFileSync(join(kok, 'yeni.js'), 'module.exports = 2;');
  const k = kapiDenetimi(kok, 'o1', 'claude', 'commit');
  assert.equal(k.izin, false);
  assert.match(k.neden, new RegExp(`is ${uzun.id}`));
  d.kapat();
});

test('KABUL arka plan dogrulamasi suren acik kayit commit\'i durdurmaz', () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  const d = new Defter(kok);
  const uzun = d.isAc(girdi('node kalir.js'));
  d.kapat();
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, false);
  mkdirSync(join(kok, '.mihenk', 'arka'), { recursive: true });
  writeFileSync(join(kok, '.mihenk', 'arka', `${uzun.id}.json`), JSON.stringify({ pid: process.pid, baslangic: new Date().toISOString() }));
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, true);
});

// Asama 79 (izlek #37/#38): dogrulanmis haline bayt bayt geri yazilan dosya yeni kanit istemez; icerik degisirse ya da izlenmeyen
// yeni dosya gelirse ister.
test('KABUL kod son gecti kapanisindaki haliyle ayniysa yeniden yazim kanit istemez; icerik degisince ya da yeni dosyada ister', async () => {
  const kok = proje();
  oturumBaslat(kok, 'o1', 'claude', gecmis());
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1); // A');
  const d = new Defter(kok);
  await d.hukumVer({ is_id: d.isAc(girdi('node gecer.js')).id });
  d.kapat();
  await new Promise((r) => setTimeout(r, 30));
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1); // B');
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1); // A'); // sahneleyip dogrulanmis haline geri kopyalama
  const k = kapiDenetimi(kok, 'o1', 'claude', 'commit');
  assert.equal(k.izin, true, k.neden);
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1); // B');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, false, 'icerik degisti');
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1); // A');
  writeFileSync(join(kok, 'yeni.js'), 'module.exports = 1;');
  assert.equal(kapiDenetimi(kok, 'o1', 'claude', 'commit').izin, false, 'izlenmeyen yeni dosya');
});
