// Temiz kaldirma: mihenk kur'un bu projeye yaptigi her seyi geri alir, kullanicinin kendi dosya ve degisikliklerine dokunmaz.
// Kurulum kaydi (.mihenk/kurulum.json) her dosyanin kurulumdan onceki halini (yedek) ve kurulumun yazdigi icerigin ozetini tutar:
//   - dosya hala kurulumun yazdigi gibiyse: once yoksa silinir, varsa yedekten bayt bayt geri yuklenir;
//   - kullanici kurulumdan sonra degistirdiyse: yalniz mihenk'in parcasi (isaretli blok, mihenk anahtari, kapi kancasi) cikarilir.
// Defter (.mihenk/) kullanicinin is kaydidir: varsayilan olarak proje disina (yerel uygulama verisi) tasinir, proje temiz kalir.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { agacKopyala, agacSil } from './agac.js';
import { devamSil } from './devam.js';
import { t } from './dil.js';
import { goreliYolMu, projeYolu } from './proje-yolu.js';

export interface DosyaKaydi {
  once_vardi: boolean;
  /** Yedek kurulum oncesi hali tasiyor mu (kullanici arada degistirdiyse gecersiz). */
  yedek: boolean;
  /** Kurulumun son yazdigi icerigin sha256 ozeti. */
  ozet: string;
}

export interface KurulumKaydi {
  surum: 1;
  /** Dosyalari en son yazan mihenk surumu (Asama 98): pencere eski surumle kurulmus projeyi kendisi yeniler. */
  mihenk_surumu?: string;
  dosyalar: Record<string, DosyaKaydi>;
  /** Kurulumun olusturdugu dizinler (bossa silinir). */
  dizinler: string[];
}

export const ozet = (b: Buffer | string): string => createHash('sha256').update(b).digest('hex');
const kayitYolu = (kok: string): string => projeYolu(kok, '.mihenk/kurulum.json', 'dosya');
const yedekYolu = (kok: string, goreli: string): string => projeYolu(kok, `.mihenk/kurulum-yedek/${goreli}`, 'dosya');

export function kayitOku(kok: string): KurulumKaydi {
  const yol = kayitYolu(kok);
  const dosyalar = Object.create(null) as Record<string, DosyaKaydi>;
  if (!existsSync(yol)) return { surum: 1, dosyalar, dizinler: [] };
  const k = JSON.parse(readFileSync(yol, 'utf8')) as KurulumKaydi | null;
  if (k?.surum !== 1 || !k.dosyalar || typeof k.dosyalar !== 'object' || Array.isArray(k.dosyalar) ||
      !Array.isArray(k.dizinler) || k.dizinler.some((d) => typeof d !== 'string' || !kurulumDiziniMi(d))) {
    throw new Error(t('k_kayit_gecersiz'));
  }
  for (const [g, d] of Object.entries(k.dosyalar)) {
    if (!kurulumDosyasiMi(g) || !d || typeof d.once_vardi !== 'boolean' || typeof d.yedek !== 'boolean' ||
        typeof d.ozet !== 'string' || !/^[a-f0-9]{64}$/.test(d.ozet)) throw new Error(t('k_kayit_gecersiz'));
    dosyalar[g] = d;
  }
  return { ...k, dosyalar };
}

export function kayitYaz(kok: string, k: KurulumKaydi): void {
  if (Object.keys(k.dosyalar).length === 0 && k.dizinler.length === 0) {
    // Bos kayit iz birakmaz: dosya ve (bos kaldiysa) yedek dizini ile .mihenk silinir.
    agacSil(kayitYolu(kok));
    for (const g of ['.mihenk/kurulum-yedek', '.mihenk']) {
      try {
        const d = projeYolu(kok, g, 'dizin');
        if (existsSync(d) && bosAgacMi(d)) agacSil(d);
      } catch {
        // birakilir
      }
    }
    return;
  }
  const yol = kayitYolu(kok);
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(yol, JSON.stringify(k, null, 2) + '\n');
}

/** Dizinde (alt dizinler dahil) hic dosya yok mu. */
function bosAgacMi(d: string): boolean {
  return readdirSync(d, { withFileTypes: true }).every((g) => g.isDirectory() && bosAgacMi(join(d, g.name)));
}

export function yedekYaz(kok: string, goreli: string, icerik: Buffer): void {
  const y = yedekYolu(kok, goreli);
  mkdirSync(dirname(y), { recursive: true });
  writeFileSync(y, icerik);
}

