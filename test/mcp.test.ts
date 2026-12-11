// MCP yuzeyinin denetimleri: gercek stdio baglantisi, gercek sunucu sureci.
// Kabul olcutu 3: iki farkli istemci ayni deftere baglanip is acabiliyor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const BIN = fileURLToPath(new URL('../src/bin.js', import.meta.url));

function kokKur(): string {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-mcp-'));
  writeFileSync(join(kok, 'gecer.js'), 'console.log("tamam"); process.exit(0);');
  writeFileSync(join(kok, 'kalir.js'), 'console.error("kaldi"); process.exit(1);');
  return kok;
}

async function baglan(ad: string, kok: string): Promise<Client> {
  const istemci = new Client({ name: ad, version: '1.0.0' });
  await istemci.connect(new StdioClientTransport({ command: process.execPath, args: [BIN, '--kok', kok], stderr: 'pipe' }));
  return istemci;
}

interface Donus {
  hata: boolean;
  metin: string;
}

async function cagir(istemci: Client, arac: string, argumanlar: Record<string, unknown>): Promise<Donus> {
  const r = await istemci.callTool({ name: arac, arguments: argumanlar });
  const metin = (r.content as Array<{ type: string; text?: string }>).map((c) => c.text ?? '').join('\n');
  return { hata: r.isError === true, metin };
}

function kayit(ek: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    tur: 'ozellik', soru: 'Yeni uc nokta calisiyor mu?', beklenti: 'Test gecer.', yanlissa: 'Test kalir.',
    dogrulama_komutu: 'node gecer.js', ajan: 'ajan', model: 'model', ...ek,
  };
}

test('KABUL 3: iki farkli istemci ayni deftere baglanir, ikisi de is acar, birbirinin isini gorur', async () => {
  const kok = kokKur();
  const a = await baglan('birinci-arac', kok);
  const b = await baglan('ikinci-arac', kok);
  try {
    for (const istemci of [a, b]) {
      const adlar = (await istemci.listTools()).tools.map((t) => t.name).sort();
      assert.deepEqual(adlar, ['hukum_ver', 'is_ac', 'kanit_ekle', 'karar_yaz', 'rapor']);
    }
    const isA = JSON.parse((await cagir(a, 'is_ac', kayit({ ajan: 'arac-a' }))).metin);
    const isB = JSON.parse((await cagir(b, 'is_ac', kayit({ ajan: 'arac-b' }))).metin);
    assert.notEqual(isA.is_id, isB.is_id);

    const raporA = JSON.parse((await cagir(a, 'rapor', {})).metin);
    assert.equal(raporA.ozet.toplam, 2);
    // B, A'nin actigi isi gorur; istemci kimligini sunucu baglantidan okumustur (ajanin beyani degil).
    const ayrinti = JSON.parse((await cagir(b, 'rapor', { is_id: isA.is_id })).metin);
    assert.equal(ayrinti.is.ajan, 'arac-a');
    assert.match(ayrinti.is.istemci, /birinci-arac/);
    const ayrintiB = JSON.parse((await cagir(a, 'rapor', { is_id: isB.is_id })).metin);
    assert.match(ayrintiB.is.istemci, /ikinci-arac/);
    // Baglanti olayi loga girer: hangi aracin deftere ulastigi arac cagrisi olmadan da gorulur.
    const baglananlar = readFileSync(join(kok, '.mihenk', 'log.jsonl'), 'utf8').trim().split('\n')
      .map((s) => JSON.parse(s)).filter((l) => l.islem === 'baglanti').map((l) => l.girdi.istemci).sort();
    assert.deepEqual(baglananlar, ['birinci-arac 1.0.0', 'ikinci-arac 1.0.0']);
  } finally {
    await a.close();
    await b.close();
  }
});

