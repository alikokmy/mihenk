// OpenCode'u tek tikla kurma (Asama 48; kullanici istegi 2026-12-06): aboneligi ya da kurulu yapay zeka araci olmayan kullanici icin.
// OpenCode (MIT) hesap istemeden ucretsiz modellerle calisir (olcum: SONUCLAR "Surum 0.10"). Adimlar:
//   1. GitHub'daki son surumun bilgisi okunur; bu bilgisayarin mimarisine uyan Windows zip'i secilir;
//   2. zip indirilir, SHA-256'si surumun kendi yayinladigi ozetle karsilastirilir (uymazsa dosya silinir, kurulmaz);
//   3. Windows'un kendi tar'iyla kullanici klasorune (%LOCALAPPDATA%\mihenk\opencode) acilir; yonetici izni gerekmez;
//   4. "opencode --version" ile calistigi denetlenir. Eski kopya ancak yenisi hazir olunca degistirilir.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { mihenkOpencodeDizini } from './ajanlar.js';

/** Kurulan OpenCode'un "--version" ile denetiminde en cok bekleme (ms); ilk acilis yavas olabilir. */
const SURUM_DENETIMI_MS = 60000;

export const OPENCODE_DEPOSU = 'anomalyco/opencode';
/** Pencerede "OpenCode'un sitesi" baglantisi (sayfa dis kaynak icermez; adres sunucudan gelir). */
export const OPENCODE_SITESI = 'https://opencode.ai';

export interface OpencodeKurDurumu {
  durum: 'bekliyor' | 'indiriliyor' | 'aciliyor' | 'tamam' | 'hata';
  inen: number;
  toplam: number;
  surum?: string;
  yol?: string;
  hata?: string;
}

export interface OpencodeKurSecenekleri {
  /** GitHub API koku (testler sahte sunucu verir). */
  api?: string;
  /** Kurulum klasoru; varsayilan %LOCALAPPDATA%\mihenk\opencode. */
  hedef?: string;
  ilerleme?: (d: OpencodeKurDurumu) => void;
  /** Kurulan programi "--version" ile denetle (testlerde sahte dosya oldugu icin kapali). */
  surumDenetle?: boolean;
  /** OpenCode'un lisans metnini (MIT) de indir; pakete dagitim icin gerekir (Asama 49). */
  lisans?: boolean;
}

/** Bu bilgisayar icin zip adi; Windows disinda null (OpenCode'lu kurulum yalniz Windows icin). */
export function opencodeZipAdi(platform = process.platform, mimari = process.arch): string | null {
  if (platform !== 'win32') return null;
  return mimari === 'arm64' ? 'opencode-windows-arm64.zip' : 'opencode-windows-x64.zip';
}

