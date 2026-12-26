// Degisikliklerin saklanmasi (Ilke 3: uzak depo varsayilmaz). Uc kip:
//   yok           : yalniz defter tutulur, git'e dokunulmaz;
//   yerel         : yalniz bu bilgisayarda commit (varsayilan);
//   yerel_gonder  : commit ve push. Push yalniz bu kipte ve yalniz uzak depo varsa yapilir.
// Is baslarken zaten degisik olan dosya kullanicinin olabilir, commit'e girmez. Ama onu onceki bir mihenk isi oyle biraktiysa ve o zamandan
// beri degismediyse sahibi mihenk'tir: sonraki gecen isle girer (Asama 110; futbol olcumunde ana dosya 5 gun hic kaydedilmemisti).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gitKokuMu } from './bekci.js';
import { isFotografi } from './geri.js';
import { projeYolu } from './proje-yolu.js';

export type SaklamaKipi = 'yok' | 'yerel' | 'yerel_gonder';
export const SAKLAMA_KIPLERI: readonly SaklamaKipi[] = ['yok', 'yerel', 'yerel_gonder'];

export interface SaklamaSonucu {
  commit: boolean;
  push: boolean;
  not: string;
}

function git(kok: string, argumanlar: string[], timeout?: number): { kod: number | null; cikti: string; stdout: string } {
  const r = spawnSync('git', argumanlar, { cwd: kok, encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024, timeout });
  return { kod: r.error ? null : r.status, cikti: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim(), stdout: r.stdout ?? '' };
}

export interface GitDurumu {
  head: string;
  dal: string;
  yollar: Map<string, string>;
  /** Degisik dosyalarin icerik ozeti; silinmisse SILINMIS, okunamazsa yok. */
  ozetler: Map<string, string>;
}