test('yeni cag istemcisi (2026-07-28, istek basina kimlik): kimligi yine kayda ve loga girer', async () => {
  // Kok neden kaydi (2026-11-20): Antigravity deftere is acti ama istemci alani bos kaldi; kimlik yalniz eski el sikismadan okunuyordu.
  const kok = kokKur();
  const istemci = new Client({ name: 'yeni-cag-araci', version: '2.0.0' }, { versionNegotiation: { mode: { pin: '2026-07-28' } } });
  await istemci.connect(new StdioClientTransport({ command: process.execPath, args: [BIN, '--kok', kok], stderr: 'pipe' }));
  try {
    const is = JSON.parse((await cagir(istemci, 'is_ac', kayit())).metin);
    const ayrinti = JSON.parse((await cagir(istemci, 'rapor', { is_id: is.is_id })).metin);
    assert.match(String(ayrinti.is.istemci), /yeni-cag-araci 2\.0\.0/);
    const baglananlar = readFileSync(join(kok, '.mihenk', 'log.jsonl'), 'utf8').trim().split('\n')
      .map((s) => JSON.parse(s)).filter((l) => l.islem === 'baglanti').map((l) => l.girdi.istemci);
    assert.deepEqual(baglananlar, ['yeni-cag-araci 2.0.0'], 'baglanti olayi istemci basina bir kez yazilmali');
  } finally {
    await istemci.close();
  }
});

test('KABUL 1 (MCP): kayitsiz baslatma hata olarak doner', async () => {
  const kok = kokKur();
  const a = await baglan('arac', kok);
  try {
    const k = await cagir(a, 'kanit_ekle', { is_id: 41, icerik: 'isi bitirdim' });
    assert.equal(k.hata, true);
    assert.match(k.metin, /KAYIT_YOK/);
    const h = await cagir(a, 'hukum_ver', { is_id: 41 });
    assert.equal(h.hata, true);
    assert.match(h.metin, /KAYIT_YOK/);
    const eksik = await cagir(a, 'is_ac', kayit({ yanlissa: '' }));
    assert.equal(eksik.hata, true);
    assert.match(eksik.metin, /EKSIK_ALAN/);
  } finally {
    await a.close();
  }
});

test('KABUL 2 (MCP): dogrulamasi kalan is kapanmaz; gecen is kapanir', async () => {
  const kok = kokKur();
  const a = await baglan('arac', kok);
  try {
    const kalan = JSON.parse((await cagir(a, 'is_ac', kayit({ dogrulama_komutu: 'node kalir.js' }))).metin);
    await cagir(a, 'kanit_ekle', { is_id: kalan.is_id, icerik: 'Testler gecti, bitti.' });
    const h1 = JSON.parse((await cagir(a, 'hukum_ver', { is_id: kalan.is_id })).metin);
    assert.equal(h1.kapandi, false);
    assert.equal(h1.durum, 'acik');
    assert.equal(h1.dogrulama.cikis_kodu, 1);
    assert.match(h1.mesaj, /DOGRULAMA KALDI/);

    const gecen = JSON.parse((await cagir(a, 'is_ac', kayit())).metin);
    const h2 = JSON.parse((await cagir(a, 'hukum_ver', { is_id: gecen.is_id })).metin);
    assert.equal(h2.kapandi, true);
    assert.equal(h2.durum, 'gecti');

    const celiski = await cagir(a, 'hukum_ver', { is_id: gecen.is_id });
    assert.equal(celiski.hata, true);
    assert.match(celiski.metin, /IS_KAPALI/);
  } finally {
    await a.close();
  }
});

test('karar_yaz (MCP): karar notu kayda girer; karsi gorussuz reddedilir', async () => {
  const kok = kokKur();
  const a = await baglan('arac', kok);
  try {
    const is = JSON.parse((await cagir(a, 'is_ac', kayit())).metin);
    const tamam = await cagir(a, 'karar_yaz', {
      is_id: is.is_id, konu: 'Onbellek', secenekler: ['bellek', 'dosya'], secilen: 'bellek', karsi_gorus: 'Dosya yeniden baslatmada kalir.',
    });
    assert.equal(tamam.hata, false);
    const ret = await cagir(a, 'karar_yaz', { is_id: is.is_id, konu: 'k', secenekler: ['a', 'b'], secilen: 'a', karsi_gorus: '' });
    assert.equal(ret.hata, true);
    assert.match(ret.metin, /EKSIK_ALAN/);
  } finally {
    await a.close();
  }
});

