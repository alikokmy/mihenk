// Asama 91: tek istekten oyun. Kodlama bilmeyen birinin istegi dort yoldan yaptirilir, cikan oyunlari kor hakem oynayip puanlar
// (tasarim ve on kayit docs/IS_PLANI.md "Asama 91 tasarimi"; elle kosulur, depo kokunden).
//   yok   : istek Claude Code'a oldugu gibi verilir, kendi akisinda birakilir (tek oturum)
//   bol   : mihenk'in cikardigi isler ayni sirayla, mihenk olmadan verilir (yalniz bolmenin etkisi)
//   var   : mihenk'in gercek yolu: fikri islere bol, listeyi surucuyle yurut (surumun varsayilan ayarlariyla)
//   devam : "yok" kolunun oyunu, ajan suresi "var" kolununkine ulasana dek "eksikleri tamamla" ile surdurulur (esit sure)
//
//   node --no-warnings dist/test/oyun.js --tur duman --tekrar 1 [--model claude-haiku-5-5]     uretim (yarida kalirsa ayni komut surer)
//   node --no-warnings dist/test/oyun.js --tur duman --hakem 2 [--hakem-model claude-opus-5-5]  puanlama
//   node --no-warnings dist/test/oyun.js --tur duman --ozet
//   --kol var,yok : yalniz bu kollar
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { AjanTanimi } from '../src/ajanlar.js';
import { fikriBol, kapsamYaz, type OnerilenIs } from '../src/fikir.js';
import { planBellegi } from '../src/devam.js';
import { kapsamCikar, type Kapsam } from '../src/kapsam.js';
import { kur } from '../src/kur.js';
import { ajaniKostur, listeyiYurut } from '../src/surucu.js';
import { claudeHatasi, claudeTanimi } from './kiyas.js';
import { bolIstemi, devamIstemi, hakemIstemi, ISTEK, MADDELER, puanOku } from './oyun-gorev.js';

const KOK = resolve('.gecici', 'oyun');
const KOLLAR = ['yok', 'bol', 'var', 'devam'] as const;
type Kol = (typeof KOLLAR)[number];
const YOK_SN = 3 * 3600;
/** mihenk'siz bol kolunda is basina sure: surucunun ajana verdigi toplam (3 deneme x 900 sn). */
const BOL_SN = 2700;
const HAKEM_SN = 5400;

interface Adim { kol: Kol | 'plan'; tekrar: number; adim: string; sure_sn: number; maliyet_usd: number; cikti: number; oturum: number; not?: string; gecersiz?: string }
interface Sayac { maliyet: number; cikti: number; oturum: number; ajanMs: number }

const arg = (ad: string): string | undefined => { const i = process.argv.indexOf(ad); return i < 0 ? undefined : process.argv[i + 1]; };
const tur = arg('--tur') ?? 'duman';
const KAYIT = join(KOK, 'kayit', tur);
const defterYolu = join(KAYIT, 'adimlar.jsonl');
const saat = (): string => new Date().toTimeString().slice(0, 8);
const yaz = (s: string): void => console.log(`${saat()} ${s}`);
const adimlar = (): Adim[] => (existsSync(defterYolu) ? readFileSync(defterYolu, 'utf8').split('\n').filter(Boolean).map((s) => JSON.parse(s) as Adim) : []);
const gecerli = (kol: Adim['kol'], tekrar: number): Adim[] => adimlar().filter((a) => a.kol === kol && a.tekrar === tekrar && !a.gecersiz);
const sn = (kol: Adim['kol'], tekrar: number): number => gecerli(kol, tekrar).reduce((s, a) => s + a.sure_sn, 0);
function kaydet(a: Adim): void {
  appendFileSync(defterYolu, JSON.stringify(a) + '\n');
  yaz(`${a.kol} #${a.tekrar} ${a.adim}: ${a.gecersiz ? `GECERSIZ ${a.gecersiz}` : 'bitti'}; ${a.sure_sn} sn; $${a.maliyet_usd.toFixed(3)}; ${a.oturum} oturum${a.not ? `; ${a.not}` : ''}`);
}