// ---- cerrahi cikarma: kullanicinin degistirdigi dosyada yalniz mihenk'in parcasi ----

function blokCikar(metin: string, bas: string, son: string): string {
  const i = metin.indexOf(bas);
  const j = metin.indexOf(son, i);
  if (i < 0 || j < 0) return metin;
  const once = metin.slice(0, i).replace(/\n{2,}$/, '\n');
  return once + metin.slice(j + son.length).replace(/^\r?\n/, '');
}

function bosKaplariBuda(n: any, yol: string[]): void {
  // yol uzerindeki bos nesne / dizileri en derinden baslayarak siler.
  for (let d = yol.length - 1; d >= 0; d--) {
    let ust: any = n;
    for (const p of yol.slice(0, d)) ust = ust?.[p];
    const deger = ust?.[yol[d]!];
    if (deger && typeof deger === 'object' && Object.keys(deger).length === 0) delete ust[yol[d]!];
  }
}

function jsonCikar(goreli: string, metin: string): string {
  let n: any;
  try {
    n = JSON.parse(metin);
  } catch {
    return metin; // gecersiz JSON'a dokunulmaz
  }
  const eski = JSON.stringify(n);
  if (n?.mcpServers?.mihenk) { delete n.mcpServers.mihenk; bosKaplariBuda(n, ['mcpServers']); }
  if (n?.mcp?.servers?.mihenk) { delete n.mcp.servers.mihenk; bosKaplariBuda(n, ['mcp', 'servers']); }
  if (n?.mcp?.mihenk) { delete n.mcp.mihenk; bosKaplariBuda(n, ['mcp']); }
  if (goreli === 'kilo.json' && Object.keys(n ?? {}).length === 1 && n.$schema === 'https://app.kilo.ai/config.json') delete n.$schema;
  if (n?.hooks && typeof n.hooks === 'object') {
    for (const olay of Object.keys(n.hooks)) {
      if (!Array.isArray(n.hooks[olay])) continue;
      n.hooks[olay] = n.hooks[olay].filter((g: unknown) => !JSON.stringify(g).includes('kapi-bin.js'));
      bosKaplariBuda(n, ['hooks', olay]);
    }
  }
  if (goreli === '.gemini/settings.json' && Array.isArray(n?.context?.fileName)) {
    n.context.fileName = n.context.fileName.filter((f: string) => f !== 'AGENTS.md');
    if (n.context.fileName.length === 1 && n.context.fileName[0] === 'GEMINI.md') delete n.context.fileName;
    bosKaplariBuda(n, ['context', 'fileName']);
  }
  if (goreli === '.agents/plugins/mihenk/plugin.json' && n?.name === 'mihenk') delete n.name;
  // Icinde mihenk parcasi olmayan dosya yeniden bicimlenmez.
  return JSON.stringify(n) === eski ? metin : JSON.stringify(n, null, 2) + '\n';
}

/** Dosyadan yalniz mihenk'in ekledigini cikarir; bilinmeyen dosya turunde null (dokunulmaz). */
export function cerrahiCikar(goreli: string, metin: string): string | null {
  if (goreli === 'AGENTS.md') return blokCikar(metin, '<!-- mihenk:basla -->', '<!-- mihenk:bitti -->');
  if (goreli === '.codex/config.toml') return blokCikar(metin, '# mihenk:basla (mihenk kur yazar)', '# mihenk:bitti');
  if (goreli === 'CLAUDE.md') {
    const i = metin.lastIndexOf('@AGENTS.md');
    return i < 0 ? metin : (metin.slice(0, i).replace(/\n{2,}$/, '\n') + metin.slice(i + '@AGENTS.md'.length).replace(/^\r?\n/, ''));
  }
  if (goreli === '.gitignore') return metin.replace(/^\.mihenk\/?[ \t]*\r?\n?/m, '');
  if (goreli.endsWith('.json')) return jsonCikar(goreli, metin);
  return null;
}

const bosMu = (metin: string): boolean => metin.trim() === '' || metin.trim() === '{}';

/**
 * Tek dosyada kurulumun yaptigini geri alir (kaldirma ve ayarla kapatilan ozellik ayni yolu kullanir):
 * kurulumun yazdigi gibi duruyorsa silinir ya da yedekten bayt bayt geri yuklenir; kullanici degistirdiyse yalniz mihenk parcasi cikar.
 */