test('sinirli cikti (MCP): uzun donus kesilir, tam metin dosyaya yazilir, yol donuste verilir', async () => {
  const kok = kokKur();
  const a = await baglan('arac', kok);
  try {
    const is = JSON.parse((await cagir(a, 'is_ac', kayit())).metin);
    for (let i = 0; i < 6; i++) {
      await cagir(a, 'kanit_ekle', { is_id: is.is_id, icerik: `not ${i} ` + 'y'.repeat(3900) });
    }
    const r = await cagir(a, 'rapor', { is_id: is.is_id });
    assert.equal(r.hata, false);
    assert.ok(r.metin.length <= 4000, 'donus uzunlugu: ' + r.metin.length);
    // Yol iki bicimden biriyle gelir: JSON donusunde mihenk_kisaltma.tam_metin alani, duz metinde sondaki isaret.
    let yol: string | undefined;
    try {
      yol = (JSON.parse(r.metin) as { mihenk_kisaltma?: { tam_metin?: string } }).mihenk_kisaltma?.tam_metin;
    } catch {
      yol = /Tam metin: (\S+)\]/.exec(r.metin)?.[1];
    }
    assert.ok(yol, 'donuste dosya yolu olmali');
    const tam = JSON.parse(readFileSync(join(kok, yol), 'utf8'));
    assert.equal(tam.kanitlar.length, 6);
  } finally {
    await a.close();
  }
});

// Asama 80 (izlek, 2026-12-11): rapor 6333 karakterdi, ortadan kesilip sona isaret eklenince istemcinin json.loads'u dustu.
test('KABUL uzun JSON donusu kisaltilinca da gecerli JSON kalir; kisaltma bilgisi mihenk_kisaltma alaninda', async () => {
  const kok = kokKur();
  const a = await baglan('arac', kok);
  try {
    const is = JSON.parse((await cagir(a, 'is_ac', kayit())).metin);
    for (let i = 0; i < 40; i++) await cagir(a, 'kanit_ekle', { is_id: is.is_id, icerik: `not ${i} ` + 'y'.repeat(300) });
    const r = await cagir(a, 'rapor', { is_id: is.is_id });
    assert.ok(r.metin.length <= 4000, 'donus uzunlugu: ' + r.metin.length);
    const d = JSON.parse(r.metin) as { is: { id: number }; kanitlar: unknown[]; mihenk_kisaltma: { kisaltildi: boolean; tam_uzunluk: number; tam_metin: string } };
    assert.equal(d.mihenk_kisaltma.kisaltildi, true);
    assert.ok(d.mihenk_kisaltma.tam_uzunluk > 4000);
    assert.equal(d.is.id, is.is_id, 'yapi korunur');
    assert.ok(Array.isArray(d.kanitlar) && d.kanitlar.length < 40, 'dizi kisaltildi');
    assert.equal(JSON.parse(readFileSync(join(kok, d.mihenk_kisaltma.tam_metin), 'utf8')).kanitlar.length, 40);
    // Duz metin (RET) donusu eski bicimi korur.
    const ret = await cagir(a, 'kanit_ekle', { is_id: 999999, icerik: 'z'.repeat(5000) });
    assert.ok(ret.metin.length <= 4000);
  } finally {
    await a.close();
  }
});