/** Klasor adi kolu ele vermez: ajan ve hakem yalniz bu kodu gorur. */
export const kod = (t: string, kol: string, tekrar: number): string => 'p' + createHash('sha256').update(`${t}/${kol}/${tekrar}`).digest('hex').slice(0, 6);
const proje = (kol: Kol, tekrar: number): string => join(KOK, 'uretim', kod(tur, kol, tekrar), 'futbol');

/** Ajan tanimi: iki kolda ayni izinler; son satirlardan maliyet toplanir; gecici klasor .gecici altinda. */
function tanim(model: string, sayac: Sayac, tmp: string): AjanTanimi {
  mkdirSync(tmp, { recursive: true });
  const asil = claudeTanimi(model);
  return {
    ...asil,
    ortam: (cwd) => ({ ...(asil.ortam?.(cwd) ?? {}), TEMP: tmp, TMP: tmp, TMPDIR: tmp, GIT_CEILING_DIRECTORIES: KOK }),
    kullanimKatkisi(satir) {
      const s = satir as { type?: string; total_cost_usd?: number; duration_ms?: number; usage?: { output_tokens?: number } } | null;
      if (s?.type === 'system' && (s as { subtype?: string }).subtype === 'init') sayac.oturum++;
      if (s?.type === 'result') { sayac.maliyet += s.total_cost_usd ?? 0; sayac.cikti += s.usage?.output_tokens ?? 0; sayac.ajanMs += s.duration_ms ?? 0; }
      return asil.kullanimKatkisi?.(satir);
    },
  };
}
const yeniSayac = (): Sayac => ({ maliyet: 0, cikti: 0, oturum: 0, ajanMs: 0 });

const git = (d: string, ...a: string[]): void => { execFileSync('git', a, { cwd: d, stdio: 'ignore', env: { ...process.env, GIT_CEILING_DIRECTORIES: KOK } }); };
function yeniProje(d: string): void {
  rmSync(dirname(d), { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 });
  mkdirSync(d, { recursive: true });
  git(d, 'init', '-q');
  for (const [a, x] of [['user.email', 'p@ornek.test'], ['user.name', 'p'], ['core.autocrlf', 'false']]) git(d, 'config', a!, x!);
}
const sakla = (d: string, ileti: string): void => { git(d, 'add', '-A'); git(d, 'commit', '-q', '--allow-empty', '-m', ileti); };

/** Tek ajan oturumu; saglayici hatasi (kota) oturumu gecersiz yapar ve beklenip yinelenir. */
async function tekOturum(kol: Kol, tekrar: number, adim: string, istem: string, d: string, model: string, sureSn: number): Promise<void> {
  for (let i = 1; ; i++) {
    const s = yeniSayac();
    const cikti = join(KAYIT, `${kod(tur, kol, tekrar)}-${adim}-${i}.txt`);
    const k = await ajaniKostur(tanim(model, s, join(KOK, 'tmp', kod(tur, kol, tekrar))), istem, { cwd: d, zamanAsimiMs: sureSn * 1000, baglamEsigi: Number.MAX_SAFE_INTEGER, ciktiDosyasi: cikti, surucuIsareti: false });
    const hata = k.baslatma_hatasi ?? claudeHatasi(readFileSync(cikti, 'utf8'));
    kaydet({ kol, tekrar, adim, sure_sn: Math.round(k.sure_ms / 1000), maliyet_usd: s.maliyet, cikti: s.cikti, oturum: s.oturum, ...(k.zaman_asimi ? { not: 'zaman asimi' } : {}), ...(hata ? { gecersiz: hata } : {}) });
    if (!hata) { sakla(d, adim); return; }
    if (i >= 8) throw new Error(`${kol} ${adim}: gecersiz oturum surdu`);
    git(d, 'add', '-A'); git(d, 'stash', '-q'); // yarim kalan is geri alinir: yineleme temiz baslar
    await new Promise((c) => setTimeout(c, 15 * 60_000));
  }
}

