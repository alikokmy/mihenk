// Surum gecisi (Asama 98). Pencere kapaninca ya da Mihenk-Ac.cmd acilirken, paketin DISINDAKI bir Node kopyasiyla (guncelleme\arac) kosar:
// paketin Node'u calisirken gecilmez. Bu yuzden yalniz Node'un kendi modullerini ve agac.js'i kullanir.
//   1) mihenk'i kullanan bir surec varsa (is listesi, ajan oturumunun defter sunucusu) hicbir sey degismez, sonraki firsata kalir;
//      yoksa paketin parcalari tek tek guncelleme\ara'ya, yenileri yerine tasinir;
//   2) yeni surum yerinde denenir (cli.js ac --sina). Acilmazsa hepsi geri konur ve o surum bir daha denenmez;
//   3) elektrik kesilirse Mihenk-Ac.cmd ayni betigi yeniden calistirir; kaldigi yonden surer.
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { uptime } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { agacSil } from './agac.js';

/** Yeni surumun acilis denemesinde en cok bekleme (ms). */
export const SINAMA_MS = 120_000;
/** Kapanan pencerenin ya da suren baska bir gecisin bitmesini en cok bekleme (ms). */
const BEKLEME_MS = 60_000;
/** Tasima denemesi ve denemeler arasi bekleme (ms): virus taramasi dosyayi kisa sure kilitleyebilir. */
const TASIMA_DENEME = 10;
const TASIMA_BEKLE_MS = 200;

/** Paketin surumle degisen parcalari.  OpenCode kendi surumuyle kalir. */
export const PARCALAR = ['node', 'app', 'mihenk.cmd', 'Mihenk-Ac.cmd', 'Projeye-kur.cmd', 'KURULUM.txt'] as const;

export interface GuncellemeDurumu {
  /** Kullanici kapatti. */
  kapali?: boolean;
  son_denetim?: number;
  /** Gecilmeyi bekleyen surum ve nereden gelecegi. */
  hazir?: string | null;
  yon?: 'ileri' | 'geri';
  /** Yarida kalan gecis: parcalar yerlestiriliyor ya da geri konuyor. */
  suren?: 'yerlestir' | 'geri_koy' | null;
  /** Donulebilecek onceki surum. */
  onceki?: string | null;
  /** Acilmayan ya da kullanicinin geri dondugu surumler: kendiliginden kurulmaz. */
  istenmeyen?: string[];
  sonuc?: { durum: 'gecildi' | 'olmadi'; surum: string; eski: string; zaman: number } | null;
}

export const guncellemeDizini = (paket: string): string => join(paket, 'guncelleme');
export function gdOku(paket: string): GuncellemeDurumu {
  try { const d = JSON.parse(readFileSync(join(guncellemeDizini(paket), 'durum.json'), 'utf8')) as GuncellemeDurumu | null; return d && typeof d === 'object' ? d : {}; } catch { return {}; }
}
export function gdYaz(paket: string, d: GuncellemeDurumu): void {
  const yol = join(guncellemeDizini(paket), 'durum.json');
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(`${yol}.tmp`, JSON.stringify(d, null, 2) + '\n');
  renameSync(`${yol}.tmp`, yol);
}

const uyu = (ms: number): void => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
const yasiyor = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };

/** Ayni anda tek sahip. Kilidi birakmadan olen (ya da bilgisayarla kapanan) surecin kilidi devralinir. */
export function kilitAl(paket: string, ad: string): (() => void) | null {
  const yol = join(guncellemeDizini(paket), ad);
  mkdirSync(dirname(yol), { recursive: true });
  for (let n = 0; n < 2; n++) {
    try { writeFileSync(yol, String(process.pid), { flag: 'wx' }); return () => agacSil(yol); } catch { /* var */ }
    try {
      const acilistanSonra = statSync(yol).mtimeMs > Date.now() - uptime() * 1000;
      if (acilistanSonra && yasiyor(Number(readFileSync(yol, 'utf8')))) return null;
      agacSil(yol);
    } catch { /* bu arada birakildi */ }
  }
  return null;
}

/** Paketin Node'u su an calisiyor mu (is listesi, ajan oturumunun defter sunucusu, acik pencere)? Windows calisan programi yazmaya acmaz. */
function kullanimda(paket: string): boolean {
  for (let n = 1; ; n++) {
    try { closeSync(openSync(join(paket, 'node', 'node.exe'), 'r+')); return false; } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false;
      if (n >= TASIMA_DENEME) return true;
      uyu(TASIMA_BEKLE_MS);
    }
  }
}

function tasi(a: string, b: string, deneme = TASIMA_DENEME): void {
  for (let n = 1; ; n++) {
    try { renameSync(a, b); return; } catch (e) {
      if (n >= deneme) throw e;
      uyu(TASIMA_BEKLE_MS);
    }
  }
}

/** Paketi gercekten acip dener: pencere sunucusu baslar, sayfayi verir, kapanir. */
export function sina(paket: string): boolean {
  const r = spawnSync(join(paket, 'node', 'node.exe'), ['--disable-warning=ExperimentalWarning', join(paket, 'app', 'dist', 'src', 'cli.js'), 'ac', '--sina'],
    { cwd: guncellemeDizini(paket), windowsHide: true, timeout: SINAMA_MS, stdio: 'ignore' });
  return r.status === 0;
}

