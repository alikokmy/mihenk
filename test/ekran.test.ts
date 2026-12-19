// Asama 92 kabul olcutu: (1) kullanicinin asil istegi ve is listesi her isin istemine (hazirlik dahil) gider, pencereden kaydedilince
// kaybolmaz; (2) kendi testini gecen ama ekranda hata veren is "gecti" sayilmaz; (3) liste sonunda butun program gercek tarayicida
// gezilir, kopuk sayfa ya da calismayan dugme varsa surucu onarim isini kendisi acar, kullaniciya sorulmaz; (4) saglam program
// sorunsuz gecer, denetlenemeyen program isi kaldirmaz. Tarayici testleri kurulu Edge ya da Chrome ile kosar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AjanTanimi } from '../src/ajanlar.js';
import { ayarYaz } from '../src/ayar.js';
import { ekranBulgulari, ekranDene, ekranGez, girisSayfasi, KISA_GEZINTI, type EkranSonucu } from '../src/ekran.js';
import { fikirIstemi, fikriBol } from '../src/fikir.js';
import { pencereAc } from '../src/pencere.js';
import { listeyiYurut, type ListeIsi } from '../src/surucu.js';

const proje = (dosyalar: Record<string, string>): string => {
  const kok = mkdtempSync(join(tmpdir(), 'mihenk-ekran-'));
  for (const [y, m] of Object.entries(dosyalar)) { mkdirSync(dirname(join(kok, y)), { recursive: true }); writeFileSync(join(kok, y), m); }
  return kok;
};
const sayfa = (govde: string): string => `<!doctype html><meta charset="utf-8"><body>${govde}</body>`;

test('KABUL giris sayfasi: index ya da tek sayfa; sunucu isteyen ya da sayfasiz proje denetlenmez', () => {
  assert.equal(girisSayfasi(proje({ 'index.html': '', 'b.html': '' })), 'index.html');
  assert.equal(girisSayfasi(proje({ 'oyun.html': '' })), 'oyun.html');
  assert.equal(girisSayfasi(proje({ 'a.html': '', 'b.html': '' })), null);
  assert.equal(girisSayfasi(proje({ 'a.py': '' })), null);
  assert.equal(girisSayfasi(proje({ 'index.html': '', 'package.json': '{"scripts":{"dev":"vite"}}' })), null);
});

test('KABUL saglam program sorunsuz: secili sekme, gec calisan dugme ve acilir pencere yanlis alarm vermez', { timeout: 120_000 }, async () => {
  const kok = proje({
    'index.html': sayfa(`<h1>Oyun</h1><button class="a" onclick="sec(this)">Bir</button><button onclick="sec(this)">Iki</button>
      <button onclick="setTimeout(() => document.title = 'x' + Math.random(), 600)">Gec</button><button onclick="alert('merhaba')">Selam</button><a href="ikinci.html">Devam</a>
      <script>function sec(b) { if (b.className === 'a') return; document.querySelectorAll('button').forEach((x) => { if (x.className) x.className = ''; }); b.className = 'a'; }</script>`),
    'ikinci.html': sayfa('<p>Ikinci</p><a href="index.html">Geri</a>'),
  });
  const s = await ekranGez(kok, 'index.html', KISA_GEZINTI);
  assert.equal(s.denetlendi, true, s.neden);
  assert.deepEqual(ekranBulgulari(s), []);
});

test('KABUL bozuk program: tiklayinca hata, etkisiz dugme, yuklenmeyen dosya ve bagsiz sayfa tek tek yazilir', { timeout: 120_000 }, async () => {
  const kok = proje({
    'index.html': sayfa('<button onclick="yok.calis()">Yeni Oyun</button><button>Devam Et</button><script src="eksik.js"></script>'),
    'transfer.html': sayfa('<p>Transfer</p>'),
  });
  const s = await ekranGez(kok, 'index.html', KISA_GEZINTI);
  assert.equal(s.denetlendi, true, s.neden);
  assert.ok(s.hatalar.some((h) => /yok is not defined.*Yeni Oyun/.test(h)), s.hatalar.join('\n'));
  assert.ok(s.hatalar.some((h) => h.includes('eksik.js')), s.hatalar.join('\n'));
  assert.deepEqual(s.etkisiz, ['index.html: Devam Et']);
  assert.deepEqual(s.bagsiz, ['transfer.html']);
  const bos = await ekranGez(proje({ 'index.html': sayfa('') }), 'index.html', KISA_GEZINTI);
  assert.match(bos.hatalar.join(), /bos gorunuyor/);
  const d = await ekranDene(kok, 'index.html', ['yeni oyun']);
  assert.equal(d.tamam, false);
  assert.match(d.metin, /yok is not defined/);
  assert.match((await ekranDene(kok, 'index.html', ['Olmayan'])).metin, /BULUNAMADI/);
});

