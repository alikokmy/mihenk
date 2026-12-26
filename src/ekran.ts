// Ekran denetimi (Asama 92): "gecti" denen is ekranda bozuk olabilir. Asama 91 dumaninda 12 isin 12'si kendi komut testinden gecti ama
// oyun oynanmiyordu: dugme bir sey yapmiyor, sayfalar birbirine bagli degil, sayfa acilirken hata veriyor. Burada program kullanicinin
// yaptigi gibi gercek tarayicida (bilgisayarda kurulu Edge ya da Chrome, gorunmez pencere) acilir ve dugmelere basilir.
// Bakilanlar yalniz kesin olanlar: JavaScript hatasi, yuklenemeyen dosya, bos sayfa, hicbir sey yapmayan dugme, girise baglanmamis sayfa.
// Programin istenen seye benzeyip benzemedigine bakmaz; onu bilemez.
// Yalniz giris sayfasi cift tikla acilan projelerde calisir; sunucu isteyen projede (package.json "dev" / "start") ve tarayici yoksa
// denetim atlanir ve nedeni yazilir: denetlenememek isi kaldirmaz.
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Browser, Page } from 'playwright-core';
import { dosyaParcalari, type Parcalar } from './parca.js';
import { araliktanAdlar, IZ_ORTAMI, type HamIz } from './secim.js';

/** Her isten sonraki kisa gezinti ve liste sonundaki uzun gezinti: en cok tiklama ve sure (ms). */
export const KISA_GEZINTI = { tik: 25, sure: 30000 };
export const UZUN_GEZINTI = { tik: 120, sure: 120000 };
/** Ekran denetimi surecinin zaman asimi (saniye). */
export const EKRAN_ZAMAN_ASIMI_SN = 240;
/** Sayfa acildiktan ve tiklamadan sonra ekranin yerlesmesi icin beklenen sure (ms). */
const ACILIS_BEKLEME_MS = 700;
const TIK_BEKLEME_MS = 250;
/** Testte aranan oge bu surede gelmezse adim kalir (Playwright'in 30 saniyesi, yuzlerce tiklamada saatler eder). */
const TEST_OGE_BEKLEME_MS = 5_000;
/** Testte program en cok bu kadar acik kalir; kalan test, kim kosarsa kossun (surucu, ajan, kullanici) saatlerce surmez. */
const TEST_PROGRAM_SURE_MS = 180_000;
/** Etkisiz gorunen dugmeye, gec is yapan program icin verilen ek sure (ms). */
const ETKISIZ_BEKLEME_MS = 900;
const SAYFA_ZAMAN_ASIMI_MS = 10000;
/** Ustu ortulu ya da surekli kayan dugme icin en cok bekleme (ms). */
const TIK_ZAMAN_ASIMI_MS = 1500;

export const EKRAN_MODULU = fileURLToPath(new URL('./ekran.js', import.meta.url));
export const EKRAN_BETIGI = fileURLToPath(new URL('./ekran-bin.js', import.meta.url));

export interface EkranSonucu {
  denetlendi: boolean;
  /** Denetlenmediyse nedeni. */
  neden?: string;
  hatalar: string[];
  etkisiz: string[];
  bagsiz: string[];
  tiklanan: number;
  /** Hatanin gectigi proje satirlari (hata -> dosya, satir metni): nedenin yeni mi eski mi oldugu buradan anlasilir (neden.ts). */
  yerler?: Record<string, Array<{ dosya: string; metin: string }>>;
}

const SAYFA = /\.html?$/i;
const TEST_SAYFASI = /(^|[._-])test([._-]|$)/i;

const kokSayfalari = (kok: string): string[] => {
  try {
    return readdirSync(kok, { withFileTypes: true }).filter((d) => d.isFile() && SAYFA.test(d.name) && !TEST_SAYFASI.test(d.name.replace(SAYFA, ''))).map((d) => d.name).sort();
  } catch {
    return [];
  }
};