export function dosyayiGeriAl(kok: string, g: string, k: DosyaKaydi, sonuc: Pick<KaldirSonucu, 'silinen' | 'geri_yuklenen' | 'ayiklanan' | 'birakilan'>, deneme = false): void {
  if (!kurulumDosyasiMi(g)) throw new Error(t('k_kayit_gecersiz'));
  const yol = projeYolu(kok, g, 'dosya');
  if (!existsSync(yol)) return;
  const mevcut = readFileSync(yol);
  if (ozet(mevcut) === k.ozet) {
    if (!k.once_vardi) { if (!deneme) unlinkSync(yol); sonuc.silinen.push(g); return; }
    if (k.yedek && existsSync(yedekYolu(kok, g))) {
      const onceki = readFileSync(yedekYolu(kok, g));
      if (!deneme) writeFileSync(yol, onceki);
      sonuc.geri_yuklenen.push(g);
      return;
    }
  }
  const yeni = cerrahiCikar(g, mevcut.toString('utf8'));
  if (yeni === null) {
    sonuc.birakilan.push(t('k_degismis', { yol: g }));
    return;
  }
  if (!k.once_vardi && bosMu(yeni)) { if (!deneme) unlinkSync(yol); sonuc.silinen.push(g); return; }
  if (yeni !== mevcut.toString('utf8')) { if (!deneme) writeFileSync(yol, yeni); sonuc.ayiklanan.push(g); }
}

/** Kurulumun olusturdugu ve artik bos olan dizinleri siler (en derinden); silinenleri kayittan da cikarir. */
export function bosDizinleriSil(kok: string, kayit: KurulumKaydi): void {
  for (const d of [...kayit.dizinler].sort((a, b) => b.split('/').length - a.split('/').length || b.localeCompare(a))) {
    try {
      const yol = projeYolu(kok, d, 'dizin');
      if (existsSync(yol) && readdirSync(yol).length === 0) rmdirSync(yol);
    } catch {
      // bos degil ya da kilitli: birakilir
    }
  }
  kayit.dizinler = kayit.dizinler.filter((d) => existsSync(projeYolu(kok, d, 'dizin')));
}

/** Yedegi siler (dosya kayittan cikarken). */
export function yedegiSil(kok: string, g: string): void {
  agacSil(yedekYolu(kok, g));
}

// ---- kaldirma ----

export interface KaldirSecenekleri {
  /** Dosya işlemlerini uygulamadan göster. */
  deneme?: boolean;
  /** Defteri de sil (varsayilan: proje disina tasi). */
  defterDahil?: boolean;
  /** Defterin tasinacagi ust dizin; varsayilan %LOCALAPPDATA%\mihenk\kaldirilan (yoksa ~/.mihenk-kaldirilan). */
  arsivDizini?: string;
  /** Cift tiklanan mihenk-kaldir.cmd'den calisiyor: o dosyayi cmd kendisi en sonda siler. */
  cmdDen?: boolean;
}

export interface KaldirSonucu {
  silinen: string[];
  geri_yuklenen: string[];
  /** Kullanicinin degisikligi korunarak yalniz mihenk'in parcasi cikarilan dosyalar. */
  ayiklanan: string[];
  /** Dokunulmadan birakilan dosyalar ve nedeni. */
  birakilan: string[];
  defter: string;
}

function varsayilanArsiv(): string {
  if (process.env.MIHENK_ARSIV_KLASORU) return process.env.MIHENK_ARSIV_KLASORU; // testler kullanicinin klasorune yazmasin
  return process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'mihenk', 'kaldirilan') : join(homedir(), '.mihenk-kaldirilan');
}

/** Kurulumun sahip olabileceği dosyalar ve dizinler. */
const BILINEN_OLUSTURULANLAR = ['mihenk-baslat.cmd', 'mihenk-kaldir.cmd', 'mihenk-ayarlar.cmd', 'mihenk-rapor.cmd', 'mihenk-pencere.cmd', 'mihenk-isler.ornek.json', '.opencode/plugins/mihenk-kapi.js'];
const BILINEN_DUZENLENENLER = ['AGENTS.md', 'CLAUDE.md', '.gitignore', '.mcp.json', '.codex/config.toml', '.codex/hooks.json',
  '.claude/settings.json', '.gemini/settings.json', 'opencode.json', 'kilo.json', '.qwen/settings.json', '.cline/mcp_settings.json', '.agents/plugins/mihenk/plugin.json', '.agents/plugins/mihenk/mcp_config.json', '.agents/plugins/mihenk/hooks.json'];
