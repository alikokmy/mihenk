// GitHub surumunden dogrulayarak indirme (Asama 48'den ayrildi, Asama 98). mihenk'in internete giden tek dosyasi budur: OpenCode kurulumu
// (kullanicinin dugmesi) ve mihenk'in kendi guncellemesi kullanir. Yalniz dosya alinir; projeden ya da kullanicidan hicbir sey gonderilmez.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { agacSil } from './agac.js';

/** Surum bilgisi sorusunda en cok bekleme (ms). */
const BILGI_ZAMAN_ASIMI_MS = 15_000;
/** Tek dosyanin indirilmesinde en cok bekleme (ms). */
export const INDIRME_ZAMAN_ASIMI_MS = 3_600_000;

export interface SurumDosyasi { ad: string; boyut: number; ozet: string | null; adres: string }
export interface SurumBilgisi { etiket: string; surum: string; dosyalar: SurumDosyasi[] }
export const GITHUB_API = 'https://api.github.com';

const basliklar = { 'user-agent': 'mihenk' };

/** Deponun son surumu. ad: hata iletisinde gecen program adi. */
export async function sonSurum(depo: string, ad: string, api = GITHUB_API): Promise<SurumBilgisi> {
  const y = await fetch(`${api}/repos/${depo}/releases/latest`, { headers: { ...basliklar, accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(BILGI_ZAMAN_ASIMI_MS) });
  if (!y.ok) throw new Error(`${ad} surum bilgisi alinamadi (GitHub ${y.status}). Internet baglantisini denetleyin.`);
  const b = (await y.json()) as { tag_name?: string; assets?: Array<{ name: string; size: number; digest?: string; browser_download_url: string }> };
  return {
    etiket: b.tag_name ?? '', surum: (b.tag_name ?? '').replace(/^v/, ''),
    dosyalar: (b.assets ?? []).map((a) => ({ ad: a.name, boyut: a.size, ozet: /^sha256:([0-9a-f]{64})$/.exec(a.digest ?? '')?.[1] ?? null, adres: a.browser_download_url })),
  };
}

/** Dosyayi indirir ve SHA-256'sini surumun yayinladigi ozetle karsilastirir; uymazsa dosya silinir ve hata verir. */
export async function dogrulayarakIndir(d: SurumDosyasi, hedef: string, ad: string, ilerleme?: (inen: number, toplam: number) => void): Promise<void> {
  if (!d.ozet) throw new Error(`${ad} surumu dosya ozetini (SHA-256) yayinlamamis; dogrulanamayan dosya kurulmaz.`);
  agacSil(hedef);
  try {
    const yanit = await fetch(d.adres, { headers: basliklar, signal: AbortSignal.timeout(INDIRME_ZAMAN_ASIMI_MS) });
    if (!yanit.ok || !yanit.body) throw new Error(`${ad} indirilemedi (${yanit.status}).`);
    let inen = 0;
    let son = 0;
    const ozet = createHash('sha256');
    const yaz = createWriteStream(hedef);
    let yazmaHatasi: Error | null = null;
    yaz.on('error', (e) => { yazmaHatasi = e; });
    ilerleme?.(0, d.boyut);
    for await (const parca of yanit.body as unknown as AsyncIterable<Uint8Array>) {
      if (yazmaHatasi) throw yazmaHatasi;
      ozet.update(parca);
      inen += parca.length;
      if (!yaz.write(parca)) await new Promise<void>((ok) => { const bitti = (): void => { yaz.off('drain', bitti); yaz.off('error', bitti); ok(); }; yaz.once('drain', bitti); yaz.once('error', bitti); });
      if (inen - son > 1024 * 1024 || inen === d.boyut) { son = inen; ilerleme?.(inen, d.boyut); }
    }
    await new Promise<void>((ok, red) => { if (yazmaHatasi) return red(yazmaHatasi); yaz.once('error', red); yaz.end(() => ok()); });
    if (ozet.digest('hex') !== d.ozet) throw new Error(`Indirilen ${ad} dosyasi dogrulanamadi (SHA-256 uymuyor); kurulmadi. Yeniden deneyin.`);
  } catch (e) {
    agacSil(hedef);
    throw e;
  }
}

/** Zip'i Windows'un kendi tar'iyla acar. Yollar goreli verilir: klasor adinda Turkce harf olsa da calisir. */
export function zipAc(zip: string, hedef: string, ad: string): Promise<void> {
  const tar = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  if (dirname(zip) !== dirname(hedef)) throw new Error('zip ile hedef ayni klasorde olmali');
  return new Promise((ok, red) => {
    execFile(tar, ['-xf', join('..', basename(zip))], { cwd: hedef, windowsHide: true }, (e, _c, hata) => (e ? red(new Error(`${ad} zip'i acilamadi: ${(hata || e.message).split('\n')[0]}`)) : ok()));
  });
}

/** Deponun bir metin dosyasi (OpenCode'un lisansi). */
export async function depoMetni(depo: string, etiket: string, yol: string): Promise<string | null> {
  const l = await fetch(`https://raw.githubusercontent.com/${depo}/${etiket}/${yol}`, { headers: basliklar, signal: AbortSignal.timeout(BILGI_ZAMAN_ASIMI_MS) });
  return l.ok ? l.text() : null;
}