/** Cift tikla acilan giris sayfasi; yoksa ya da proje sunucu istiyorsa null. */
export function girisSayfasi(kok: string): string | null {
  try {
    const p = JSON.parse(readFileSync(join(kok, 'package.json'), 'utf8')) as { scripts?: Record<string, string> };
    if (p.scripts?.dev || p.scripts?.start) return null;
  } catch {
    // package.json yok
  }
  // Adinda kabuk karakteri olan sayfa dogrulama komutuna yazilamaz (dogrulama.ts komutuCoz).
  const s = kokSayfalari(kok).filter((x) => /^[\p{L}\p{N} _.-]+$/u.test(x));
  return s.find((x) => /^index\.html?$/i.test(x)) ?? (s.length === 1 ? s[0]! : null);
}

/** Adi projedeki baska hicbir sayfada ya da betikte gecmeyen sayfalar: kullanici oraya ulasamaz. */
export function bagsizSayfalar(kok: string, giris: string): string[] {
  const metinler = new Map<string, string>();
  const gez = (d: string, on: string, derinlik: number): void => {
    for (const g of readdirSync(d, { withFileTypes: true })) {
      if (g.name.startsWith('.') || /^(node_modules|tests?|__tests__)$/i.test(g.name)) continue;
      if (g.isDirectory()) { if (derinlik > 0) gez(join(d, g.name), `${on}${g.name}/`, derinlik - 1); }
      else if (/\.(html?|m?js)$/i.test(g.name) && !/\.test\./i.test(g.name)) metinler.set(on + g.name, readFileSync(join(d, g.name), 'utf8'));
    }
  };
  gez(kok, '', 3);
  return kokSayfalari(kok).filter((s) => s !== giris && ![...metinler].some(([ad, m]) => ad !== s && m.includes(s)));
}

async function tarayiciAc(): Promise<Browser | string> {
  const { chromium } = await import('playwright-core');
  let son = '';
  for (const kanal of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel: kanal, headless: true });
    } catch (e) {
      son = e instanceof Error ? e.message.split('\n')[0]! : String(e);
    }
  }
  return `tarayici acilamadi (Edge ya da Chrome gerekir): ${son}`;
}

const tek = (s: string, n = 160): string => { const d = s.replace(/\s+/g, ' ').trim(); return d.length <= n ? d : `${d.slice(0, n - 3)}...`; };

/** Sayfaya konan sayac: ekrandaki her degisiklik, kayit (localStorage) ve pencere cagrisi etki sayilir. */
const SAYAC = `(() => {
  if (window.__mihenk) return; window.__mihenk = { n: 0 };
  const art = () => { window.__mihenk.n++; };
  new MutationObserver(art).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  document.addEventListener('scroll', art, true);
  for (const a of ['setItem', 'removeItem', 'clear']) { const e = Storage.prototype[a]; Storage.prototype[a] = function (...x) { art(); return e.apply(this, x); }; }
  for (const a of ['fillRect', 'clearRect', 'drawImage', 'fill', 'stroke', 'fillText']) { const e = CanvasRenderingContext2D.prototype[a]; CanvasRenderingContext2D.prototype[a] = function (...x) { art(); return e.apply(this, x); }; }
})()`;

interface Oge { no: number; ad: string; dugme: boolean; baglanti: string }

