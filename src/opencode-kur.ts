// OpenCode'u tek tikla kurma (Asama 48; kullanici istegi 2026-12-06): aboneligi ya da kurulu yapay zeka araci olmayan kullanici icin.
// OpenCode (MIT) hesap istemeden ucretsiz modellerle calisir (olcum: SONUCLAR "Surum 0.10"). Adimlar:
//   1. GitHub'daki son surumun bilgisi okunur; bu bilgisayarin mimarisine uyan Windows zip'i secilir;
//   2. zip indirilir, SHA-256'si surumun kendi yayinladigi ozetle karsilastirilir (uymazsa dosya silinir, kurulmaz);
//   3. Windows'un kendi tar'iyla kullanici klasorune (%LOCALAPPDATA%\mihenk\opencode) acilir; yonetici izni gerekmez;
//   4. "opencode --version" ile calistigi denetlenir. Eski kopya ancak yenisi hazir olunca degistirilir.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { agacSil } from './agac.js';
import { mihenkOpencodeDizini } from './ajanlar.js';
import { depoMetni, dogrulayarakIndir, sonSurum, zipAc } from './indir.js';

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
  const hedef = o.hedef ?? mihenkOpencodeDizini();
  const bildir = (d: OpencodeKurDurumu): void => o.ilerleme?.(d);
  const ad = opencodeZipAdi();
  if (!ad) throw new Error('OpenCode kurulumu yalniz Windows icin hazir; bu sistemde OpenCode kendi sitesinden kurulur: https://opencode.ai');
  const bilgi = await sonSurum(OPENCODE_DEPOSU, 'OpenCode', o.api);
  const varlik = bilgi.dosyalar.find((a) => a.ad === ad);
  if (!varlik) throw new Error(`OpenCode surumunde ${ad} bulunamadi.`);
  const surum = bilgi.surum || 'bilinmiyor';

  mkdirSync(dirname(hedef), { recursive: true });
  const zip = `${hedef}.indirilen.zip`;
  const yeni = `${hedef}.yeni`;
  agacSil(yeni);
  const toplam = varlik.boyut;
  try {
    await dogrulayarakIndir(varlik, zip, 'OpenCode', (inen) => bildir({ durum: 'indiriliyor', inen, toplam, surum }));
    const inen = toplam;
    bildir({ durum: 'aciliyor', inen, toplam, surum });
    mkdirSync(yeni, { recursive: true });
    await zipAc(zip, yeni, 'OpenCode');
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
      const l = await depoMetni(OPENCODE_DEPOSU, bilgi.etiket, 'LICENSE');
      if (l === null) throw new Error('OpenCode lisans metni indirilemedi; lisanssiz dagitim yapilmaz.');
      writeFileSync(join(yeni, 'LICENSE'), l);
    }
    agacSil(hedef);
    renameSync(yeni, hedef);
    const yol = join(hedef, process.platform === 'win32' ? 'opencode.exe' : 'opencode');
    bildir({ durum: 'tamam', inen, toplam, surum: gercekSurum, yol });
    return { surum: gercekSurum, yol };
  } finally {
    agacSil(zip);
    agacSil(yeni);
  }
}