export type GecisSonucu = 'yok' | 'mesgul' | 'gecildi' | 'olmadi';

/** Bekleyen gecisi yapar. dene: testler icin acilis denemesi. */
export function gec(paket: string, dene: (paket: string) => boolean = sina): GecisSonucu {
  const g = guncellemeDizini(paket);
  let d = gdOku(paket);
  const yaz = (x: GuncellemeDurumu): void => { d = { ...d, ...x }; gdYaz(paket, d); };
  if (!d.hazir) return 'yok';
  const surum = d.hazir;
  const geri = d.yon === 'geri';
  const kaynak = join(g, geri ? 'onceki' : 'yeni');
  const ara = join(g, 'ara');
  const eski = (): string => { for (const y of [ara, paket]) { try { return (JSON.parse(readFileSync(join(y, 'app', 'package.json'), 'utf8')) as { version: string }).version; } catch { /* sonraki */ } } return ''; };

  const geriKoy = (): void => {
    yaz({ suren: 'geri_koy' });
    for (const x of PARCALAR) {
      if (!existsSync(join(ara, x))) continue;
      if (existsSync(join(paket, x))) { if (existsSync(join(kaynak, x))) agacSil(join(kaynak, x)); tasi(join(paket, x), join(kaynak, x)); }
      tasi(join(ara, x), join(paket, x));
    }
  };
  const olmadi = (): GecisSonucu => {
    const e = eski();
    geriKoy();
    // Acilmayan surum atilir; geri donulemeyen onceki surum de bir ise yaramaz.
    yaz({ hazir: null, suren: null, yon: undefined, istenmeyen: [...new Set([...(d.istenmeyen ?? []), surum])], ...(geri ? { onceki: null } : {}), sonuc: { durum: 'olmadi', surum, eski: e, zaman: Date.now() } });
    agacSil(kaynak); agacSil(ara);
    return 'olmadi';
  };
  if (d.suren === 'geri_koy') return olmadi();

  if (!d.suren) {
    if (!existsSync(join(kaynak, 'node', 'node.exe')) || !existsSync(join(kaynak, 'app', 'package.json'))) { yaz({ hazir: null, yon: undefined }); return 'yok'; }
    if (kullanimda(paket)) return 'mesgul';
    agacSil(ara);
    mkdirSync(ara, { recursive: true });
    yaz({ suren: 'yerlestir' });
    try { tasi(join(paket, 'node'), join(ara, 'node')); } catch { yaz({ suren: null }); return 'mesgul'; }
  }
  try {
    for (const x of PARCALAR) {
      if (!existsSync(join(kaynak, x))) continue; // yerlesti ya da bu surumde yok
      if (existsSync(join(paket, x)) && !existsSync(join(ara, x))) tasi(join(paket, x), join(ara, x));
      tasi(join(kaynak, x), join(paket, x));
    }
  } catch {
    // Arada bir parca tutuldu: eski surum yerine konur, gecis bekler.
    geriKoy();
    yaz({ suren: null });
    return 'mesgul';
  }
  if (!dene(paket)) return olmadi();
  const e = eski();
  if (geri) {
    // Kullanici geri dondu: biraktigi surum kendiliginden yeniden kurulmaz.
    yaz({ hazir: null, suren: null, yon: undefined, onceki: null, istenmeyen: [...new Set([...(d.istenmeyen ?? []), e])], sonuc: { durum: 'gecildi', surum, eski: e, zaman: Date.now() } });
    try { agacSil(kaynak); agacSil(ara); } catch { /* sonraki geciste silinir */ }
  } else {
    let onceki: string | null = null;
    try { agacSil(join(g, 'onceki')); tasi(ara, join(g, 'onceki')); onceki = e; } catch { /* donus kopyasi tutulamadi */ }
    yaz({ hazir: null, suren: null, yon: undefined, onceki, sonuc: { durum: 'gecildi', surum, eski: e, zaman: Date.now() } });
    try { agacSil(kaynak); } catch { /* sonraki geciste silinir */ }
  }
  return 'gecildi';
}

// --- guncelleme\arac\gecis.js [--bekle <pid>] [--ac]
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const paket = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const a = process.argv.slice(2);
  const son = Date.now() + BEKLEME_MS;
  const pid = Number(a[a.indexOf('--bekle') + 1]);
  if (a.includes('--bekle')) while (yasiyor(pid) && Date.now() < son) uyu(TASIMA_BEKLE_MS);
  let birak = kilitAl(paket, 'gecis.kilit');
  while (!birak && Date.now() < son) { uyu(TASIMA_BEKLE_MS); birak = kilitAl(paket, 'gecis.kilit'); }
  if (birak) {
    try {
      if (gdOku(paket).hazir) console.log('mihenk yeni surume geciyor, birkac saniye surer...');
      // Beklemek gerekiyorsa betik yerinde kalir (Mihenk-Ac.cmd onun varligina bakar); yoksa silinir.
      if (gec(paket) !== 'mesgul') agacSil(fileURLToPath(import.meta.url));
    } catch (e) {
      console.error(`mihenk: surum gecisi yapilamadi (${e instanceof Error ? e.message : String(e)})`);
    } finally {
      birak();
    }
  }
  if (a.includes('--ac')) spawn('cmd.exe', ['/d', '/s', '/c', '".\\Mihenk-Ac.cmd"'], { cwd: paket, detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref();
}