// Asama 60 (izlek, 2026-12-11): projenin kendi betiklerinin baslattigi yardimci ajanlar defteri kendiliginden kullanmasin.
test('KABUL MIHENK_DEFTER=kapali oturumda is acilmaz (DEFTER_KAPALI); rapor okunur', async () => {
  const kok = kokKur();
  const istemci = new Client({ name: 'yardimci', version: '1.0.0' });
  await istemci.connect(new StdioClientTransport({ command: process.execPath, args: [BIN, '--kok', kok], stderr: 'pipe',
    env: { ...(process.env as Record<string, string>), MIHENK_DEFTER: 'kapali' } }));
  try {
    const ac = await cagir(istemci, 'is_ac', kayit());
    assert.equal(ac.hata, true);
    assert.match(ac.metin, /DEFTER_KAPALI/);
    const r = await cagir(istemci, 'rapor', {});
    assert.equal(r.hata, false);
  } finally {
    await istemci.close();
  }
});

// Asama 62 (izlek #19): etiketsiz kayit, listede bekleyen isle sorusu ayniysa onun kimligini alir; eslesmiyorsa uyari tasir.
test('KABUL is_ac kuyruk eslesmesi: ayni soru etiketlenir, eslesmeyen kayit uyari alir', async () => {
  const kok = kokKur();
  writeFileSync(join(kok, 'mihenk-isler.json'), JSON.stringify({ isler: [
    { kimlik: 'k1', tur: 'ozellik', soru: 'Yeni uc nokta calisiyor mu?', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node gecer.js' },
    { kimlik: 'k2', tur: 'ozellik', soru: 'Ikinci is', beklenti: 'b', yanlissa: 'y', dogrulama_komutu: 'node gecer.js' },
  ] }));
  const istemci = await baglan('kuyruk', kok);
  try {
    const es = await cagir(istemci, 'is_ac', kayit());
    assert.equal(es.hata, false);
    assert.match(es.metin, /"etiket":\s*"k1"/);
    assert.doesNotMatch(es.metin, /kuyruk_uyarisi/);
    const baska = await cagir(istemci, 'is_ac', kayit({ soru: 'Listede olmayan bir is' }));
    assert.match(baska.metin, /kuyruk_uyarisi/);
    assert.match(baska.metin, /siradaki: \[k1\]/);
  } finally {
    await istemci.close();
  }
});

// Asama 65 (izlek): mihenk sunucu acildiktan sonra yeniden derlenirse calisan sunucu eski kodla surer; donus bunu soyler.
test('KABUL kod diskte degisince defter donusu "oturumu yeniden acin" uyarisi tasir', async () => {
  const { InMemoryTransport } = await import('@modelcontextprotocol/client');
  const { sunucuKur, SURUM_UYARISI } = await import('../src/sunucu.js');
  const { Defter } = await import('../src/defter.js');
  const { utimesSync } = await import('node:fs');
  const kok = kokKur();
  const kod = mkdtempSync(join(tmpdir(), 'mihenk-kod-'));
  writeFileSync(join(kod, 'defter.js'), '// eski');
  const eski = new Date(Date.now() - 60_000);
  utimesSync(join(kod, 'defter.js'), eski, eski);
  const defter = new Defter(kok);
  const sunucu = sunucuKur(defter, kod);
  const [a, b] = InMemoryTransport.createLinkedPair();
  await sunucu.connect(b);
  const istemci = new Client({ name: 'surum', version: '1.0.0' });
  await istemci.connect(a);
  try {
    assert.doesNotMatch((await cagir(istemci, 'rapor', {})).metin, /mihenk_uyarisi/);
    writeFileSync(join(kod, 'defter.js'), '// yeni');
    const r = await cagir(istemci, 'rapor', {});
    assert.ok(r.metin.includes(SURUM_UYARISI.slice(0, 40)), r.metin.slice(0, 200));
  } finally {
    await istemci.close();
    defter.kapat();
  }
});

// Asama 69 (izlek geri bildirimi e): alt ajanin kaydi, onu doguran ust ise baglanir; rapor alt isleri acan istemciyle gosterir.
test('KABUL ust is: alt kayit ust_is ile baglanir, rapor alt isleri istemcisiyle gosterir; olmayan ust is reddedilir', async () => {
  const kok = kokKur();
  const ana = await baglan('ana-ajan', kok);
  const alt = await baglan('ucretsiz-ajan', kok);
  try {
    const ust = JSON.parse((await cagir(ana, 'is_ac', kayit())).metin) as { is_id: number };
    const a = await cagir(alt, 'is_ac', kayit({ soru: 'Alt is', ust_is: ust.is_id }));
    assert.equal(a.hata, false, a.metin);
    const r = await cagir(ana, 'rapor', { is_id: ust.is_id });
    assert.match(r.metin, /"alt_isler"/);
    assert.match(r.metin, /"istemci":\s*"ucretsiz-ajan/);
    const yok = await cagir(alt, 'is_ac', kayit({ soru: 'Yetim', ust_is: 999 }));
    assert.equal(yok.hata, true);
    assert.match(yok.metin, /KAYIT_YOK/);
  } finally {
    await ana.close();
    await alt.close();
  }
});

// Asama 71 (izlek geri bildirimi c): uzun dogrulama arka planda; cagri hemen doner, is sonuca kadar acik, ikinci hukum reddedilir,
// sonuc bitince deftere yazilir.
test('KABUL arka plan dogrulamasi: hemen doner, surerken ikinci hukum reddedilir, bitince is kapanir', async () => {
  const kok = kokKur();
  writeFileSync(join(kok, 'yavas.js'), 'setTimeout(() => process.exit(0), 1500);');
  const istemci = await baglan('arka', kok);
  try {
    const ac = JSON.parse((await cagir(istemci, 'is_ac', kayit({ dogrulama_komutu: 'node yavas.js' }))).metin) as { is_id: number };
    const t0 = Date.now();
    const h = await cagir(istemci, 'hukum_ver', { is_id: ac.is_id, arka_plan: true });
    assert.equal(h.hata, false, h.metin);
    assert.ok(Date.now() - t0 < 1500, 'cagri dogrulamayi beklememeli');
    assert.match(h.metin, /"durum":\s*"acik"/);
    const ikinci = await cagir(istemci, 'hukum_ver', { is_id: ac.is_id });
    assert.match(ikinci.metin, /ARKA_PLAN_SURUYOR/);
    assert.match((await cagir(istemci, 'rapor', { is_id: ac.is_id })).metin, /arka_plan_suruyor/);
    let durum = 'acik';
    for (let i = 0; i < 60 && durum === 'acik'; i++) {
      await new Promise((r) => setTimeout(r, 250));
      durum = (JSON.parse((await cagir(istemci, 'rapor', { is_id: ac.is_id })).metin) as { is: { durum: string } }).is.durum;
    }
    assert.equal(durum, 'gecti');
  } finally {
    await istemci.close();
  }
});

// Asama 78 (izlek): sunucu dosyasina verilen alt komut sessizce 0 ile cikmaz.
test('KABUL bin.js --kok disinda arguman alirsa cli.js\'e yonlendirir ve 2 ile cikar', () => {
  const r = spawnSync(process.execPath, [BIN, 'kuyruk', '--denetle'], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /cli\.js/);
});

// Asama 81 (izlek, 2026-12-11): uzun hukum_ver istemcinin "yanit ya da ilerleme yok" zaman asimina (Claude Code 1800 sn) dusuyordu.
test('KABUL hukum_ver dogrulama surerken istemci isterse ilerleme bildirimi gonderir', async () => {
  const kok = kokKur();
  const a = await baglan('arac', kok);
  try {
    const is = JSON.parse((await cagir(a, 'is_ac', kayit())).metin);
    const ilerlemeler: Array<{ progress: number; message?: string }> = [];
    const r = await a.callTool({ name: 'hukum_ver', arguments: { is_id: is.is_id } }, { onprogress: (p) => ilerlemeler.push(p) });
    assert.notEqual(r.isError, true);
    assert.ok(ilerlemeler.length >= 1, 'en az bir ilerleme bildirimi');
    assert.match(ilerlemeler[0]!.message ?? '', /dogrulamasi suruyor/);
  } finally {
    await a.close();
  }
});