export function gitDurumu(kok: string): GitDurumu | null {
  if (!gitKokuMu(kok)) return null;
  const durum = git(kok, ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all']);
  if (durum.kod !== 0) return null;
  const yollar = new Map(durum.stdout.split('\0').filter(Boolean).map((s) => [s.slice(3), s.slice(0, 2)]));
  return { head: git(kok, ['rev-parse', '--verify', 'HEAD']).stdout.trim(), dal: git(kok, ['symbolic-ref', '-q', 'HEAD']).stdout.trim(), yollar, ozetler: ozetle(kok, yollar.keys()) };
}

const SILINMIS = 'silinmis';
function ozetle(kok: string, yollar: Iterable<string>): Map<string, string> {
  const m = new Map<string, string>();
  for (const g of yollar) {
    try { m.set(g, createHash('sha256').update(readFileSync(join(kok, g))).digest('hex')); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') m.set(g, SILINMIS); }
  }
  return m;
}

/** birakilan: mihenk islerinin degistirip commit'e girmeden biraktigi dosyalar ve o halleri. suren: yarida kesilirse ayni is ayni baslangictan surer. */
interface SaklamaKaydi { birakilan: Record<string, string>; suren?: { kimlik: string; head: string; dal: string; yollar: [string, string][]; ozetler: [string, string][] } }
const kayitYolu = (kok: string): string => projeYolu(kok, '.mihenk/saklama.json', 'dosya');
function kayitOku(kok: string): SaklamaKaydi | null {
  try { const k = JSON.parse(readFileSync(kayitYolu(kok), 'utf8')) as SaklamaKaydi; return k && typeof k.birakilan === 'object' && k.birakilan ? k : null; } catch { return null; }
}
function kayitYaz(kok: string, k: SaklamaKaydi): void {
  try { mkdirSync(dirname(kayitYolu(kok)), { recursive: true }); writeFileSync(kayitYolu(kok), JSON.stringify(k)); } catch { /* yazilamazsa dosyalar kullanicinin sayilir, commit'e girmez */ }
}

/** Kayit tutulmadan once baslamis liste: su anki hali bir mihenk isinin biraktigi halle ayni olan dosyalar. */
function fotograftanBirakilan(kok: string, d: GitDurumu): Record<string, string> {
  const s: Record<string, string> = {};
  let idler: number[] = [];
  try { idler = readdirSync(projeYolu(kok, '.mihenk/geri', 'dizin')).map((a) => /^is-(\d+)-son\.json$/.exec(a)?.[1]).filter((x) => x !== undefined).map(Number).sort((a, b) => b - a); } catch { return s; }
  const kalan = new Set(d.yollar.keys());
  for (const id of idler) {
    if (!kalan.size) break;
    const bas = isFotografi(kok, id, 'bas'), son = isFotografi(kok, id, 'son');
    if (!bas || !son) continue;
    for (const g of [...kalan]) if (bas.dosyalar[g] !== son.dosyalar[g]) { kalan.delete(g); const o = d.ozetler.get(g); if (o !== undefined && o === (son.dosyalar[g] ?? SILINMIS)) s[g] = o; }
  }
  return s;
}

const surenDurum = (s: NonNullable<SaklamaKaydi['suren']>): GitDurumu => ({ head: s.head, dal: s.dal, yollar: new Map(s.yollar), ozetler: new Map(s.ozetler) });

/** Isin basindaki git durumu. eskiListe: kayit yoksa onceki islerin biraktiklari fotograflardan bulunur (yalniz mihenk'in kurdugu programda). */
export function saklamaBasi(kok: string, kimlik: string, eskiListe: boolean): GitDurumu | null {
  const k = kayitOku(kok);
  const d = gitDurumu(kok);
  if (d && k?.suren?.kimlik === kimlik && k.suren.head === d.head && k.suren.dal === d.dal) return surenDurum(k.suren);
  // Baska is yarida kesilip kapanmadiysa degistirdikleri mihenk'indir; yazilmazsa bu isin basinda kullanicinin sanilir (Asama 113).
  const kesilen = d && k?.suren && k.suren.head === d.head && k.suren.dal === d.dal ? surenDurum(k.suren) : null;
  if (d) kayitYaz(kok, { birakilan: k && kesilen ? birakilanlar(d, kesilen, k.birakilan) : k?.birakilan ?? (eskiListe ? fotograftanBirakilan(kok, d) : {}), suren: { kimlik, head: d.head, dal: d.dal, yollar: [...d.yollar], ozetler: [...d.ozetler] } });
  return d;
}
const mihenkinMi = (g: string, once: GitDurumu, birakilan: Record<string, string>): boolean => !once.yollar.has(g) || (once.ozetler.has(g) && birakilan[g] === once.ozetler.get(g));

const birakilanlar = (sonra: GitDurumu, once: GitDurumu, eski: Record<string, string>): Record<string, string> => Object.fromEntries([...sonra.ozetler].filter(([g]) => mihenkinMi(g, once, eski)));

/** Is kapaninca (gecse de kalsa da): commit'e girmeden kalan dosyalardan mihenk'in biraktiklari yazilir. */
export function saklamaSonu(kok: string, once: GitDurumu | null): void {
  const sonra = once && gitDurumu(kok);
  if (!once || !sonra) return;
  const eski = kayitOku(kok)?.birakilan ?? {};
  kayitYaz(kok, { birakilan: birakilanlar(sonra, once, eski) });
}

interface GonderimHedefi {
  uzak: string;
  dal: string;
  hedefDal: string;
  adres: string;
}

export function gonderimHedefi(kok: string): GonderimHedefi | null {
  if (!gitKokuMu(kok)) return null;
  const dal = git(kok, ['symbolic-ref', '--quiet', '--short', 'HEAD']).stdout.trim();
  if (!dal) return null;
  const uzak = git(kok, ['config', '--get', `branch.${dal}.remote`]).stdout.trim();
  const hedefDal = git(kok, ['config', '--get', `branch.${dal}.merge`]).stdout.trim();
  if (!uzak || uzak === '.' || !hedefDal.startsWith('refs/heads/') || git(kok, ['check-ref-format', hedefDal]).kod !== 0) return null;
  const adresler = git(kok, ['remote', 'get-url', '--push', '--all', '--', uzak]).stdout.trim().split(/\r?\n/);
  const adres = adresler[0];
  return adresler.length === 1 && adres ? { uzak, dal, hedefDal, adres } : null;
}

export function sakla(kok: string, kip: SaklamaKipi, mesaj: string, once: GitDurumu | null, onayliHedef: GonderimHedefi | null): SaklamaSonucu {
  if (kip === 'yok') return { commit: false, push: false, not: 'saklama kipi "yok": yalniz defter tutuldu' };
  const sonucYok = (not: string): SaklamaSonucu => ({ commit: false, push: false, not });
  if (!gitKokuMu(kok)) return sonucYok('bu klasor bir git deposu degil veya depo koku degil; yalniz defter tutuldu');
  const sonra = gitDurumu(kok);
  if (!once || !sonra) return sonucYok('git deposu koku ya da is baslangic durumu bulunamadi; yalniz defter tutuldu');
  if (once.head !== sonra.head || once.dal !== sonra.dal) return sonucYok('is sirasinda git dali veya HEAD degisti; otomatik commit atlandi');
  if ([...once.yollar.values(), ...sonra.yollar.values()].some((s) => s[0] !== ' ' && s !== '??')) {
    return sonucYok('hazirlama alaninda degisiklik var; otomatik commit atlandi');
  }
  const anahtar = (g: string): string => process.platform === 'win32' ? g.toLowerCase() : g;
  const birakilan = kayitOku(kok)?.birakilan ?? {};
  const kullanicinin = [...once.yollar.keys()].filter((g) => !mihenkinMi(g, once, birakilan));
  const eskiYollar = new Set(kullanicinin.map(anahtar));
  // Sessiz kalinmaz: isin degistirdigi ama commit'e giremeyen dosya yazilir.
  const disarida = kullanicinin.filter((g) => !/^(\.mihenk|\.git)(\/|$)/i.test(g) && once.ozetler.get(g) !== (sonra.ozetler.get(g) ?? once.ozetler.get(g)));
  const ek = disarida.length ? `; commit'e girmeyen (is baslamadan once degismisti, sizin degisikliginiz olabilir): ${disarida.slice(0, 5).join(', ')}${disarida.length > 5 ? ` ve ${disarida.length - 5} dosya daha` : ''}` : '';
  const yollar = [...sonra.yollar.keys()].filter((g) => {
    if (eskiYollar.has(anahtar(g)) || /^(\.mihenk|\.git)(\/|$)/i.test(g)) return false;
    try { projeYolu(kok, g, 'dosya'); return true; } catch { return false; }
  });
  if (!yollar.length) return sonucYok(`ise ait ayristirilabilir degisiklik yok${ek}`);

  const sahne = git(kok, ['--literal-pathspecs', 'add', '-A', '--', ...yollar]);
  if (sahne.kod !== 0) return sonucYok(`dosyalar hazirlanamadi: ${sahne.cikti.split('\n')[0] ?? ''}`);
  // --only, arada başka bir dosya hazırlansa bile commit'e yalnız bu yolları alır.
  const c = git(kok, ['--literal-pathspecs', 'commit', '-q', '--only', '-m', mesaj, '--', ...yollar]);
  if (c.kod !== 0) {
    const geri = git(kok, ['--literal-pathspecs', 'reset', '-q', '--', ...yollar]);
    const kalinti = geri.kod === 0 ? '' : ' Hazirlama alani geri alinamadi.';
    return sonucYok(`commit yapilamadi: ${c.cikti.split('\n')[0] ?? ''}.${kalinti}`);
  }
  if (kip !== 'yerel_gonder') return { commit: true, push: false, not: `yerelde saklandi (commit); gonderilmedi${ek}` };

  if (git(kok, ['remote']).cikti === '') return { commit: true, push: false, not: `yerelde saklandi; uzak depo tanimli olmadigi icin gonderilmedi${ek}` };
  const hedef = gonderimHedefi(kok);
  if (!onayliHedef || !hedef || hedef.dal !== onayliHedef.dal || hedef.uzak !== onayliHedef.uzak || hedef.hedefDal !== onayliHedef.hedefDal || hedef.adres !== onayliHedef.adres) {
    return { commit: true, push: false, not: `yerelde saklandi; baslangictaki tek uzak hedef dogrulanamadigi icin gonderilmedi${ek}` };
  }
  const p = git(kok, ['push', '-q', '--no-follow-tags', '--recurse-submodules=no', '--', hedef.uzak, `HEAD:${hedef.hedefDal}`], 30_000);
  return p.kod === 0
    ? { commit: true, push: true, not: `yerelde saklandi ve uzak depoya gonderildi${ek}` }
    : { commit: true, push: false, not: `yerelde saklandi; gonderilemedi: ${p.cikti.split('\n')[0] ?? ''}${ek}` };
}

/** Bir git deposunun o anki durumu: ajanin proje disinda degisiklik yapip yapmadigini anlamak icin once / sonra karsilastirilir. */
export function depoDurumu(dizin: string): string | null {
  const s = git(dizin, ['status', '--porcelain']);
  if (s.kod !== 0) return null;
  return `${s.cikti}\n---\n${git(dizin, ['diff']).cikti}`;
}