// --- Surucu: sahte ajanlar, gercek ekran
const BETIKLER = mkdtempSync(join(tmpdir(), 'mihenk-ekran-ajan-'));
const sahte = (ad: string, govde: string): AjanTanimi => {
  const yol = join(BETIKLER, `${ad}.mjs`);
  writeFileSync(yol, `import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const istem = process.argv[2] ?? '';
appendFileSync('istemler.txt', istem + '\\n=====\\n');
const yaz = (d, m) => writeFileSync(d, '<!doctype html><meta charset="utf-8"><body>' + m + '</body>');
${govde}
`);
  return {
    ad, istemci: new RegExp(`^${ad}$`), komutBul: () => ({ program: process.execPath, onEk: [yol] }), argumanlar: (i) => [i],
    kullanimOku: () => undefined, metinOku: (s) => (typeof s === 'string' ? s : JSON.stringify(s)),
  };
};
const FIKIR = 'Heyecanla oynanan, guzel gorunen bir futbol oyunu istiyorum';
const is = (soru: string, dosya: string): ListeIsi => ({ tur: 'ozellik', soru, beklenti: 'ekran gorulur', yanlissa: 'gorulmez', dogrulama_komutu: `node denetle.cjs ${dosya}`, fikir: FIKIR });
const DENETLE = "process.exit(require('fs').existsSync(process.argv[2]) ? 0 : 1);";
const kur = (): string => { const k = proje({ 'denetle.cjs': DENETLE }); ayarYaz(k, { bekci_dongu: false, cikti_temizligi: false }); return k; };

test('KABUL parcalari gecen ama birbirine bagli olmayan program: surucu onarim isini kendisi acar, asil istek her isteme gider', { timeout: 240_000 }, async () => {
  const kok = kur();
  const ajan = sahte('parcaci', `if (istem.includes('ekran.mjs --denet')) yaz('index.html', '<a href="mac.html">Mac</a>');
else if (istem.includes('Yapilacak: Giris')) yaz('index.html', '<button>Mac</button>');
else yaz('mac.html', '<p>Mac</p><a href="index.html">Geri</a>');`);
  const isler = [is('Giris ekranini yap', 'index.html'), is('Mac ekranini yap', 'mac.html')];
  const satirlar: string[] = [];
  const kosu = () => listeyiYurut({ kok, liste: { ajan: 'parcaci', isler }, saklama: 'yok', ajanlar: { parcaci: ajan }, korunanDizinler: [], yaz: (x) => satirlar.push(x) });
  const r = await kosu();
  assert.deepEqual(r.isler.map((x) => x.durum), ['gecti', 'gecti', 'gecti'], JSON.stringify(r.isler) + satirlar.join('\n'));
  assert.match(r.isler[2]!.kimlik, /^ekran-[0-9a-f]{8}-1$/);
  const istemler = readFileSync(join(kok, 'istemler.txt'), 'utf8').split('=====').filter((x) => x.trim());
  assert.equal(istemler.length, 3);
  for (const i of istemler) assert.ok(i.includes(FIKIR), i);
  assert.match(istemler[1]!, /bitti: Giris ekranini yap\n>> BU IS: Mac ekranini yap/);
  assert.match(istemler[2]!, /mac\.html/, 'onarim isi bulguyu tasir');
  assert.deepEqual(readdirSync(join(kok, '.mihenk', 'ciktilar')).filter((x) => /^ekran-\d/.test(x)), [], 'tarayici profili silinir');
  // Pencere eklenen isi gosterir; liste yeniden baslatilinca saglam program icin yeni is acilmaz.
  writeFileSync(join(kok, 'mihenk-isler.json'), JSON.stringify({ ajan: 'parcaci', isler }));
  assert.deepEqual((await kosu()).isler.map((x) => x.atlandi), [true, true]);
  const p = await pencereAc(kok, { port: 0, dosyaAcici: () => {} });
  const api = (yol: string, govde?: unknown): Promise<any> => new Promise((ok, red) => {
    const q = request({ host: '127.0.0.1', port: p.port, path: yol, method: govde === undefined ? 'GET' : 'POST', headers: { 'x-mihenk-anahtar': p.anahtar, 'content-type': 'application/json' } }, (res) => { let s = ''; res.on('data', (x) => (s += x)); res.on('end', () => ok(JSON.parse(s))); });
    q.on('error', red); if (govde !== undefined) q.write(JSON.stringify(govde)); q.end();
  });
  try {
    assert.deepEqual((await api('/api/liste-durum')).map((x: { durum: string }) => x.durum), ['gecti', 'gecti', 'gecti']);
    await api('/api/liste', { isler, ajan: 'parcaci' });
    assert.equal((await api('/api/liste')).isler[0].fikir, FIKIR, 'fikir pencereden kaydedilince kaybolmaz');
  } finally { await p.kapat(); }
});

