// mihenk kendini gunceller (Asama 98; kullanici karari 2026-12-20: "Evet, kendisi kursun"). Yalniz zip'ten acilan pakette calisir.
//   1) pencere acikken gunde en cok bir kez GitHub'daki son surum sorulur; internet yoksa sessizce gecilir;
//   2) yeni surum arka planda indirilir, SHA-256'si dogrulanir, ayri klasorde acilip gercekten denenir;
//   3) pencere kapaninca (ya da sonraki acilista) gecis.ts yerine koyar; onceki surum guncelleme\onceki'de kalir;
//   4) projelerin mihenk dosyalari, proje yeni surumle ilk acildiginda yenilenir (projeyiYenile).
import { execFile, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agacSil } from './agac.js';
import { gdOku, gdYaz, guncellemeDizini, kilitAl, SINAMA_MS, type GuncellemeDurumu } from './gecis.js';
import { dogrulayarakIndir, GITHUB_API, sonSurum, zipAc } from './indir.js';
import { kayitOku } from './kaldir.js';
import { kur } from './kur.js';
import { dahaYeni, paketKoku, surumOku } from './surum.js';

export const MIHENK_DEPOSU = 'alikokmy/mihenk';
const ZIP_ADI = 'mihenk-windows.zip';
/** Iki surum denetimi arasindaki en kisa sure (ms). */
const DENETIM_ARALIGI_MS = 86_400_000;

export interface SurumDurumu {
  surum: string;
  /** Kendini guncelleyebilir mi (zip'ten acilan paket). */
  paket: boolean;
  acik: boolean;
  durum: 'bos' | 'iniyor' | 'deneniyor' | 'hazir';
  yuzde: number;
  hazir: string | null;
  onceki: string | null;
  sonuc: GuncellemeDurumu['sonuc'] | null;
}

const inis = { durum: 'bos' as SurumDurumu['durum'], yuzde: 0 };

export function surumDurumu(paket = paketKoku()): SurumDurumu {
  const d = paket ? gdOku(paket) : {};
  return {
    surum: surumOku(), paket: paket !== null, acik: d.kapali !== true,
    durum: inis.durum !== 'bos' ? inis.durum : d.hazir ? 'hazir' : 'bos', yuzde: inis.yuzde,
    hazir: d.hazir ?? null, onceki: d.onceki ?? null, sonuc: d.sonuc ?? null,
  };
}
/** Indirme suruyor: pencere kendiliginden kapanmasin. */
export const guncellemeSuruyor = (): boolean => inis.durum !== 'bos';

export function guncellemeAcKapa(acik: boolean, paket = paketKoku()): void {
  if (paket) gdYaz(paket, { ...gdOku(paket), kapali: !acik });
}

/** Gecisi yapacak betik ve onun kendi Node'u. gecis.js en son yazilir: Mihenk-Ac.cmd onun varligina bakar. */
function araciHazirla(paket: string, node: string, kod: string): void {
  const arac = join(guncellemeDizini(paket), 'arac');
  mkdirSync(arac, { recursive: true });
  agacSil(join(arac, 'gecis.js'));
  copyFileSync(node, join(arac, 'node.exe'));
  writeFileSync(join(arac, 'package.json'), '{"type":"module"}\n');
  copyFileSync(join(kod, 'agac.js'), join(arac, 'agac.js'));
  copyFileSync(join(kod, 'gecis.js'), join(arac, 'gecis.js'));
}

export interface GuncelleSecenekleri {
  paket?: string | null;
  /** GitHub API koku ve acilis denemesi; testler sahtesini verir. */
  api?: string;
  dene?: (yeni: string) => Promise<boolean>;
  simdi?: number;
}

const yeniyiDene = (yeni: string): Promise<boolean> => new Promise((ok) => {
  execFile(join(yeni, 'node', 'node.exe'), ['--disable-warning=ExperimentalWarning', join(yeni, 'app', 'dist', 'src', 'cli.js'), 'ac', '--sina'],
    { cwd: dirname(yeni), windowsHide: true, timeout: SINAMA_MS }, (e) => ok(e === null));
});