async function planla(tekrar: number, model: string): Promise<OnerilenIs[]> {
  const y = join(KAYIT, `plan-${tekrar}.json`);
  if (existsSync(y)) return JSON.parse(readFileSync(y, 'utf8')) as OnerilenIs[];
  const bos = join(KOK, 'uretim', kod(tur, 'plan', tekrar), 'futbol');
  mkdirSync(bos, { recursive: true });
  const s = yeniSayac(); const t0 = Date.now(); let oturum = 0;
  const ortak = { fikir: ISTEK, tanim: tanim(model, s, join(KOK, 'tmp', 'plan')), kosucu: planBellegi(bos, (ta: AjanTanimi, istem: string, cwd: string) => ajaniKostur(ta, istem, { cwd, zamanAsimiMs: 900_000, baglamEsigi: 10_000_000, ciktiDosyasi: join(KAYIT, `plan-${tekrar}-${++oturum}.txt`) })).kosucu };
  // mihenk'in kendi yolu (Asama 93): kapsami kendisi arastirir. Kullanici hicbir sey eklemeden ve cikarmadan onaylamis sayilir; elle dokunulmaz.
  const k = await kapsamCikar({ ...ortak, dosyalar: [] });
  if (k.tamam) writeFileSync(join(KAYIT, `kapsam-${tekrar}.json`), JSON.stringify(k.kapsam, null, 1));
  const r = k.tamam ? await fikriBol({ ...ortak, kok: bos, kapsam: k.kapsam.basliklar }) : k;
  kaydet({ kol: 'plan', tekrar, adim: 'plan', sure_sn: Math.round((Date.now() - t0) / 1000), maliyet_usd: s.maliyet, cikti: s.cikti, oturum: s.oturum, ...(r.tamam ? { not: `${r.isler.length} is` } : { gecersiz: r.neden }) });
  if (!r.tamam) throw new Error(`plan cikmadi: ${r.neden}`);
  writeFileSync(y, JSON.stringify(r.isler, null, 1));
  return r.isler;
}

async function yokKolu(tekrar: number, model: string): Promise<void> {
  if (gecerli('yok', tekrar).length) return;
  const d = proje('yok', tekrar); yeniProje(d); sakla(d, 'baslangic');
  await tekOturum('yok', tekrar, 'istek', ISTEK, d, model, YOK_SN);
}

async function bolKolu(tekrar: number, model: string, isler: OnerilenIs[]): Promise<void> {
  const d = proje('bol', tekrar);
  const biten = new Set(gecerli('bol', tekrar).map((a) => a.adim));
  if (!biten.size) { yeniProje(d); sakla(d, 'baslangic'); }
  for (const [i, is] of isler.entries()) {
    if (biten.has(`is-${i + 1}`)) continue;
    git(d, 'reset', '-q', '--hard'); git(d, 'clean', '-fdq');
    await tekOturum('bol', tekrar, `is-${i + 1}`, bolIstemi(is), d, model, BOL_SN);
  }
}

async function varKolu(tekrar: number, model: string, isler: OnerilenIs[]): Promise<void> {
  if (gecerli('var', tekrar).length) return;
  const d = proje('var', tekrar);
  if (!existsSync(join(d, '.mihenk'))) { yeniProje(d); kur(d, { araclar: ['claude'] }); sakla(d, 'baslangic'); }
  // Pencerede onaylanan plan projeye yazilir; son kabul onu dener (Asama 94).
  const plan = join(KAYIT, `kapsam-${tekrar}.json`);
  if (existsSync(plan)) kapsamYaz(d, ISTEK, (JSON.parse(readFileSync(plan, 'utf8')) as Kapsam).basliklar);
  const liste = { ajan: 'claude', isler };
  writeFileSync(join(d, 'mihenk-isler.json'), JSON.stringify(liste, null, 2));
  const s = yeniSayac(); const t0 = Date.now();
  const gunluk = join(KAYIT, `${kod(tur, 'var', tekrar)}-surucu.txt`);
  // Yarida kesilen kosunun suresi de sayilir: her baslangic ayri adim olarak yazilir.
  // Dondurulmus kopya bu deponun icindedir: depoda kosu sirasinda calisilirsa isler haksiz yere gecersiz sayiliyordu (duman2, is 5).
  const r = await listeyiYurut({ kok: d, liste, korunanDizinler: [], varsayilanAjan: 'claude', ajanlar: { claude: tanim(model, s, join(KOK, 'tmp', kod(tur, 'var', tekrar))) }, yaz: (x) => { appendFileSync(gunluk, `${saat()} ${x}\n`); yaz(`var #${tekrar}: ${x}`); } });
  kaydet({ kol: 'var', tekrar, adim: 'liste', sure_sn: Math.round((Date.now() - t0) / 1000), maliyet_usd: s.maliyet, cikti: s.cikti, oturum: s.oturum,
    not: `gecti ${r.ozet.gecti}/${r.ozet.toplam}, kaldi ${r.ozet.kaldi}, belirsiz ${r.ozet.belirsiz}, acik ${r.ozet.acik}${r.durdu ? `, durdu: ${r.durdu}` : ''}` });
  sakla(d, 'son');
}

