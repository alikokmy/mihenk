// Asama 93 kabul olcutu (kullanici tasarimi 2026-12-19): kisa istek islere bolunmeden once kapsama acilir; kullanici basliklari gorur,
// cikarir, ekler; secilmeyen baslik bolmeye gitmez, eklenen her ise tasinir; isi cikmayan baslik sessizce dusmez (bir kez daha sorulur,
// yine cikmazsa adiyla soylenir). Kapsam istenmeden dogrudan bolme eskisi gibi calisir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLAUDE, type AjanTanimi } from '../src/ajanlar.js';
import { butunMetni, fikriBol } from '../src/fikir.js';
import { istegeEkle, kapsamAyikla, kapsamCikar, kapsamIstemi, type KapsamBasligi } from '../src/kapsam.js';
import { pencereAc } from '../src/pencere.js';
import { PENCERE_SAYFASI } from '../src/pencere-sayfa.js';
import type { HazirlikKosusu } from '../src/test-once.js';

const FIKIR = 'Kucuk dukkanim icin stok takip programi istiyorum';
const tanim = { ad: 't', argumanlar: () => [] } as unknown as AjanTanimi;
const kosu = (o: unknown): HazirlikKosusu => ({ son_metin: typeof o === 'string' ? o : `Sonuc: ${JSON.stringify(o)} bitti`, sure_ms: 1, kullanim: { girdi: 0, onbellek_okuma: 0, onbellek_yazma: 0, cikti: 0, maliyet_usd: null, model: null } });
const b = (ad: string, oncelik: string, ek: object = {}): Record<string, unknown> => ({ ad, grup: 'Depo', oncelik, istendi: false, ozellikler: [`${ad} ozelligi`], olculer: [`${ad} olcusu`], ...ek });
const is = (soru: string, basliklar?: number[]): Record<string, unknown> => ({ tur: 'ozellik', soru, beklenti: 'b', yanlissa: 'y', ...(basliklar ? { basliklar } : {}) });

test('KABUL kapsam okunur: bozuk baslik atilir, oncelik sirasina girer; baslik ve ozellik sayisi sinirsiz', async () => {
  const metin = `{"kapsam": bozuk} ${JSON.stringify({ kapsam: { alan: 'stok', kaynaklar: ['a.com', 3], basliklar: [b('Rapor', 'ek'), b('Barkod', 'ek', { istendi: true }), b('Sayim', 'uydurma'), b('Urun', 'temel'), { ad: 'Bos', ozellikler: [] }] } })}`;
  const k = kapsamAyikla(metin)!;
  assert.deepEqual(k.basliklar.map((x) => `${x.ad}:${x.oncelik}`), ['Urun:temel', 'Sayim:onemli', 'Rapor:ek', 'Barkod:ek']);
  assert.deepEqual(k.kaynaklar, ['a.com']);
  const cok = { kapsam: { basliklar: Array.from({ length: 60 }, (_, i) => b(`b${i}`, 'temel', { ozellikler: Array.from({ length: 40 }, (_x, n) => `o${n}`) })) } };
  assert.equal(kapsamAyikla(JSON.stringify(cok))!.basliklar.length, 60, 'sayi siniri yok');
  assert.equal(kapsamAyikla(JSON.stringify(cok))!.basliklar[0]!.ozellikler.length, 40);
  assert.equal(kapsamAyikla('plan yok'), null);
  let yer = '';
  const r = await kapsamCikar({ fikir: FIKIR, dosyalar: ['a.py'], tanim, kosucu: async (_t, istem, cwd) => { yer = cwd; assert.ok(istem.includes(FIKIR) && istem.includes('a.py')); return kosu('olmadi'); } });
  assert.equal(r.tamam, false);
  assert.equal(existsSync(yer), false, 'planlama klasoru silinir');
});