/** Yeni surum varsa indirip hazirlar. Donus: ne oldugu (testler ve gunluk icin); ag hatasi sessizdir, sonraki denetimde yinelenir. */
export async function guncellemeBak(o: GuncelleSecenekleri = {}): Promise<'kapali' | 'erken' | 'mesgul' | 'ag' | 'guncel' | 'bozuk' | 'hazir'> {
  const paket = o.paket === undefined ? paketKoku() : o.paket;
  const simdi = o.simdi ?? Date.now();
  if (!paket) return 'kapali';
  const ilk = gdOku(paket);
  // Biten gecisin araci (90 MB) kalmasin; calisirken kendini silemez.
  const arac = join(guncellemeDizini(paket), 'arac');
  if (!ilk.hazir && !ilk.suren && !existsSync(join(arac, 'gecis.js'))) { try { agacSil(arac); } catch { /* hala calisiyor */ } }
  if (ilk.kapali || ilk.suren) return 'kapali';
  if (ilk.son_denetim !== undefined && simdi - ilk.son_denetim < DENETIM_ARALIGI_MS && simdi >= ilk.son_denetim) return 'erken';
  const birak = kilitAl(paket, 'indirme.kilit');
  if (!birak) return 'mesgul';
  const g = guncellemeDizini(paket);
  const ham = join(g, 'ham');
  const zip = join(g, 'indirilen.zip');
  // Sonuc yazilirken kullanicinin bu arada degistirdigi ayar korunur.
  const bitir = (x: Partial<GuncellemeDurumu>): void => gdYaz(paket, { ...gdOku(paket), son_denetim: simdi, ...x });
  try {
    const s = await sonSurum(MIHENK_DEPOSU, 'mihenk', o.api);
    const dosya = s.dosyalar.find((x) => x.ad === ZIP_ADI);
    const simdiki = surumOku(join(paket, 'app'));
    if (!dahaYeni(s.surum, simdiki) || s.surum === ilk.hazir || (ilk.istenmeyen ?? []).includes(s.surum) || !dosya?.ozet) { bitir({}); return 'guncel'; }
    // Dosya yalniz mihenk'in kendi surum sayfasindan alinir.
    if ((o.api ?? GITHUB_API) === GITHUB_API && !dosya.adres.startsWith(`https://github.com/${MIHENK_DEPOSU}/releases/download/`)) { bitir({}); return 'bozuk'; }
    inis.durum = 'iniyor'; inis.yuzde = 0;
    await dogrulayarakIndir(dosya, zip, 'mihenk', (inen, toplam) => { inis.yuzde = toplam ? Math.floor((inen * 100) / toplam) : 0; });
    inis.durum = 'deneniyor';
    agacSil(ham);
    mkdirSync(ham, { recursive: true });
    await zipAc(zip, ham, 'mihenk');
    const ust = readdirSync(ham);
    const acilan = join(ham, ust[0] ?? '');
    const saglam = ust.length === 1 && surumOku(join(acilan, 'app')) === s.surum && existsSync(join(acilan, 'app', 'dist', 'src', 'gecis.js')) &&
      existsSync(join(acilan, 'node', 'node.exe')) && await (o.dene ?? yeniyiDene)(acilan);
    if (!saglam) { bitir({ istenmeyen: [...new Set([...(ilk.istenmeyen ?? []), s.surum])], sonuc: { durum: 'olmadi', surum: s.surum, eski: simdiki, zaman: simdi } }); return 'bozuk'; }
    // Onceden hazirlanmis ama gecilmemis surum varsa yerini bu alir.
    gdYaz(paket, { ...gdOku(paket), hazir: null });
    agacSil(join(g, 'yeni'));
    renameSync(acilan, join(g, 'yeni'));
    araciHazirla(paket, join(g, 'yeni', 'node', 'node.exe'), join(g, 'yeni', 'app', 'dist', 'src'));
    bitir({ hazir: s.surum, yon: 'ileri' });
    return 'hazir';
  } catch (e) {
    if (e instanceof Error && e.message.includes('SHA-256')) { bitir({}); return 'bozuk'; } // yarin yeniden denenir
    return 'ag';
  } finally {
    inis.durum = 'bos';
    try { agacSil(zip); agacSil(ham); } catch { /* sonraki denetimde silinir */ }
    birak();
  }
}

/** "Onceki surume don": gecis betigi onceki kopyayi yerine koyacak sekilde hazirlanir. */
export function geriDonusuHazirla(paket = paketKoku()): boolean {
  if (!paket) return false;
  const d = gdOku(paket);
  if (!d.onceki || d.suren || !existsSync(join(guncellemeDizini(paket), 'onceki', 'node', 'node.exe'))) return false;
  araciHazirla(paket, join(paket, 'node', 'node.exe'), dirname(fileURLToPath(import.meta.url)));
  gdYaz(paket, { ...d, hazir: d.onceki, yon: 'geri' });
  return true;
}

/** Pencere kapanirken: bekleyen gecis varsa bu surec bitince yapilir. yenidenAc: sonra pencere yeniden acilir. */
export function gecisiBaslat(yenidenAc = false, paket = paketKoku()): boolean {
  if (!paket || !gdOku(paket).hazir) return false;
  const arac = join(guncellemeDizini(paket), 'arac');
  if (!existsSync(join(arac, 'gecis.js'))) return false;
  spawn(join(arac, 'node.exe'), [join(arac, 'gecis.js'), '--bekle', String(process.pid), ...(yenidenAc ? ['--ac'] : [])], { cwd: arac, detached: true, stdio: 'ignore', windowsHide: true }).unref();
  return true;
}

/**
 * Proje baska bir mihenk surumuyle kurulmussa dosyalari bu surume yenilenir. Kullanicinin elle degistirdigi dosyaya dokunulmaz.
 * Donus: yenilendiyse ne oldugu; gerek yoksa ya da yapilamadiysa null (pencere yine acilir, "Kur / guncelle" hatayi gosterir).
 */
export function projeyiYenile(kok: string): { surum: string; yazilan: number; korunan: string[] } | null {
  try {
    if (!existsSync(join(kok, '.mihenk', 'kurulum.json'))) return null;
    const surum = surumOku();
    if (!surum || kayitOku(kok).mihenk_surumu === surum) return null;
    const s = kur(kok, { esitle: true, elleDegiseniKoru: true });
    return { surum, yazilan: s.yazilan.length + (s.geri_alinan?.length ?? 0), korunan: s.korunan ?? [] };
  } catch {
    return null;
  }
}
