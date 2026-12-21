// Eski kodda kosu (Asama 85-86; metamorfik mutant sayilari ve OK-689 "ayni is" sinamasi). Dogrulama komutu, isin basindaki commit'in
// gecici git calisma agacinda (worktree) kosar; ana klasore dokunulmaz, ajan kosu sirasinda calismayi surdurebilir.
// Git'in izlemedigi bagimlilik klasorleri (node_modules, .venv) kopyaya baglanir (Windows'ta junction); yoksa komut kopyada baska
// nedenle kalirdi. Bilinen sinir: bagimlilik klasoru ana koddan kurulmussa (Python "editable" kurulum) kopyadaki kosu ana kodu
// okuyabilir; sonuc "supheli olabilir" diye yazilir, karar verilmez.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, symlinkSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { agacSil } from './agac.js';
import { TEST_DOSYASI } from './bekci.js';
import { komutuCalistir, komutuCoz, type KosuSonucu } from './dogrulama.js';
import { projeYolu } from './proje-yolu.js';

/** Kopyaya baglanan, git'in izlemedigi bagimlilik klasorleri. */
export const BAGIMLILIK_KLASORLERI = ['node_modules', '.venv', 'venv', 'env', 'vendor', '.tox'] as const;

function git(kok: string, args: string[]): { tamam: boolean; cikti: string } {
  const r = spawnSync('git', args, { cwd: kok, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
  return { tamam: r.status === 0, cikti: typeof r.stdout === 'string' ? r.stdout : '' };
}

/** Su anki commit; git deposu degilse ya da commit yoksa null. */
export function suAnkiCommit(kok: string): string | null {
  const r = git(kok, ['rev-parse', '--verify', '-q', 'HEAD']);
  return r.tamam && r.cikti.trim() ? r.cikti.trim() : null;
}

/** Tabandan beri degisen dosyalar: izlenen degisiklikler ve git'in yok saymadigi yeni dosyalar. */
export function degisenDosyalar(kok: string, taban: string): string[] | null {
  const d = git(kok, ['diff', '--name-only', '-z', taban]);
  const y = git(kok, ['ls-files', '-z', '-o', '--exclude-standard']);
  if (!d.tamam || !y.tamam) return null;
  return [...new Set([...d.cikti.split('\0'), ...y.cikti.split('\0')].filter(Boolean))];
}

/** Kaynak kod sayilan uzantilar (belge, veri ve ayar dosyasi degil). Nokta ile baslayan klasorler (arac ayarlari) sayilmaz. */
const KOD_DOSYASI = /^(?!\.)(?!node_modules\/).*\.([cm]?[jt]sx?|py|go|rs|java|kt|cs|c|cc|cpp|h|hpp|rb|php|swift|sh|ps1|sql|vue|svelte)$/i;

export interface KodDegisikligi {
  /** Tabandan beri degisen kaynak dosyalari (test haric). */
  kaynak: string[];
  /** Tabandan beri test dosyasi degisti ya da eklendi mi. */
  test_var: boolean;
  /** Degisen kaynak ve test dosyalarinin yol + icerik ozeti. */
  ozet: string;
}

/** Tabandan beri kod degisikligi (Asama 88); git yoksa ya da kod degismediyse null. Dosya okunur, hicbir sey calistirilmaz. */
export function kodDegisikligi(kok: string, taban: string | null): KodDegisikligi | null {
  if (taban === null) return null;
  const kod = (degisenDosyalar(kok, taban) ?? []).filter((y) => KOD_DOSYASI.test(y)).sort();
  const kaynak = kod.filter((y) => !TEST_DOSYASI.test(y));
  if (kaynak.length === 0) return null;
  const h = createHash('sha256');
  for (const y of kod) {
    h.update(`${y}\0`);
    try { h.update(readFileSync(join(kok, y))); } catch { h.update('silindi'); }
  }
  return { kaynak, test_var: kod.length > kaynak.length, ozet: h.digest('hex') };
}

export interface EskiKosu {
  sonuc: KosuSonucu;
  /** Proje kokune gore cikti dosyasi. */
  goreliDosya: string;
}

/**
 * Komutu `taban` commit'inin gecici kopyasinda kosar; `tasinan` dosyalar (proje kokune gore) ana klasordeki halleriyle kopyaya yazilir.
 * Kopya kurulamazsa null (cagiran denetimi atlar). Kopya her durumda silinir; baglanan klasorlerin icine dokunulmaz.
 */
export async function eskiKoddaKos(g: {
  kok: string; taban: string; komut: string; izinli: readonly string[]; zamanAsimiMs: number; sonZamanMs?: number;
  tasinan: readonly string[]; ad: string;
}): Promise<EskiKosu | null> {
  const goreliKopya = `.mihenk/eski/${g.ad}-${process.pid}-${Date.now()}`;
  const kopya = join(g.kok, goreliKopya);
  mkdirSync(dirname(kopya), { recursive: true });
  if (!git(g.kok, ['worktree', 'add', '--detach', '-q', kopya, g.taban]).tamam) return null;
  const baglar: string[] = [];
  try {
    for (const ad of BAGIMLILIK_KLASORLERI) {
      const kaynak = join(g.kok, ad);
      const hedef = join(kopya, ad);
      if (existsSync(kaynak) && !existsSync(hedef)) {
        symlinkSync(kaynak, hedef, 'junction');
        baglar.push(hedef);
      }
    }
    for (const yol of g.tasinan) {
      const hedef = projeYolu(kopya, yol, 'dosya');
      mkdirSync(dirname(hedef), { recursive: true });
      copyFileSync(projeYolu(g.kok, yol, 'dosya'), hedef);
    }
    const goreliDosya = `.mihenk/ciktilar/${g.ad}-${process.pid}.txt`;
    const sonuc = await komutuCalistir(komutuCoz(g.komut, g.izinli), {
      cwd: kopya, zamanAsimiMs: g.zamanAsimiMs, sonZamanMs: g.sonZamanMs, ciktiDosyasi: projeYolu(g.kok, goreliDosya, 'dosya'),
    });
    return { sonuc, goreliDosya };
  } finally {
    // Once baglar kopar (klasorun kendisi; hedefin icine inilmez), sonra kopya silinir.
    for (const b of baglar) {
      try {
        if (lstatSync(b).isSymbolicLink()) unlinkSync(b);
      } catch {
        // bag zaten yok
      }
    }
    git(g.kok, ['worktree', 'remove', '--force', kopya]);
    agacSil(kopya);
    git(g.kok, ['worktree', 'prune']);
  }
}

/**
 * Esdegerlik icin cikti suzgeci (Asama 86; metamorfik G54: sure, yol ve zaman farki "farkli" sayilmaz): proje kokunun ve gecici
 * kopyanin yolu, sureler (12ms, 1.5 s), ISO zaman damgalari ve satir sonu farki silinir.
 */
export function ciktiSuz(metin: string, kok: string): string {
  const kokler = [kok, kok.replace(/\\/g, '/'), kok.replace(/\//g, '\\')];
  let m = metin.replace(/\r\n?/g, '\n');
  for (const k of kokler) m = m.split(k).join('<KOK>');
  return m
    .replace(/<KOK>[\\/]\.mihenk[\\/]eski[\\/][^\\/\s'"]+/g, '<KOK>')
    .replace(/<KOK>[^\s'"]*/g, (y) => y.replace(/\\/g, '/'))
    .replace(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?/g, '<ZAMAN>')
    .replace(/\b\d+(\.\d+)?\s*(ms|s|sn|sec|secs|seconds|saniye)\b/gi, '<SURE>')
    .replace(/\b(duration_ms|duration|time|sure_ms)\b([ :=]+)[\d.]+/gi, '$1$2<SURE>')
    .split('\n').map((s) => s.trimEnd()).join('\n').trim();
}

/** Yeni ve eski kodun ciktisi suzgecten sonra ayni mi? Ayniysa null; degilse kisa aciklama. */
export function esdegerlikFarki(kok: string, yeniDosya: string, eskiDosya: string, eskiGecti: boolean): string | null {
  if (!eskiGecti) return 'dogrulama eski kodda kaldi, yeni kodda gecti (davranis degisti)';
  let yeni: string;
  let eski: string;
  try {
    yeni = ciktiSuz(readFileSync(yeniDosya, 'utf8'), kok);
    eski = ciktiSuz(readFileSync(eskiDosya, 'utf8'), kok);
  } catch {
    return 'cikti dosyasi okunamadi';
  }
  if (yeni === eski) return null;
  const y = yeni.split('\n');
  const e = eski.split('\n');
  let i = 0;
  while (i < Math.min(y.length, e.length) && y[i] === e[i]) i += 1;
  const kes = (s: string | undefined): string => (s === undefined ? '(yok)' : JSON.stringify(s.slice(0, 120)));
  return `ciktinin ${i + 1}. satiri farkli: eski ${kes(e[i])}, yeni ${kes(y[i])}`;
}

/**
 * Dogrulama bu test dosyasini kosuyor mu (Asama 105; izlek #144): dosyanin yolu ya da uzantisiz adi komutta ya da kosularin
 * ciktisinda geciyorsa "kapsaniyor" sayilir. Kesin degildir: adlari basmayan sessiz bir test kosucusu kapsadigi dosyayi da
 * "gecmiyor" gosterir; bu yuzden kapsanmayan dosya kuskudan dusmez, nedeni "kosmuyor olabilir" diye ayri yazilir.
 */
export function testAdiGeciyor(metin: string, yol: string): boolean {
  const m = metin.toLowerCase().replace(/\\/g, '/');
  const y = yol.toLowerCase().replace(/\\/g, '/');
  if (m.includes(y)) return true;
  const ad = y.slice(y.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');
  return ad.length >= 4 && new RegExp(`(^|[^a-z0-9_])${ad.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}([^a-z0-9_]|$)`).test(m);
}