/** Gorunen ve uste baska sey binmemis tiklanabilir ogeler; her birine gecici bir numara konur. */
const OGELER = `(() => {
  document.querySelectorAll('[data-mihenk-no]').forEach((e) => e.removeAttribute('data-mihenk-no'));
  const aday = [...document.querySelectorAll('button,a[href],input[type=button],input[type=submit],[role=button],[onclick]')];
  for (const e of document.querySelectorAll('div,li,tr,td,span,label,img')) if (getComputedStyle(e).cursor === 'pointer' && !(e.parentElement && getComputedStyle(e.parentElement).cursor === 'pointer') && !e.closest('button,a')) aday.push(e);
  const cikan = [];
  for (const e of new Set(aday)) {
    const k = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (k.width < 4 || k.height < 4 || s.visibility === 'hidden' || s.pointerEvents === 'none' || e.disabled || e.getAttribute('aria-disabled') === 'true') continue;
    if (k.top >= 0 && k.bottom <= innerHeight && k.left >= 0 && k.right <= innerWidth) {
      const u = document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2);
      if (u && u !== e && !e.contains(u) && !u.contains(e)) continue;
    }
    const no = cikan.length; e.setAttribute('data-mihenk-no', String(no));
    cikan.push({ no, ad: (e.innerText || e.value || e.getAttribute('aria-label') || e.title || e.id || e.tagName).replace(/\\s+/g, ' ').trim().slice(0, 60),
      dugme: e.matches('button,input[type=button],input[type=submit],[role=button]'), baglanti: e.tagName === 'A' ? e.getAttribute('href') || '' : '' });
    if (cikan.length >= 150) break;
  }
  return cikan;
})()`;

const BOS_MU = `(() => !document.body || (document.body.innerText.trim() === '' && !document.querySelector('canvas,img,svg,video,input')))()`;
/** Bos metin kutularini doldurur: "ad girin" adiminda gezinti takilmaz. */
const DOLDUR = `(() => { for (const e of document.querySelectorAll('input:not([type]),input[type=text],textarea')) if (!e.value && !e.disabled && !e.readOnly) { e.value = 'Deneme'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } })()`;

const sayi = (p: Page): Promise<number> => p.evaluate('window.__mihenk ? window.__mihenk.n : -1').then(Number, () => -1);

async function sayfaHazirla(b: Browser, hataYaz: (m: string, yigin?: string) => void): Promise<{ sayfa: Page; iletiSayisi(): number }> {
  const baglam = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await baglam.addInitScript(SAYAC);
  const sayfa = await baglam.newPage();
  sayfa.setDefaultTimeout(SAYFA_ZAMAN_ASIMI_MS);
  let ileti = 0;
  sayfa.on('pageerror', (e) => hataYaz(tek(String(e)), e.stack));
  sayfa.on('requestfailed', (r) => { if (r.url().startsWith('file:')) hataYaz(`dosya yuklenemedi: ${basename(decodeURIComponent(r.url().split(/[?#]/)[0]!))}`); });
  sayfa.on('dialog', (d) => { ileti++; void d.accept(d.defaultValue() || 'Deneme').catch(() => {}); });
  sayfa.on('popup', (y) => { ileti++; void y.close().catch(() => {}); });
  sayfa.on('download', () => { ileti++; });
  return { sayfa, iletiSayisi: () => ileti };
}