test('KABUL eksik kalmayana dek kendine sorar: yeni baslik cikmayinca durur, yinelenen baslik eklenmez', async () => {
  const yanitlar = [[b('Urun', 'temel')], [b('urun', 'temel'), b('Sayim', 'temel')], [b('Uyari', 'onemli')], [], []].map((basliklar) => ({ kapsam: { alan: 'stok', basliklar } }));
  const istemler: string[] = [];
  const r = await kapsamCikar({ fikir: FIKIR, dosyalar: [], tanim, kosucu: async (_t, i) => { istemler.push(i); return kosu(yanitlar[istemler.length - 1]); } });
  assert.deepEqual(r.tamam && r.kapsam.basliklar.map((x) => x.ad), ['Urun', 'Sayim', 'Uyari']);
  // Durmadan once istek denetimi icin bir tur daha sorulabilir (Asama 102).
  assert.ok(istemler.length >= 4, String(istemler.length));
  assert.match(istemler[3]!, /- \[Depo\] Uyari: Uyari ozelligi/);
});

test('KABUL buyuk kapsam parca parca bolunur, hicbir baslik atilmaz; uzun listede ajan kendi isini gorur', async () => {
  const kapsam = Array.from({ length: 40 }, (_, i) => b(`Baslik${i}`, 'temel', { ozellikler: ['x'.repeat(900)] })) as unknown as KapsamBasligi[];
  let oturum = 0;
  const r = await fikriBol({ kok: mkdtempSync(join(tmpdir(), 'mihenk-kapsam-')), fikir: FIKIR, tanim, kapsam, kosucu: async (_t, i) => {
    oturum++; assert.ok(i.length < 20_000, String(i.length));
    return kosu({ isler: [...i.matchAll(/^(\d+)\. (Baslik\d+) /gm)].map((m) => is(`${m[2]} yap`, [Number(m[1])])) });
  } });
  assert.equal(r.tamam && r.isler.length, 40);
  assert.deepEqual(r.tamam && r.acikta, []);
  assert.ok(oturum > 1);
  const isler = Array.from({ length: 300 }, (_, i) => ({ fikir: FIKIR, soru: `is ${i} ${'y'.repeat(100)}` }));
  const m = butunMetni(isler[200]!, isler, (i) => i < 200).join('\n');
  assert.match(m, />> BU IS: is 200/); assert.match(m, /bitti: is 199/); assert.match(m, /sonra: is 201/); assert.ok(m.length < 8000);
});

test('KABUL istem uzmanlik, benzer programlar, olcu ve oncelik ister; kaynak uydurmayi yasaklar; Claude planlamada web\'de arayabilir, dosya yazamaz', () => {
  const i = kapsamIstemi(FIKIR, []);
  for (const x of [/uzmani gibi/, /Gercek hayatta/, /bilinen programlar/, /olculebilir/, /oncelik/, /Kaynak uydurma/]) assert.match(i, x);
  const a = CLAUDE.planlamaArgumanlari!('x');
  assert.ok(a.includes('WebSearch'));
  for (const yasak of ['Edit', 'Write', 'Bash', 'acceptEdits']) assert.ok(!a.includes(yasak), yasak);
});

