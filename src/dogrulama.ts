// Dogrulama komutunu SUNUCU kosar (Ilke 1: kaniti ajan beyan etmez).
// Guvenlik varsayilani (IS_PLANI "Acik kararlar" 3): kabuk yok, program izin listesinden, calisma dizini proje koku, zaman asimi var.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, writeSync } from 'node:fs';
import { delimiter, dirname, extname, isAbsolute, join } from 'node:path';
import { Ret } from './hata.js';

/** Dogrulama komutunun ciktisinin diske yazilan ust siniri (bayt); fazlasi kesilir. */
const CIKTI_SINIRI = 5 * 1024 * 1024;

/** Varsayilan izin listesi: test kosuculari ve derleme araclari. Indirip calistiranlar (npx, curl...) ve kabuklar bilerek yok. */
export const VARSAYILAN_IZINLI: readonly string[] = [
  'node', 'npm', 'pnpm', 'yarn', 'tsc',
  'python', 'python3', 'py', 'pytest',
  'cargo', 'go', 'dotnet', 'make', 'git',
];

export interface CozulmusKomut {
  program: string;
  argumanlar: string[];
}

const KABUK_KARAKTERLERI = /[&|;<>`$()^%!'\r\n]/;
export const PROGRAM_ADI = /^[A-Za-z0-9_.+-]+$/;
/** Komut ciktiktan sonra borularin kendiliginden kapanmasi icin beklenen sure. */
const CIKIS_PAYI_MS = 500;

/** Komut metnini kabuk kullanmadan program + argumanlara ayirir; kural disi olani reddeder. */
export function komutuCoz(komut: string, izinli: readonly string[]): CozulmusKomut {
  if (typeof komut !== 'string' || komut.trim() === '') {
    throw new Ret('EKSIK_ALAN', 'dogrulama_komutu bos olamaz: her isin kosulabilir bir dogrulamasi olur.');
  }
  const yasak = KABUK_KARAKTERLERI.exec(komut.trim());
  if (yasak) {
    throw new Ret(
      'KABUK_KARAKTERI',
      `dogrulama_komutu kabuk karakteri iceremez (${JSON.stringify(yasak[0])}). Tek bir program ve argumanlari yazilir; ` +
        'zincirleme, boru, yonlendirme gerekiyorsa bunlari bir betige ya da npm script tanimina koyup onu cagirin. Tirnak icin yalniz cift tirnak.',
    );
  }
  const parcalar: string[] = [];
  let simdiki = '';
  let tirnakta = false;
  let parcaVar = false;
  for (const c of komut.trim()) {
    if (c === '"') {
      tirnakta = !tirnakta;
      parcaVar = true;
    } else if (!tirnakta && /\s/.test(c)) {
      if (parcaVar) parcalar.push(simdiki);
      simdiki = '';
      parcaVar = false;
    } else {
      simdiki += c;
      parcaVar = true;
    }
  }
  if (tirnakta) throw new Ret('KABUK_KARAKTERI', 'dogrulama_komutu: kapanmamis cift tirnak.');
  if (parcaVar) parcalar.push(simdiki);

  const program = parcalar[0] ?? '';
  const ad = program.toLowerCase().replace(/\.(exe|cmd|bat)$/, '');
  if (!PROGRAM_ADI.test(program) || !izinli.map((p) => p.toLowerCase()).includes(ad)) {
    throw new Ret(
      'KOMUT_IZINSIZ',
      `dogrulama_komutu programi izin listesinde degil: ${JSON.stringify(program)}. Izinli programlar: ${izinli.join(', ')}. ` +
        'Program yol ile degil ciplak adiyla yazilir. Liste proje kokundeki mihenk.json ("izinli_programlar") ile degisir; onu kullanici duzenler.',
    );
  }
  return { program, argumanlar: parcalar.slice(1) };
}

export interface KosuSecenekleri {
  cwd: string;
  zamanAsimiMs: number;
  sonZamanMs?: number;
  ciktiDosyasi: string;
  /** Dosyaya yazilacak en fazla bayt (disk korumasi). Varsayilan 5 MB. */
  enFazlaBayt?: number;
  /** Komuta eklenen ortam degiskenleri. */
  ortam?: Record<string, string>;
}

export interface KosuSonucu {
  cikis_kodu: number | null;
  zaman_asimi: boolean;
  sure_ms: number;
  cikti_bayt: number;
  cikti_kesildi: boolean;
  cikti_dosyasi: string;
  baslatma_hatasi?: string;
}

/** Tek olcut: cikis kodu 0, zaman asimi yok, surec gercekten baslamis. */
/** Ilk hata satirinin en cok uzunlugu (Asama 70; ozetin basina konur, tek satir). */
const ILK_HATA_UZUNLUGU = 200;

/**
 * Dogrulama ciktisindaki atlanan test sayisi (Asama 84; metamorfik OK-668): "gecti" ama testlerin bir kismi atlandiysa kanit eksiktir.
 * Taninan bicimler: pytest / jest / vitest "N skipped", node:test "skipped N", unittest "skipped=N", TAP "# skip N",
 * mocha "N pending", cargo "N ignored", Go "--- SKIP:" satirlari. Birden cok eslesmede en buyugu alinir; hic yoksa null.
 */
export function atlananTestSayisi(metin: string): number | null {
  let enFazla: number | null = null;
  const al = (n: number): void => { enFazla = Math.max(enFazla ?? 0, n); };
  for (const d of [/(\d+)\s+skipped\b/gi, /\bskipped[ \t:=]+(\d+)/gi, /^#\s*skip\s+(\d+)/gim, /(\d+)\s+(?:pending|ignored)\b/gi]) {
    for (const e of metin.matchAll(d)) al(Number(e[1]));
  }
  const go = metin.match(/^\s*--- SKIP:/gm);
  if (go) al(go.length);
  return enFazla;
}

/**
 * Ciktidaki ilk hata satiri (Asama 70): istisna satiri (XError: ...), pytest "E " / FAILED, node:test "not ok" / isaret, Go / Rust
 * FAIL / panicked. "Traceback (most recent call last)" basligi atlanir, asil istisna satiri alinir. Bulunamazsa null.
 */
export function ilkHataSatiri(metin: string): string | null {
  for (const satir of metin.split(/\r?\n/)) {
    const s = satir.trim();
    if (!s || /^Traceback \(most recent call last\)/.test(s)) continue;
    if (/^(E\s+\S|FAILED\b|not ok\b|✖|--- FAIL|FAIL\b|thread '.*' panicked)|\b\w*(Error|Exception)\b(\s*\[[^\]]*\])?:/.test(s)) {
      return s.length > ILK_HATA_UZUNLUGU ? `${s.slice(0, ILK_HATA_UZUNLUGU - 3)}...` : s;
    }
  }
  return null;
}

/** Bayt dizisi gecerli UTF-8 mi (Asama 63). */
export function utf8Mi(bayt: Uint8Array): boolean {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bayt);
    return true;
  } catch {
    return false;
  }
}

export function gectiMi(s: KosuSonucu): boolean {
  return s.cikis_kodu === 0 && !s.zaman_asimi && !s.baslatma_hatasi;
}

function winProgramBul(program: string, yol: string): string | null {
  const yollar = yol.split(';').filter(isAbsolute);
  const uzantilar = extname(program) ? [''] : (process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD').split(';');
  for (const d of yollar) {
    for (const u of uzantilar) {
      const aday = join(d, program + u);
      if (existsSync(aday)) return aday;
    }
  }
  return null;
}

function winTirnakla(parca: string): string {
  // komutuCoz cift tirnak ve kabuk karakterlerini zaten eledi; geriye yalniz sondaki ters bolu inceligi kalir.
  const son = /\\+$/.exec(parca);
  return `"${parca}${son ? son[0] : ''}"`;
}

/** Ortamdaki PATH anahtari (Windows'ta cogu zaman "Path"). */
const yolAnahtari = (env: Record<string, string | undefined>): string => Object.keys(env).find((a) => a.toUpperCase() === 'PATH') ?? 'PATH';

/**
 * Projenin sanal ortami (Asama 59; izlek'te goruldu): kokte .venv ya da venv varsa dogrulama o ortam etkinmis gibi kosar: ortamin
 * program klasoru PATH'in basina, VIRTUAL_ENV ortama yazilir. Boylece "python -m pytest" sistemdeki degil projenin Python'unu kosar.
 */
export function sanalOrtam(env: Record<string, string | undefined>, cwd: string): string | null {
  for (const ad of ['.venv', 'venv']) {
    const kok = join(cwd, ad);
    const klasor = join(kok, process.platform === 'win32' ? 'Scripts' : 'bin');
    if (!existsSync(join(kok, 'pyvenv.cfg')) || !existsSync(klasor)) continue;
    const a = yolAnahtari(env);
    env[a] = env[a] ? `${klasor}${delimiter}${env[a]}` : klasor;
    env.VIRTUAL_ENV = kok;
    return kok;
  }
  return null;
}

function baslat(k: CozulmusKomut, cwd: string, ek?: Record<string, string>): ChildProcess {
  // Dogrulama, kullanicinin kendi ortamiyla kosar (sanal ortam, vekil sunucu, dil araclari ne gerektiriyorsa). Ortami suzmek bazi
  // projelerde testi sebebi gorunmeden kirar (2026-12-06 karari: gereksiz onlem yok). Tek istisna: Node'un test kosucusu alt sureclere
  // NODE_TEST_CONTEXT gecirir; ic ice "node --test" bunu gorunce kalan testte de 0 ile cikar (2026-11-20'de yakalandi).
  const env: Record<string, string | undefined> = { ...process.env, ...ek };
  delete env.NODE_TEST_CONTEXT;
  sanalOrtam(env, cwd);
  // Python Windows'ta boruya eski kod sayfasiyla (cp1254) yazar; ozet bozulur (izlek #17, Asama 63). Kullanici tanimladiysa ezilmez.
  env.PYTHONIOENCODING ??= 'utf-8';
  env.PYTHONUTF8 ??= '1';
  const ortak = { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] as ['ignore', 'pipe', 'pipe'], windowsHide: true };
  if (process.platform !== 'win32') {
    return spawn(k.program, k.argumanlar, { ...ortak, detached: true });
  }
  const tam = winProgramBul(k.program, env[yolAnahtari(env)] ?? '');
  if (!tam) throw new Error(`program bulunamadi: ${k.program}`);
  if (/\.(cmd|bat)$/i.test(tam)) {
    // .cmd/.bat dosyalari Windows'ta ancak cmd.exe ile kosar. Girdi kabuk karakterlerinden arindigi icin satir sabittir.
    const satir = [tam, ...k.argumanlar].map(winTirnakla).join(' ');
    return spawn(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'cmd.exe'), ['/d', '/s', '/c', `"${satir}"`], { ...ortak, windowsVerbatimArguments: true });
  }
  return spawn(tam, k.argumanlar, ortak);
}

export function agaciOldur(cocuk: ChildProcess): void {
  if (cocuk.pid === undefined) return;
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(cocuk.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else {
      process.kill(-cocuk.pid, 'SIGKILL');
    }
  } catch {
    cocuk.kill('SIGKILL');
  }
}

export function komutuCalistir(k: CozulmusKomut, s: KosuSecenekleri): Promise<KosuSonucu> {
  const enFazla = s.enFazlaBayt ?? CIKTI_SINIRI;
  const t0 = Date.now();
  const zamanAsimiMs = Math.min(s.zamanAsimiMs, (s.sonZamanMs ?? Infinity) - t0);
  mkdirSync(dirname(s.ciktiDosyasi), { recursive: true });
  const fd = openSync(s.ciktiDosyasi, 'w');
  if (zamanAsimiMs <= 0) {
    closeSync(fd);
    return Promise.resolve({ cikis_kodu: null, zaman_asimi: true, sure_ms: 0, cikti_bayt: 0, cikti_kesildi: false,
      cikti_dosyasi: s.ciktiDosyasi, baslatma_hatasi: 'sure siniri doldu, dogrulama baslatilmadi' });
  }
  let bayt = 0;
  let yazilan = 0;
  let kesildi = false;
  let dosyaKapali = false;

  const yaz = (parca: Buffer): void => {
    if (dosyaKapali) return; // sonuc verildikten sonra gelen cikti kapali dosyaya yazilmaz
    bayt += parca.length;
    if (yazilan >= enFazla) {
      kesildi = true;
      return;
    }
    const pay = parca.length <= enFazla - yazilan ? parca : parca.subarray(0, enFazla - yazilan);
    if (pay.length < parca.length) kesildi = true;
    writeSync(fd, pay);
    yazilan += pay.length;
  };

  return new Promise<KosuSonucu>((coz) => {
    let bitti = false;
    let zamanAsimi = false;
    let zamanlayici: NodeJS.Timeout | undefined;
    let emniyet: NodeJS.Timeout | undefined;
    let cikisPayi: NodeJS.Timeout | undefined;
    let arkadaSurecKaldi = false;

    const bitir = (cikis: number | null, baslatmaHatasi?: string): void => {
      if (bitti) return;
      bitti = true;
      clearTimeout(zamanlayici);
      clearTimeout(emniyet);
      clearTimeout(cikisPayi);
      if (kesildi) writeSync(fd, `\n[mihenk: cikti ${enFazla} baytta kesildi; toplam ${bayt} bayt]\n`);
      if (arkadaSurecKaldi) {
        writeSync(fd, '\n[mihenk: komut cikti ama arkada cikti borusunu acik tutan bir surec birakti; o surec beklenmedi]\n');
      }
      dosyaKapali = true;
      closeSync(fd);
      coz({
        cikis_kodu: cikis,
        zaman_asimi: zamanAsimi,
        sure_ms: Date.now() - t0,
        cikti_bayt: bayt,
        cikti_kesildi: kesildi,
        cikti_dosyasi: s.ciktiDosyasi,
        ...(baslatmaHatasi ? { baslatma_hatasi: baslatmaHatasi } : {}),
      });
    };

    let cocuk: ChildProcess;
    try {
      cocuk = baslat(k, s.cwd, s.ortam);
    } catch (e) {
      bitir(null, e instanceof Error ? e.message : String(e));
      return;
    }
    cocuk.stdout?.on('data', yaz);
    cocuk.stderr?.on('data', yaz);
    cocuk.on('error', (e) => bitir(null, e.message));
    // 'exit' komutun bittigini, 'close' ise cikti borularinin da kapandigini soyler. Komut arkada boruyu acik tutan bir surec
    // birakirsa (or. test sunucusu) 'close' o surec olene dek gelmez. Hukum komutun cikis kodudur: 'exit' gorulunce zaman asimi
    // sayaci durur, kalan cikti icin kisa bir pay beklenir, sonra borular kapatilip sonuc verilir.
    // Kok neden kaydi (2026-11-20): basarili biten komut 6 sn zaman asimi + 3 sn emniyetle 9 sn sonra "zaman asimi" sayiliyordu.
    cocuk.on('exit', (kod) => {
      if (bitti || zamanAsimi) return;
      clearTimeout(zamanlayici);
      cikisPayi = setTimeout(() => {
        arkadaSurecKaldi = true;
        cocuk.stdout?.destroy();
        cocuk.stderr?.destroy();
        bitir(kod);
      }, CIKIS_PAYI_MS);
    });
    cocuk.on('close', (kod) => bitir(kod));

    zamanlayici = setTimeout(() => {
      zamanAsimi = true;
      agaciOldur(cocuk);
      // Torun surecler boruyu acik tutarsa 'close' gelmeyebilir: is burada asili kalmaz.
      emniyet = setTimeout(() => {
        cocuk.stdout?.destroy();
        cocuk.stderr?.destroy();
        bitir(null);
      }, 3000);
    }, zamanAsimiMs);
  });
}
