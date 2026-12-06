// Degisikliklerin saklanmasi (Ilke 3: uzak depo varsayilmaz). Uc kip:
//   yok           : yalniz defter tutulur, git'e dokunulmaz;
//   yerel         : yalniz bu bilgisayarda commit (varsayilan);
//   yerel_gonder  : commit ve push. Push yalniz bu kipte ve yalniz uzak depo varsa yapilir.
import { spawnSync } from 'node:child_process';
import { gitKokuMu } from './bekci.js';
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
}

export function gitDurumu(kok: string): GitDurumu | null {
  if (!gitKokuMu(kok)) return null;
  const durum = git(kok, ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all']);
  if (durum.kod !== 0) return null;
  const yollar = new Map(durum.stdout.split('\0').filter(Boolean).map((s) => [s.slice(3), s.slice(0, 2)]));
  return { head: git(kok, ['rev-parse', '--verify', 'HEAD']).stdout.trim(), dal: git(kok, ['symbolic-ref', '-q', 'HEAD']).stdout.trim(), yollar };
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
  const eskiYollar = new Set([...once.yollar.keys()].map(anahtar));
  const yollar = [...sonra.yollar.keys()].filter((g) => {
    if (eskiYollar.has(anahtar(g)) || /^(\.mihenk|\.git)(\/|$)/i.test(g)) return false;
    try { projeYolu(kok, g, 'dosya'); return true; } catch { return false; }
  });
  if (!yollar.length) return sonucYok('ise ait ayristirilabilir degisiklik yok');

  const sahne = git(kok, ['--literal-pathspecs', 'add', '-A', '--', ...yollar]);
  if (sahne.kod !== 0) return sonucYok(`dosyalar hazirlanamadi: ${sahne.cikti.split('\n')[0] ?? ''}`);
  // --only, arada başka bir dosya hazırlansa bile commit'e yalnız bu yolları alır.
  const c = git(kok, ['--literal-pathspecs', 'commit', '-q', '--only', '-m', mesaj, '--', ...yollar]);
  if (c.kod !== 0) {
    const geri = git(kok, ['--literal-pathspecs', 'reset', '-q', '--', ...yollar]);
    const ek = geri.kod === 0 ? '' : ' Hazirlama alani geri alinamadi.';
    return sonucYok(`commit yapilamadi: ${c.cikti.split('\n')[0] ?? ''}.${ek}`);
  }
  if (kip !== 'yerel_gonder') return { commit: true, push: false, not: 'yerelde saklandi (commit); gonderilmedi' };

  if (git(kok, ['remote']).cikti === '') return { commit: true, push: false, not: 'yerelde saklandi; uzak depo tanimli olmadigi icin gonderilmedi' };
  const hedef = gonderimHedefi(kok);
  if (!onayliHedef || !hedef || hedef.dal !== onayliHedef.dal || hedef.uzak !== onayliHedef.uzak || hedef.hedefDal !== onayliHedef.hedefDal || hedef.adres !== onayliHedef.adres) {
    return { commit: true, push: false, not: 'yerelde saklandi; baslangictaki tek uzak hedef dogrulanamadigi icin gonderilmedi' };
  }
  const p = git(kok, ['push', '-q', '--no-follow-tags', '--recurse-submodules=no', '--', hedef.uzak, `HEAD:${hedef.hedefDal}`], 30_000);
  return p.kod === 0
    ? { commit: true, push: true, not: 'yerelde saklandi ve uzak depoya gonderildi' }
    : { commit: true, push: false, not: `yerelde saklandi; gonderilemedi: ${p.cikti.split('\n')[0] ?? ''}` };
}

/** Bir git deposunun o anki durumu: ajanin proje disinda degisiklik yapip yapmadigini anlamak icin once / sonra karsilastirilir. */
export function depoDurumu(dizin: string): string | null {
  const s = git(dizin, ['status', '--porcelain']);
  if (s.kod !== 0) return null;
  return `${s.cikti}\n---\n${git(dizin, ['diff']).cikti}`;
}