const adres = (kok: string, giris: string): string => pathToFileURL(join(kok, giris)).href;
const sayfaAdi = (p: Page): string => basename(decodeURIComponent(p.url().split(/[?#]/)[0]!));

/** Hata yiginindaki proje satirlari; sayfa yerel dosyadan acildigi icin satir metni diskten okunur. */
function yiginSatirlari(kok: string, yigin: string): Array<{ dosya: string; metin: string }> {
  const taban = `${pathToFileURL(kok).href}/`;
  return [...yigin.matchAll(/(file:\/\/\/[^\s()]+?):(\d+):\d+/g)].flatMap((m) => {
    if (!m[1]!.startsWith(taban)) return [];
    const dosya = decodeURIComponent(m[1]!.slice(taban.length).split(/[?#]/)[0]!);
    try {
      return [{ dosya, metin: (readFileSync(join(kok, dosya), 'utf8').split('\n')[Number(m[2]) - 1] ?? '').trim().slice(0, 300) }];
    } catch {
      return [];
    }
  });
}

/** Programi acar, en az basilmis dugmeden baslayarak gezer. Belirlenimci bir sira izler; program rastgeleyse yol degisebilir. */
export async function ekranGez(kok: string, giris: string, sinir: { tik: number; sure: number }): Promise<EkranSonucu> {
  const sonuc: EkranSonucu = { denetlendi: false, hatalar: [], etkisiz: [], bagsiz: [], tiklanan: 0 };
  if (!existsSync(join(kok, giris))) return { ...sonuc, denetlendi: true, hatalar: [`giris sayfasi yok: ${giris}`] };
  const b = await tarayiciAc();
  if (typeof b === 'string') return { ...sonuc, neden: b };
  const son = Date.now() + sinir.sure;
  const hatalar = new Set<string>();
  let nerede = `${giris} acilirken`;
  const basim = new Map<string, number>();
  const etki = new Map<string, boolean>();
  const yeniden = new Map<string, number>();
  const etkiliSayfalar = new Set<string>();
  let sonEtkili: string | null = null;
  try {
    const { sayfa, iletiSayisi } = await sayfaHazirla(b, (m, yigin) => {
      const h = `${m} [${nerede}]`;
      hatalar.add(h);
      const y = yiginSatirlari(kok, yigin ?? '');
      if (y.length) (sonuc.yerler ??= {})[h] = y;
    });
    const basaDon = async (): Promise<void> => { nerede = `${giris} acilirken`; await sayfa.goto(adres(kok, giris)); await sayfa.waitForTimeout(ACILIS_BEKLEME_MS); };
    await basaDon();
    if (await sayfa.evaluate(BOS_MU)) hatalar.add(`sayfa bos gorunuyor [${giris}]`);
    let donus = 0;
    let donusteGorulen = -1;
    while (sonuc.tiklanan < sinir.tik && Date.now() < son) {
      await sayfa.evaluate(DOLDUR).catch(() => {});
      const ogeler = (await sayfa.evaluate(OGELER).catch(() => [])) as Oge[];
      const yer = sayfaAdi(sayfa);
      // Ayni duzendeki dugmeler (sayilari farkli satirlar) tek dugme sayilir: liste uzun diye gezinti orada kalmaz.
      const aday = ogeler.filter((o) => !/^(https?:|mailto:|tel:)/i.test(o.baglanti)).map((o) => ({ ...o, anahtar: `${yer}: ${o.ad.replace(/\d+/g, '#') || '(adsiz)'}` }))
        .sort((x, y) => (basim.get(x.anahtar) ?? 0) - (basim.get(y.anahtar) ?? 0) || x.no - y.no);
      // Secili sekmeye basmak bir sey degistirmez: etkisiz gorunen dugme, ayni sayfada baska dugme ekrani degistirince hemen yeniden denenir.
      const supheli: (typeof aday)[number] | undefined = sonEtkili === null ? undefined : aday.find((o) => o.dugme && etki.get(o.anahtar) === false && o.anahtar !== sonEtkili && (yeniden.get(o.anahtar) ?? 0) < 2);
      if (supheli) yeniden.set(supheli.anahtar, (yeniden.get(supheli.anahtar) ?? 0) + 1);
      sonEtkili = null;
      const s: (typeof aday)[number] | undefined = supheli ?? aday[0];
      // Burada yeni bir sey kalmadiysa basa donulur; her donuste ayni dugmelere bir kez daha basilabilir (baska yola girmek icin).
      if (!s || (!supheli && (basim.get(s.anahtar) ?? 0) >= 2 + donus)) {
        if (++donus > 3 || (donus > 1 && basim.size === donusteGorulen)) break; // son turda yeni bir sey cikmadi
        donusteGorulen = basim.size;
        await basaDon();
        continue;
      }
      nerede = `${yer}, "${tek(s.ad, 40)}" tiklaninca`;
      const onceSayi = await sayi(sayfa);
      await sayfa.waitForTimeout(60);
      const kendiliginden = (await sayi(sayfa)) !== onceSayi; // surekli degisen ekran: etkisizlik anlasilamaz
      const baz = await sayi(sayfa), bazAdres = sayfa.url(), bazIleti = iletiSayisi(), bazHata = hatalar.size;
      basim.set(s.anahtar, (basim.get(s.anahtar) ?? 0) + 1);
      sonuc.tiklanan++;
      try {
        await sayfa.click(`[data-mihenk-no="${s.no}"]`, { timeout: TIK_ZAMAN_ASIMI_MS });
      } catch {
        etki.set(s.anahtar, true); // tiklanamayan oge icin hukum yok
        continue;
      }
      await sayfa.waitForTimeout(TIK_BEKLEME_MS);
      const degisti = async (): Promise<boolean> => kendiliginden || (await sayi(sayfa)) !== baz || sayfa.url() !== bazAdres || iletiSayisi() !== bazIleti || hatalar.size !== bazHata;
      let oldu = await degisti();
      if (!oldu) { await sayfa.waitForTimeout(ETKISIZ_BEKLEME_MS); oldu = await degisti(); }
      if (s.dugme) etki.set(s.anahtar, (etki.get(s.anahtar) ?? false) || oldu);
      if (oldu && !kendiliginden && hatalar.size === bazHata && sayfa.url() === bazAdres) { sonEtkili = s.anahtar; etkiliSayfalar.add(yer); }
      if (!sayfa.url().startsWith('file:')) await basaDon();
    }
    sonuc.denetlendi = true;
  } catch (e) {
    if (!b.isConnected()) return { ...sonuc, neden: 'tarayici kapandi' };
    hatalar.add(`sayfa acilamadi ya da yanit vermiyor: ${tek(e instanceof Error ? e.message : String(e))} [${nerede}]`);
    sonuc.denetlendi = true;
  } finally {
    await b.close().catch(() => {});
  }
  // En az iki kez basilmis ve hicbirinde etkisi olmamis dugme. Sayfada ekrani degistiren baska dugme varsa, onun ardindan da denenmis olmali.
  sonuc.etkisiz = [...etki].filter(([k, v]) => !v && (basim.get(k) ?? 0) >= 2 && (yeniden.has(k) || ![...etkiliSayfalar].some((y) => k.startsWith(`${y}: `)))).map(([k]) => k);
  sonuc.hatalar = [...hatalar];
  sonuc.bagsiz = bagsizSayfalar(kok, giris);
  return sonuc;
}

/** Hatanin yerinden bagimsiz ozu: ayni hata baska dugmede gorulunce yeni sayilmaz. */
export const hataOzu = (h: string): string => h.replace(/ \[[^\]]*\]$/, '').replace(/\d+/g, '#');

/** Kullanicinin diliyle bulgular; bos liste: sorun gorulmedi. */
export function ekranBulgulari(s: EkranSonucu): string[] {
  return [
    ...s.hatalar.map((h) => `Ekranda hata: ${h}`),
    ...s.etkisiz.map((d) => `Dugme hicbir sey yapmiyor: ${d}`),
    ...s.bagsiz.map((d) => `Sayfa programa bagli degil, kullanici ulasamaz: ${d}`),
  ];
}

/** Ajanin kullandigi adim adim deneme: sirayla tiklar, her adimda ekrandaki yaziyi ve hatalari doner. */
export async function ekranDene(kok: string, giris: string, tiklar: string[], goruntu?: string): Promise<{ tamam: boolean; metin: string }> {
  const b = await tarayiciAc();
  if (typeof b === 'string') return { tamam: false, metin: b };
  const hatalar: string[] = [];
  const cikti: string[] = [];
  let tamam = true;
  try {
    const { sayfa } = await sayfaHazirla(b, (m) => hatalar.push(m));
    await sayfa.goto(adres(kok, giris));
    await sayfa.waitForTimeout(ACILIS_BEKLEME_MS);
    const goster = async (ad: string): Promise<void> => {
      const ogeler = (await sayfa.evaluate(OGELER)) as Oge[];
      cikti.push(`== ${ad} (${sayfaAdi(sayfa)})`, tek(String(await sayfa.evaluate('document.body.innerText')), 1500), `Tiklanabilir: ${[...new Set(ogeler.map((o) => o.ad))].slice(0, 40).join(' | ') || '(yok)'}`);
    };
    await goster('acilis');
    for (const t of tiklar) {
      const ogeler = (await sayfa.evaluate(OGELER)) as Oge[];
      const kucuk = t.toLocaleLowerCase('tr');
      const o = ogeler.find((x) => x.ad.toLocaleLowerCase('tr') === kucuk) ?? ogeler.find((x) => x.ad.toLocaleLowerCase('tr').includes(kucuk));
      if (!o) { cikti.push(`BULUNAMADI: "${t}"`); tamam = false; break; }
      await sayfa.evaluate(DOLDUR).catch(() => {});
      await sayfa.click(`[data-mihenk-no="${o.no}"]`);
      await sayfa.waitForTimeout(ACILIS_BEKLEME_MS);
      await goster(`"${t}" tiklandi`);
    }
    if (goruntu) { await sayfa.screenshot({ path: goruntu }); cikti.push(`Goruntu: ${goruntu}`); }
  } catch (e) {
    tamam = false;
    cikti.push(`HATA: ${tek(e instanceof Error ? e.message : String(e))}`);
  } finally {
    await b.close().catch(() => {});
  }
  if (hatalar.length) { tamam = false; cikti.push('EKRAN HATALARI:', ...new Set(hatalar)); }
  return { tamam, metin: cikti.join('\n') };
}

/** Testlerin programi kullanici gibi kullanmasi icin (Asama 94): projede ".mihenk/ekran-test.mjs" uzerinden gelir. */
export interface AcikProgram {
  /** Ekranda gorunen yazi. */
  metin(): Promise<string>;
  /** Adi (ya da adinin parcasi) verilen dugmeye / ogeye basar; yoksa ekrandaki ogeleri yazarak hata verir. */
  tikla(ad: string): Promise<void>;
  /** Etiketi, ipucu yazisi ya da adiyla bulunan alana yazar. */
  yaz(alan: string, deger: string): Promise<void>;
  /** Kapatip acmis gibi yeniden yukler; kayitlar durur. */
  yenile(): Promise<void>;
  /** Simdiye dek gorulen JavaScript hatalari. */
  hatalar: string[];
  /** Playwright sayfasi: gerisi icin (evaluate, locator...). */
  sayfa: Page;
  kapat(): Promise<void>;
}

/** Testin programin hangi islevlerini calistirdigi (Asama 112): surucu istediyse kaydedilir. Kaydedilemeyen acilis "tamam: false" kalir. */
async function izBaslat(kok: string, sayfa: Page): Promise<() => Promise<void>> {
  const dizin = process.env[IZ_ORTAMI];
  if (!dizin || !existsSync(dizin)) return async () => {};
  const dosya = join(dizin, `${process.pid}-${randomUUID()}.json`);
  const ham: HamIz = { tamam: false, islevler: {}, duz: [] };
  writeFileSync(dosya, JSON.stringify(ham));
  const taban = `${pathToFileURL(kok).href}/`.toLowerCase();
  const yerel = (u: string): string | null => (u.toLowerCase().startsWith(taban) ? decodeURIComponent(u.slice(taban.length).split(/[?#]/)[0]!) : null);
  let eksik = false;
  // Baska sayfa, cerceve, arka is parcacigi ya da proje disindaki dosya: orada calisan kod kayda girmez, bu test secime alinmaz.
  sayfa.context().on('page', () => { eksik = true; });
  sayfa.on('frameattached', () => { eksik = true; });
  sayfa.on('worker', () => { eksik = true; });
  sayfa.on('request', (r) => {
    if (!r.url().startsWith('file:')) return;
    const y = yerel(r.url());
    if (y === null) eksik = true;
    else if (!/\.(html?|[cm]?js)$/i.test(y) && !ham.duz.includes(y)) ham.duz.push(y);
  });
  await sayfa.coverage.startJSCoverage({ resetOnNavigation: false });
  return async () => {
    try {
      const parcalar = new Map<string, Parcalar | null>();
      for (const g of await sayfa.coverage.stopJSCoverage()) {
        if (!g.url.startsWith('file:')) continue;
        const y = yerel(g.url);
        if (y === null) { eksik = true; continue; }
        if (!parcalar.has(y)) parcalar.set(y, dosyaParcalari(y, readFileSync(join(kok, y), 'utf8')));
        const p = parcalar.get(y);
        const no = p?.betikler.indexOf(g.source ?? '') ?? -1;
        if (!p || no < 0) { eksik = true; continue; }
        const adlar = araliktanAdlar(p, g.functions.flatMap((f) => (f.ranges[0] && f.ranges[0].count > 0 ? [[f.ranges[0].startOffset, f.ranges[0].endOffset] as const] : [])), no);
        ham.islevler[y] = [...new Set([...(ham.islevler[y] ?? []), ...adlar])];
      }
      ham.tamam = !eksik && Object.keys(ham.islevler).length > 0;
      writeFileSync(dosya, JSON.stringify(ham));
    } catch { /* kayit yarim: test hep kosar */ }
  };
}

export async function programAc(giris = girisSayfasi(process.cwd()) ?? 'index.html', kok = process.cwd(), sureMs = TEST_PROGRAM_SURE_MS): Promise<AcikProgram> {
  const b = await tarayiciAc();
  if (typeof b === 'string') throw new Error(b);
  try {
    const hatalar: string[] = [];
    const { sayfa } = await sayfaHazirla(b, (m) => hatalar.push(m));
    sayfa.setDefaultTimeout(TEST_OGE_BEKLEME_MS);
    const sayac = setTimeout(() => {
      const m = `test programi ${sureMs / 1000} saniyeden uzun acik tuttu; kapatildi, kalan adimlar denenmedi`;
      hatalar.push(m); console.error(m); void b.close().catch(() => {});
    }, sureMs);
    sayac.unref();
    const izBitir = await izBaslat(kok, sayfa);
    await sayfa.goto(adres(kok, giris));
    await sayfa.waitForTimeout(ACILIS_BEKLEME_MS);
    return {
      hatalar, sayfa,
      metin: async () => String(await sayfa.evaluate('document.body.innerText')),
      tikla: async (ad) => {
        const ogeler = (await sayfa.evaluate(OGELER)) as Oge[];
        const k = ad.toLocaleLowerCase('tr');
        const o = ogeler.find((x) => x.ad.toLocaleLowerCase('tr') === k) ?? ogeler.find((x) => x.ad.toLocaleLowerCase('tr').includes(k));
        if (!o) throw new Error(`ekranda "${ad}" yok. Olanlar: ${[...new Set(ogeler.map((x) => x.ad))].slice(0, 40).join(' | ') || '(yok)'}`);
        await sayfa.click(`[data-mihenk-no="${o.no}"]`);
        await sayfa.waitForTimeout(TIK_BEKLEME_MS);
      },
      yaz: async (alan, deger) => { await sayfa.getByLabel(alan).or(sayfa.getByPlaceholder(alan)).or(sayfa.locator(`[name=${JSON.stringify(alan)}]`)).first().fill(deger); },
      yenile: async () => { await sayfa.goto(adres(kok, giris)); await sayfa.waitForTimeout(ACILIS_BEKLEME_MS); },
      kapat: async () => { clearTimeout(sayac); await izBitir(); await b.close(); },
    };
  } catch (e) {
    await b.close().catch(() => {});
    throw e;
  }
}
