// Asama 57: kuyruk kurali (kullanici karari 2026-12-11, varsayilan acik). Is listesinde kapanmamis ve "insan" olmayan is varken
// etkilesimli oturum turu bitiremez; ust uste KUYRUK_ENGEL_SINIRI engelde hic is kapanmazsa birakir; ayarla kapanir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Defter } from '../src/defter.js';
import { KUYRUK_ENGEL_SINIRI, kuyrukDenetimi } from '../src/kapi.js';

const KAPI_BIN = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'kapi-bin.js');
const is = (kimlik: string, ek: Record<string, unknown> = {}) => ({ kimlik, tur: 'ozellik', soru: `${kimlik} isi`, beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node gecer.js', ...ek });

function proje(isler: unknown[]): string {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-kuyruk-'));
  writeFileSync(join(kok, 'gecer.js'), 'process.exit(0);');
  writeFileSync(join(kok, 'mihenk-isler.json'), JSON.stringify({ isler }));
  return kok;
}

async function kapat(kok: string, ek: { etiket?: string; soru?: string }): Promise<void> {
  const d = new Defter(kok);
  const k = d.isAc({ tur: 'ozellik', soru: ek.soru ?? 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node gecer.js', ajan: 'claude', model: 'm', ...(ek.etiket ? { etiket: ek.etiket } : {}) });
  await d.hukumVer({ is_id: k.id });
  d.kapat();
}

test('KABUL listede kapanmamis is varken durulmaz; siradaki is ve etiketi soylenir', () => {
  const kok = proje([is('a1'), is('a2')]);
  const k = kuyrukDenetimi(kok, 'o1', 'claude');
  assert.equal(k.izin, false);
  assert.deepEqual(k.bekleyen, ['a1', 'a2']);
  assert.match(k.neden, /Siradaki: \[a1\]/);
  assert.match(k.neden, /etiket "a1"/);
});

test('KABUL is etiketiyle (ya da "[kimlik]" ile baslayan soruyla) kapaninca beklenmez; hepsi kapaninca durulur', async () => {
  const kok = proje([is('a1'), is('a2')]);
  await kapat(kok, { etiket: 'a1' });
  assert.deepEqual(kuyrukDenetimi(kok, 'o1', 'claude').bekleyen, ['a2']);
  await kapat(kok, { soru: '[a2] ikinci is' });
  assert.equal(kuyrukDenetimi(kok, 'o1', 'claude').izin, true);
});

test('KABUL "insan": true isler beklenmez; liste yoksa kural devre disi', () => {
  assert.equal(kuyrukDenetimi(proje([is('p', { insan: true })]), 'o1', 'claude').izin, true);
  const bos = mkdtempSync(join(tmpdir(), 'mihenk-kuyruk-'));
  assert.equal(kuyrukDenetimi(bos, 'o1', 'claude').izin, true);
});

test('KABUL ust uste sinir kadar engelde hic is kapanmazsa birakir; is kapaninca sayac sifirlanir', async () => {
  const kok = proje([is('a1'), is('a2'), is('a3')]);
  for (let i = 0; i < KUYRUK_ENGEL_SINIRI; i++) assert.equal(kuyrukDenetimi(kok, 'o1', 'claude').izin, false);
  await kapat(kok, { etiket: 'a1' });
  for (let i = 0; i < KUYRUK_ENGEL_SINIRI; i++) assert.equal(kuyrukDenetimi(kok, 'o1', 'claude').izin, false, 'is kapandi, sayac sifirlandi');
  assert.equal(kuyrukDenetimi(kok, 'o1', 'claude').izin, true, 'ilerleme yok: birakir');
});

test('KABUL varsayilan acik; mihenk.json "kuyruk_durmaz": false kapatir', () => {
  const kok = proje([is('a1')]);
  writeFileSync(join(kok, 'mihenk.json'), JSON.stringify({ kuyruk_durmaz: false }));
  assert.equal(kuyrukDenetimi(kok, 'o1', 'claude').izin, true);
});

test('KABUL Stop kancasi: kanit tamamsa kuyruk engeli Claude bicimiyle doner', () => {
  const kok = proje([is('a1')]);
  const kos = (olay: string, veri: unknown) =>
    spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', KAPI_BIN, 'claude', olay, '--kok', kok], { input: JSON.stringify(veri), encoding: 'utf8' }).stdout;
  kos('oturum', { session_id: 's1' });
  const y = JSON.parse(kos('bitir', { session_id: 's1', stop_hook_active: false })) as { decision: string; reason: string };
  assert.equal(y.decision, 'block');
  assert.match(y.reason, /mihenk kuyrugu/);
});

// Asama 76 (izlek #28): gerekceyle birakilan ("kaldi"/"belirsiz") kayit kuyruk isini kapatmaz; is bekleyende kalir.
test('KABUL "kaldi" ya da "belirsiz" kaydi kuyruk isini kapatmaz; yalniz "gecti" kapatir', async () => {
  const kok = proje([is('a1'), is('a2')]);
  const d = new Defter(kok);
  const k1 = d.isAc({ tur: 'ozellik', soru: 's', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node kalir.js', ajan: 'claude', model: 'm', etiket: 'a1' });
  writeFileSync(join(kok, 'kalir.js'), 'process.exit(1);');
  await d.hukumVer({ is_id: k1.id, hukum: 'kaldi', gerekce: 'vazgectim' });
  const k2 = d.isAc({ tur: 'ozellik', soru: '[a2] s', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node gecer.js', ajan: 'claude', model: 'm' });
  await d.hukumVer({ is_id: k2.id, hukum: 'belirsiz', gerekce: 'olculemedi' });
  d.kapat();
  assert.deepEqual(kuyrukDenetimi(kok, 'o1', 'claude').bekleyen, ['a1', 'a2']);
});