test('KABUL kendi testini gecen ama ekranda hata veren is gecmez; hata sonraki denemenin devir notuna gider', { timeout: 240_000 }, async () => {
  const kok = kur();
  const ajan = sahte('hatali', `if (istem.includes('gercek tarayicida hata veriyor')) yaz('index.html', '<p>Tamam</p>'); else yaz('index.html', '<p>Oyun</p><script>bozuk.ac()</script>');`);
  const r = await listeyiYurut({ kok, liste: { ajan: 'hatali', isler: [is('Giris ekranini yap', 'index.html')] }, saklama: 'yok', ajanlar: { hatali: ajan }, korunanDizinler: [], yaz: () => {} });
  assert.equal(r.isler.length, 1);
  assert.equal(r.isler[0]!.durum, 'gecti');
  assert.equal(r.isler[0]!.deneme, 2);
  const inatci = sahte('inatci', `yaz('index.html', '<p>Oyun</p><script>bozuk.ac()</script>');`);
  const kok2 = kur();
  const r2 = await listeyiYurut({ kok: kok2, liste: { ajan: 'inatci', isler: [is('Giris ekranini yap', 'index.html')] }, saklama: 'yok', ajanlar: { inatci }, korunanDizinler: [], yaz: () => {} });
  assert.deepEqual(r2.isler.map((x) => x.durum), ['belirsiz', 'kaldi'], JSON.stringify(r2.isler));
  assert.equal(r2.ozet.gecti, 0, 'acilmayan program "gecti" diye bitmez');
});

test('KABUL denetlenemeyen ekran isi kaldirmaz, neden bir kez yazilir; onceden var olan hata yeni isi kaldirmaz; fikirsiz listede ekran denenmez', { timeout: 120_000 }, async () => {
  const ajan = sahte('yapan', `yaz('index.html', '<p>x</p>'); yaz('mac.html', '<p>x</p>');`);
  const kos = async (kok: string, isler: ListeIsi[], ekranKos: () => Promise<EkranSonucu>): Promise<{ durumlar: string[]; satirlar: string[] }> => {
    const satirlar: string[] = [];
    const r = await listeyiYurut({ kok, liste: { ajan: 'yapan', isler }, saklama: 'yok', ajanlar: { yapan: ajan }, korunanDizinler: [], yaz: (x) => satirlar.push(x), ekranKos });
    return { durumlar: r.isler.map((x) => x.durum), satirlar };
  };
  const bos = { hatalar: [], etkisiz: [], bagsiz: [], tiklanan: 0 };
  const isler = [is('Bir', 'index.html'), is('Iki', 'mac.html')];
  const a = await kos(kur(), isler, async () => ({ ...bos, denetlendi: false, neden: 'tarayici yok' }));
  assert.deepEqual(a.durumlar, ['gecti', 'gecti']);
  assert.equal(a.satirlar.filter((x) => x.includes('tarayici yok')).length, 1);
  const kok = kur();
  writeFileSync(join(kok, 'index.html'), 'eski');
  let cagri = 0;
  const b = await kos(kok, isler, async () => ({ ...bos, denetlendi: true, hatalar: ++cagri <= 3 ? [`eski hata ${cagri} [yer ${cagri}]`] : [] }));
  assert.deepEqual(b.durumlar, ['gecti', 'gecti']);
  assert.equal(cagri, 4, 'taban, iki is, liste sonu');
  const c = await kos(kur(), isler.map(({ fikir: _f, ...x }) => x), async () => { throw new Error('cagrilmamali'); });
  assert.deepEqual(c.durumlar, ['gecti', 'gecti']);
  assert.equal(existsSync(join(kok, '.mihenk', 'ekran.mjs')), true);
});

test('KABUL plan: istem butun programi ister, cikan her is asil istegi tasir', async () => {
  assert.match(fikirIstemi('x', []), /tek bir programin parcalaridir/);
  assert.match(fikirIstemi('x', []), /hicbirini atlama/);
  const tanim = { ad: 't', argumanlar: () => [] } as unknown as AjanTanimi;
  const r = await fikriBol({ kok: proje({}), fikir: FIKIR, tanim, kosucu: async () => ({ son_metin: '{"isler":[{"tur":"ozellik","soru":"a","beklenti":"b","yanlissa":"c"}]}', sure_ms: 1, kullanim: { girdi: 0, onbellek_okuma: 0, onbellek_yazma: 0, cikti: 0, maliyet_usd: null, model: null } }) });
  assert.equal(r.tamam && r.isler[0]!.fikir, FIKIR);
});