test('KABUL bolme: kapsam isteme girer; isi olmayan baslik icin bir kez daha sorulur, yine cikmazsa adiyla doner; ek istek her iste', async () => {
  const kapsam = ['Urun', 'Sayim', 'Uyari'].map((x) => b(x, 'temel')) as unknown as KapsamBasligi[];
  const istemler: string[] = [];
  const yanitlar = [{ isler: [is('Urun ekle', [1])] }, { isler: [is('Say', [1])] }];
  const r = await fikriBol({ kok: mkdtempSync(join(tmpdir(), 'mihenk-kapsam-')), fikir: istegeEkle(FIKIR, 'Barkod da okusun'), tanim, kapsam, kosucu: async (_t, istem) => { istemler.push(istem); return kosu(yanitlar.shift()); } });
  assert.equal(r.tamam, true);
  if (!r.tamam) return;
  assert.deepEqual(r.isler.map((x) => x.soru), ['Urun ekle', 'Say']);
  assert.deepEqual(r.acikta, ['Uyari']);
  assert.ok(r.isler.every((x) => x.fikir!.includes('Barkod da okusun') && !('basliklar' in x)));
  assert.equal(istemler.length, 2);
  assert.match(istemler[0]!, /Sayim olcusu/);
  assert.ok(!istemler[1]!.includes('1. Urun') && istemler[1]!.includes('1. Sayim') && istemler[1]!.includes('- Urun ekle'));
  // Kapsamsiz bolme: tek istem, is sayisi sinirsiz.
  let sayi = 0;
  const d = await fikriBol({ kok: mkdtempSync(join(tmpdir(), 'mihenk-kapsam-')), fikir: FIKIR, tanim, kosucu: async (_t, istem) => { sayi++; assert.ok(!istem.includes('KAPSAM')); return kosu({ isler: Array.from({ length: 20 }, (_, n) => is(`s${n}`)) }); } });
  assert.equal(d.tamam && d.isler.length, 20);
  assert.equal(sayi, 1);
});

test('KABUL pencere: kapsam cikar, sayfa yenilense de durur; secilen basliklar ve ek istekle islere boler; soru bir kez, engellemeden', { timeout: 60_000 }, async () => {
  const betik = `const i = process.argv[1]; const yaz = (o) => console.log(JSON.stringify(o));
if (i.includes('KAPSAM adimidir')) yaz({ kapsam: { alan: 'stok', basliklar: [${JSON.stringify(b('Urun', 'temel'))}, ${JSON.stringify(b('Rapor', 'onemli'))}] } });
else yaz({ isler: [{ tur: 'ozellik', soru: [i.includes('1. Urun'), i.includes('Rapor'), i.includes('Barkod')].join(), beklenti: 'b', yanlissa: 'y', basliklar: [1] }] });`;
  const ajan: AjanTanimi = { ad: 'planci', istemci: /^planci$/, komutBul: () => ({ program: process.execPath, onEk: ['-e', betik] }), argumanlar: (i) => [i], kullanimOku: () => undefined, metinOku: (s) => (typeof s === 'string' ? s : JSON.stringify(s)) };
  const p = await pencereAc(mkdtempSync(join(tmpdir(), 'mihenk-kapsam-p-')), { port: 0, dosyaAcici: () => {}, ajanlar: { planci: ajan } });
  const api = (yol: string, govde?: unknown): Promise<any> => new Promise((ok, red) => {
    const q = request({ host: '127.0.0.1', port: p.port, path: yol, method: govde === undefined ? 'GET' : 'POST', headers: { 'x-mihenk-anahtar': p.anahtar, 'content-type': 'application/json' } }, (res) => { let s = ''; res.on('data', (x) => (s += x)); res.on('end', () => ok(JSON.parse(s))); });
    q.on('error', red); if (govde !== undefined) q.write(JSON.stringify(govde)); q.end();
  });
  const bekle = async (): Promise<any> => { for (;;) { const f = await api('/api/fikir'); if (!f.calisiyor) return f; await new Promise((r) => setTimeout(r, 100)); } };
  try {
    await api('/api/fikir', { fikir: FIKIR, kip: 'kapsam' });
    const f = await bekle();
    assert.equal(f.tamam, true, JSON.stringify(f));
    assert.equal(f.fikir, FIKIR);
    await api('/api/fikir', { fikir: FIKIR, kapsam: [{ ...f.kapsam.basliklar[0], secili: true }], ek: 'Barkod da okusun' });
    const g = await bekle();
    assert.equal(g.isler[0].soru, 'true,false,true', 'secilen gider, secilmeyen gitmez, ek gider');
  } finally { await p.kapat(); }
  assert.match(PENCERE_SAYFASI, /p_kp_soru/);
});