const SKILL_DIZINI = /^\.(agents|claude|cline)\/skills\/mihenk-[a-z0-9-]+(?:\/|$)/;
const BILINEN_DOSYALAR = new Set([...BILINEN_OLUSTURULANLAR, ...BILINEN_DUZENLENENLER, 'mihenk.json']);
const BILINEN_DIZINLER = new Set([...BILINEN_DOSYALAR, '.agents/skills/bilinen', '.claude/skills/bilinen', '.cline/skills/bilinen']
  .flatMap((g) => g.split('/').slice(0, -1).map((_, i, p) => p.slice(0, i + 1).join('/'))));
const kurulumDosyasiMi = (g: string): boolean => goreliYolMu(g) &&
  (BILINEN_DOSYALAR.has(g) || (SKILL_DIZINI.test(g) && g.split('/').length >= 4));
const kurulumDiziniMi = (g: string): boolean => goreliYolMu(g) && (BILINEN_DIZINLER.has(g) || SKILL_DIZINI.test(g));

export function kaldir(hedefDizin: string, secenek: KaldirSecenekleri = {}): KaldirSonucu {
  const kok = resolve(hedefDizin);
  const sonuc: KaldirSonucu = { silinen: [], geri_yuklenen: [], ayiklanan: [], birakilan: [], defter: '' };
  if (!existsSync(kok)) { sonuc.defter = t('k_defter_yoktu'); return sonuc; }
  const kayitVar = existsSync(kayitYolu(kok));
  const mihenkDizini = projeYolu(kok, '.mihenk', 'dizin');

  if (!kayitVar) {
    sonuc.defter = existsSync(mihenkDizini) ? t('k_defter_yerinde') : t('k_defter_yoktu');
    if (existsSync(mihenkDizini) || BILINEN_OLUSTURULANLAR.some((g) => existsSync(join(kok, g)))) sonuc.birakilan.push(t('k_kayitsiz'));
    return sonuc;
  }
  const kayit = kayitOku(kok);
  const yedekDizini = projeYolu(kok, '.mihenk/kurulum-yedek', 'dizin');
  for (const [g, k] of Object.entries(kayit.dosyalar)) {
    projeYolu(kok, g, 'dosya');
    if (k.yedek) yedekYolu(kok, g);
  }
  for (const d of kayit.dizinler) projeYolu(kok, d, 'dizin');

  for (const [g, k] of Object.entries(kayit.dosyalar).sort(([a], [b]) => b.localeCompare(a))) {
    if (secenek.cmdDen && g === 'mihenk-kaldir.cmd' && existsSync(join(kok, g))) {
      if (!k.once_vardi && ozet(readFileSync(projeYolu(kok, g, 'dosya'))) === k.ozet) sonuc.silinen.push(`${g} (pencere kapanirken)`);
      else sonuc.birakilan.push(t('k_degismis', { yol: g }));
      continue;
    }
    dosyayiGeriAl(kok, g, k, sonuc, secenek.deneme);
  }
  if (secenek.deneme) {
    sonuc.defter = t(secenek.defterDahil ? 'k_defter_silme_plani' : 'k_defter_tasima_plani');
    return sonuc;
  }

  devamSil(kok); // yarida kalan listeyi surduren Baslangic dosyasi (Asama 96)
  // Kurulumun olusturdugu ve artik bos olan dizinler (en derinden).
  bosDizinleriSil(kok, kayit);

  // Defter.
  if (existsSync(mihenkDizini)) {
    agacSil(yedekDizini);
    agacSil(kayitYolu(kok));
    const kalan = readdirSync(mihenkDizini);
    if (kalan.length === 0) {
      rmdirSync(mihenkDizini);
      sonuc.defter = t('k_defter_yoktu');
    } else if (secenek.defterDahil) {
      agacSil(mihenkDizini);
      sonuc.defter = t('k_defter_silindi');
    } else {
      const zaman = new Date().toISOString().replace(/[:.]/g, '-');
      const arsiv = join(secenek.arsivDizini ?? varsayilanArsiv(), `${basename(kok)}-${zaman}`);
      mkdirSync(dirname(arsiv), { recursive: true });
      agacKopyala(mihenkDizini, arsiv);
      agacSil(mihenkDizini);
      sonuc.defter = t('k_defter_tasindi', { yol: arsiv });
    }
  } else {
    sonuc.defter = t('k_defter_yoktu');
  }
  return sonuc;
}