export async function opencodeKur(o: OpencodeKurSecenekleri = {}): Promise<{ surum: string; yol: string }> {
  const api = o.api ?? 'https://api.github.com';
  const hedef = o.hedef ?? mihenkOpencodeDizini();
  const bildir = (d: OpencodeKurDurumu): void => o.ilerleme?.(d);
  const ad = opencodeZipAdi();
  if (!ad) throw new Error('OpenCode kurulumu yalniz Windows icin hazir; bu sistemde OpenCode kendi sitesinden kurulur: https://opencode.ai');
  const basliklar = { 'user-agent': 'mihenk', accept: 'application/vnd.github+json' };
  const bilgiYaniti = await fetch(`${api}/repos/${OPENCODE_DEPOSU}/releases/latest`, { headers: basliklar });
  if (!bilgiYaniti.ok) throw new Error(`OpenCode surum bilgisi alinamadi (GitHub ${bilgiYaniti.status}). Internet baglantisini denetleyin.`);
  const bilgi = (await bilgiYaniti.json()) as { tag_name?: string; assets?: Array<{ name: string; size: number; digest?: string; browser_download_url: string }> };
  const varlik = bilgi.assets?.find((a) => a.name === ad);
  if (!varlik) throw new Error(`OpenCode surumunde ${ad} bulunamadi.`);
  const beklenen = /^sha256:([0-9a-f]{64})$/.exec(varlik.digest ?? '')?.[1];
  if (!beklenen) throw new Error('OpenCode surumu dosya ozetini (SHA-256) yayinlamamis; dogrulanamayan dosya kurulmaz.');
  const surum = (bilgi.tag_name ?? '').replace(/^v/, '') || 'bilinmiyor';

  mkdirSync(dirname(hedef), { recursive: true });
  const zip = `${hedef}.indirilen.zip`;
  const yeni = `${hedef}.yeni`;
  rmSync(zip, { force: true });
  rmSync(yeni, { recursive: true, force: true });
  try {
    const yanit = await fetch(varlik.browser_download_url, { headers: { 'user-agent': 'mihenk' } });
    if (!yanit.ok || !yanit.body) throw new Error(`OpenCode indirilemedi (${yanit.status}).`);
    const toplam = varlik.size;
    let inen = 0;
    const ozet = createHash('sha256');
    const yaz = createWriteStream(zip);
    bildir({ durum: 'indiriliyor', inen, toplam, surum });
    let son = 0;
    for await (const parca of yanit.body as unknown as AsyncIterable<Uint8Array>) {
      ozet.update(parca);
      inen += parca.length;
      if (!yaz.write(parca)) await new Promise<void>((ok) => yaz.once('drain', () => ok()));
      if (inen - son > 1024 * 1024 || inen === toplam) { son = inen; bildir({ durum: 'indiriliyor', inen, toplam, surum }); }
    }
    await new Promise<void>((ok, red) => yaz.end((e?: Error | null) => (e ? red(e) : ok())));
    if (ozet.digest('hex') !== beklenen) throw new Error('Indirilen OpenCode dosyasi dogrulanamadi (SHA-256 uymuyor); kurulmadi. Yeniden deneyin.');

    bildir({ durum: 'aciliyor', inen, toplam, surum });
    mkdirSync(yeni, { recursive: true });
    const tar = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
    const r = spawnSync(tar, ['-xf', zip, '-C', yeni], { encoding: 'utf8', windowsHide: true });
    if (r.status !== 0) throw new Error(`OpenCode zip'i acilamadi: ${(r.stderr || r.error?.message || '').split('\n')[0]}`);
    const exe = join(yeni, process.platform === 'win32' ? 'opencode.exe' : 'opencode');
    if (!existsSync(exe)) throw new Error('OpenCode zip\'inde program bulunamadi.');
    let gercekSurum = surum;
    if (o.surumDenetle !== false) {
      const v = spawnSync(exe, ['--version'], { encoding: 'utf8', windowsHide: true, timeout: SURUM_DENETIMI_MS, stdio: ['ignore', 'pipe', 'pipe'] });
      const m = /(\d+\.\d+\.\d+)/.exec(`${v.stdout ?? ''}`);
      if (v.status !== 0 || !m) throw new Error('Kurulan OpenCode calismadi (--version).');
      gercekSurum = m[1]!;
    }
    if (o.lisans) {
      const l = await fetch(`https://raw.githubusercontent.com/${OPENCODE_DEPOSU}/${bilgi.tag_name}/LICENSE`, { headers: { 'user-agent': 'mihenk' } });
      if (!l.ok) throw new Error('OpenCode lisans metni indirilemedi; lisanssiz dagitim yapilmaz.');
      writeFileSync(join(yeni, 'LICENSE'), await l.text());
    }
    rmSync(hedef, { recursive: true, force: true });
    renameSync(yeni, hedef);
    const yol = join(hedef, process.platform === 'win32' ? 'opencode.exe' : 'opencode');
    bildir({ durum: 'tamam', inen, toplam, surum: gercekSurum, yol });
    return { surum: gercekSurum, yol };
  } finally {
    rmSync(zip, { force: true });
    rmSync(yeni, { recursive: true, force: true });
  }
}