async function devamKolu(tekrar: number, model: string): Promise<void> {
  const d = proje('devam', tekrar);
  const hedef = sn('plan', tekrar) + sn('var', tekrar);
  if (!gecerli('devam', tekrar).length) {
    rmSync(dirname(d), { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 });
    mkdirSync(dirname(d), { recursive: true });
    cpSync(proje('yok', tekrar), d, { recursive: true });
  }
  for (let i = gecerli('devam', tekrar).length + 1; ; i++) {
    const kalan = hedef - sn('yok', tekrar) - sn('devam', tekrar);
    if (kalan < 120) { yaz(`devam #${tekrar}: esit sure doldu (${hedef} sn)`); return; }
    await tekOturum('devam', tekrar, `devam-${i}`, devamIstemi(), d, model, Math.min(YOK_SN, kalan));
  }
}

/** Hakeme giden kopya: kolu ele veren dosyalar (mihenk, ajan ayari, testler, git) cikarilir. */
export function korKopya(kaynak: string, hedef: string): void {
  rmSync(hedef, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 });
  mkdirSync(hedef, { recursive: true });
  const cikar = /^(\.git|\.gitignore|\.mihenk|\.claude|\.agents|\.mcp\.json|mihenk.*|AGENTS\.md|CLAUDE\.md|GEMINI\.md|tests?|__tests__|node_modules|package(-lock)?\.json)$/i;
  for (const y of readdirSync(kaynak)) if (!cikar.test(y) && !/\.test\./.test(y) && !/\.(md|txt|log)$/i.test(y)) cpSync(join(kaynak, y), join(hedef, y), { recursive: true });
}

const kollari = (tekrar: number): Kol[] => KOLLAR.filter((k) => gecerli(k, tekrar).length);
const puanYolu = (kol: Kol, tekrar: number, h: number): string => join(KAYIT, `puan-${kod(tur, kol, tekrar)}-${h}.json`);

async function hakem(tekrarlar: number[], kac: number, model: string): Promise<void> {
  const isler = tekrarlar.flatMap((t) => kollari(t).flatMap((kol) => Array.from({ length: kac }, (_, h) => ({ kol, t, h: h + 1 }))))
    .filter((x) => !existsSync(puanYolu(x.kol, x.t, x.h)))
    .sort((a, b) => kod(tur, `${a.kol}${a.h}`, a.t).localeCompare(kod(tur, `${b.kol}${b.h}`, b.t)));
  const biri = async (x: (typeof isler)[number]): Promise<void> => {
    const ad = `${kod(tur, x.kol, x.t)}-${x.h}`;
    const d = join(KOK, 'hakem', tur, ad);
    for (let i = 1; i <= 4; i++) {
      rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 });
      korKopya(proje(x.kol, x.t), join(d, 'oyun'));
      const s = yeniSayac(); const cikti = join(KAYIT, `hakem-${ad}-${i}.txt`);
      await ajaniKostur(tanim(model, s, join(KOK, 'tmp', `h-${ad}`)), hakemIstemi(join(KOK, 'hakem-arac', 'node_modules', 'playwright-core').replace(/\\/g, '/')), { cwd: d, zamanAsimiMs: HAKEM_SN * 1000, baglamEsigi: Number.MAX_SAFE_INTEGER, ciktiDosyasi: cikti, surucuIsareti: false });
      const y = join(d, 'puan.json');
      const p = existsSync(y) ? puanOku(readFileSync(y, 'utf8')) : (claudeHatasi(readFileSync(cikti, 'utf8')) ?? 'puan.json yok');
      if (typeof p !== 'string') { cpSync(y, puanYolu(x.kol, x.t, x.h)); yaz(`hakem ${ad}: ${p.yuzde}% genel ${p.genel}; $${s.maliyet.toFixed(2)}`); return; }
      yaz(`hakem ${ad}: GECERSIZ ${p}`);
      if (/limit|quota|overload/i.test(p)) await new Promise((c) => setTimeout(c, 15 * 60_000));
    }
  };
  for (let i = 0; i < isler.length; i += 2) await Promise.all(isler.slice(i, i + 2).map(biri));
}

function boyut(d: string): { dosya: number; kb: number } {
  let dosya = 0, b = 0;
  const gez = (y: string): void => { for (const x of readdirSync(y)) { const p = join(y, x); const st = statSync(p); if (st.isDirectory()) gez(p); else { dosya++; b += st.size; } } };
  const k = join(KOK, 'tmp', 'boyut'); korKopya(d, k); gez(k); rmSync(k, { recursive: true, force: true });
  return { dosya, kb: Math.round(b / 1024) };
}

function ozet(): void {
  for (const t of [...new Set(adimlar().map((a) => a.tekrar))].sort()) for (const kol of kollari(t)) {
    const a = [...gecerli(kol, t), ...(kol === 'bol' || kol === 'var' ? gecerli('plan', t) : []), ...(kol === 'devam' ? gecerli('yok', t) : [])];
    const top = (f: (x: Adim) => number): number => a.reduce((s, x) => s + f(x), 0);
    const p = [1, 2, 3, 4].map((h) => puanYolu(kol, t, h)).filter((y) => existsSync(y)).map((y) => puanOku(readFileSync(y, 'utf8'))).filter((x) => typeof x !== 'string');
    const b = boyut(proje(kol, t));
    console.log(`#${t} ${kol.padEnd(5)} ${kod(tur, kol, t)}: puan ${p.map((x) => `${x.yuzde}`).join('/') || '-'}; genel ${p.map((x) => x.genel).join('/') || '-'}; hata ${p.map((x) => x.hata_sayisi).join('/') || '-'}; ${Math.round(top((x) => x.sure_sn) / 60)} dk; ${top((x) => x.oturum)} oturum; $${top((x) => x.maliyet_usd).toFixed(2)}; ${b.dosya} dosya ${b.kb} KB`);
    for (const x of p) console.log(`      ${Object.entries(x.gruplar).map(([g, v]) => `${g} ${v}`).join(', ')}`);
  }
}

if (process.argv[1]?.endsWith('oyun.js')) {
  mkdirSync(KAYIT, { recursive: true });
  mkdirSync(join(KOK, 'tmp'), { recursive: true });
  process.env.TEMP = process.env.TMP = join(KOK, 'tmp'); // planlamanin gecici klasoru de .gecici altinda kalir
  const n = Number(arg('--tekrar') ?? 1);
  const tekrarlar = Array.from({ length: n }, (_, i) => i + 1);
  if (process.argv.includes('--ozet')) ozet();
  else if (arg('--hakem')) { await hakem([...new Set(adimlar().map((a) => a.tekrar))], Number(arg('--hakem')), arg('--hakem-model') ?? 'claude-opus-5-5'); ozet(); }
  else {
    const model = arg('--model') ?? 'claude-haiku-5-5';
    yaz(`${tur}: ${model}, ${n} tekrar, ${MADDELER.length} madde`);
    for (const t of tekrarlar) {
      const isler = await planla(t, model);
      const yalniz = arg('--kol'); // tek kol: duzeltmeden sonra yalniz degisen kolu kosmak icin
      const istendi = (k: Kol): boolean => !yalniz || yalniz.split(',').includes(k);
      const s = await Promise.allSettled([...(istendi('yok') ? [yokKolu(t, model)] : []), ...(istendi('bol') ? [bolKolu(t, model, isler)] : []), ...(istendi('var') ? [varKolu(t, model, isler)] : [])]);
      for (const x of s) if (x.status === 'rejected') { yaz(`HATA ${String(x.reason)}`); process.exitCode = 1; }
      if (istendi('devam') && s.every((x) => x.status === 'fulfilled')) await devamKolu(t, model);
    }
    ozet();
  }
}
