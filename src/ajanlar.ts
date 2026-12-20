// Ajan araclarinin bassiz (etkilesimsiz) kipleri: surucu isi bunlarla verir.
// Komutlar ve cikti alanlari her aracin kendi yardim ciktisindan ve gercek kosu ciktisindan dogrulandi
// (2026-11-20: Claude Code 2.1.326, Codex CLI 0.170.0, OpenCode 2.3.2). Yeni arac eklenirken ayni yol izlenir; ezberden yazilmaz.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Bir cikti satirinin oturum kullanimina katkisi. "artis": toplama eklenir (adim ya da tur basina bildiren araclar);
 * "toplam": oturumun nihai toplamidir, oncekilerin yerine gecer. girdi, onbellekten okunan tokenlari icermez.
 */
export interface KullanimKatkisi {
  tur: 'artis' | 'toplam';
  girdi?: number;
  onbellek_okuma?: number;
  onbellek_yazma?: number;
  cikti?: number;
  maliyet_usd?: number;
  model?: string;
}

export interface Kullanim {
  /** O andaki baglam buyuklugu (token): son adimin girdisi + onbellekten okunan. */
  baglam?: number;
  /** Bu adimda uretilen cikti (token). */
  cikti?: number;
}

export interface AjanTanimi {
  ad: string;
  /** Aracin MCP baglantisinda kendini tanittigi ad (deftere 'istemci' olarak girer); denemelerde gorulen degerlerden. */
  istemci: RegExp;
  /** Calistirilacak program ve basa eklenecek argumanlar; bulunamazsa null. */
  komutBul(): { program: string; onEk: string[] } | null;
  argumanlar(istem: string, cwd?: string): string[];
  /** Uzun istem stdin'den verilirken argumandaki yerine ne yazilir ('' : hicbir sey). Tanimsizsa arac uzun istem alamaz (Asama 100). */
  stdinYeri?: string;
  /** Fikir planlamasi (gecici bos klasor, defter yok) icin argumanlar; yoksa argumanlar kullanilir. */
  planlamaArgumanlari?(istem: string): string[];
  /** Ciktinin bir satirindan (JSON ise cozulmus hali, degilse ham metin) kullanim bilgisi. */
  kullanimOku(satir: unknown): Kullanim | undefined;
  /** Ciktinin bir satirindan ajanin yazdigi metin (devir notu icin). */
  metinOku(satir: unknown): string | undefined;
  /** Ciktinin bir satirindan token ve maliyet katkisi (Asama 5). Tanimlanmamissa kullanim sifir ve maliyet bilinmiyor kalir. */
  kullanimKatkisi?(satir: unknown): KullanimKatkisi | undefined;
  /** Ajana verilecek ek ortam degiskenleri (or. projedeki MCP ayar dosyasinin yolu). */
  ortam?(cwd: string): Record<string, string>;
}

/** Komut satirinin en cok uzunlugu (karakter); asilirsa istem stdin'den gider. */
const KOMUT_SATIRI_SINIRI = 30_000;

/** Istem komut satirina sigiyorsa argumanda, sigmiyorsa stdin'de gider (Windows siniri 32767; izlek oturumunun bildirimi, 2026-12-20). */
export function istemiYerlestir(tanim: AjanTanimi, komut: { program: string; onEk: string[] }, istem: string, cwd: string): { argumanlar: string[]; stdin: string | null } | { hata: string } {
  const argumanlar = [...komut.onEk, ...tanim.argumanlar(istem, cwd)];
  // Tirnak ve ters bolu komut satirinda ikilenir.
  const boy = [komut.program, ...argumanlar].reduce((n, a) => n + a.length + 3 + (a.match(/["\\]/g)?.length ?? 0), 0);
  if (boy <= KOMUT_SATIRI_SINIRI) return { argumanlar, stdin: null };
  const yer = argumanlar.lastIndexOf(istem);
  if (tanim.stdinYeri === undefined || yer < 0) return { hata: `istem ${istem.length} karakter; "${tanim.ad}" bu kadar uzun istem alamiyor` };
  argumanlar.splice(yer, 1, ...(tanim.stdinYeri ? [tanim.stdinYeri] : []));
  return { argumanlar, stdin: istem };
}

type Kayit = Record<string, any>;
const nesne = (x: unknown): Kayit | undefined => (x && typeof x === 'object' ? (x as Kayit) : undefined);

function yoldaBul(adlar: string[]): string | null {
  for (const dizin of (process.env.PATH ?? '').split(delimiter).filter(Boolean)) {
    for (const ad of adlar) {
      const aday = join(dizin, ad);
      if (existsSync(aday)) return aday;
    }
  }
  return null;
}

/** mihenk paketinin koku (Mihenk-Ac.cmd'nin durdugu klasor); depodan calisirken null. */
export function paketKoku(): string | null {
  const aday = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  return existsSync(join(aday, 'Mihenk-Ac.cmd')) ? aday : null;
}

/** mihenk'in pencereden kurdugu OpenCode'un klasoru (Asama 48); yonetici izni istemeyen kullanici klasoru. */
export function mihenkOpencodeDizini(): string {
  return join(process.env.LOCALAPPDATA ?? join(process.env.USERPROFILE ?? '.', 'AppData', 'Local'), 'mihenk', 'opencode');
}

/**
 * OpenCode'un arandigi yerler, sirayla (Asama 47): PATH, mihenk paketinin yanindaki opencode klasoru (OpenCode'lu paket), mihenk'in
 * pencereden kurdugu kopya, masaustu uygulamasinin icindeki komut satiri araci.
 */
export function opencodeYerleri(): string[] {
  const exe = process.platform === 'win32' ? 'opencode.exe' : 'opencode';
  const paket = paketKoku();
  return [
    ...(paket ? [join(paket, 'opencode', exe)] : []),
    join(mihenkOpencodeDizini(), exe),
    join(process.env.LOCALAPPDATA ?? '', 'Programs', 'ai.opencode.desktop', 'resources', 'opencode-cli.exe'),
  ];
}

function enYeniAltDizin(kok: string): string | null {
  if (!existsSync(kok)) return null;
  const adlar = readdirSync(kok, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  adlar.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  return adlar[0] ? join(kok, adlar[0]) : null;
}

const sayi = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.round(x) : 0);
const DEFTER_ARACLARI = ['is_ac', 'hukum_ver', 'kanit_ekle', 'karar_yaz', 'rapor'].map((a) => `mcp__mihenk__${a}`);

export const CLAUDE: AjanTanimi = {
  ad: 'claude',
  istemci: /^claude-code/,
  komutBul() {
    const yolda = yoldaBul(process.platform === 'win32' ? ['claude.exe'] : ['claude']);
    if (yolda) return { program: yolda, onEk: [] };
    // Masaustu uygulamasi ikiliyi kendi veri klasorunde tutar: Claude-Data/<paket>/claude-code/<surum>/<kimlik>/claude.exe
    const veri = join(process.env.LOCALAPPDATA ?? '', 'Claude-Data');
    if (!existsSync(veri)) return null;
    for (const paket of readdirSync(veri, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      const surum = enYeniAltDizin(join(veri, paket.name, 'claude-code'));
      const kimlik = surum ? enYeniAltDizin(surum) : null;
      if (kimlik && existsSync(join(kimlik, 'claude.exe'))) return { program: join(kimlik, 'claude.exe'), onEk: [] };
    }
    return null;
  },
  argumanlar: (istem) => ['-p', istem, '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits',
    '--no-session-persistence', '--allowedTools', ...DEFTER_ARACLARI, 'Read', 'Edit', 'Write', 'Glob', 'Grep',
    'Bash(node .mihenk/ekran.mjs:*)', 'PowerShell(node .mihenk/ekran.mjs:*)'], // ekran denemesi (Asama 92)
  // Planlama bos klasorde, dosya yazmadan calisir; alani tanimak icin web'de arayabilir (Asama 93).
  stdinYeri: '',
  planlamaArgumanlari: (istem) => ['-p', istem, '--output-format', 'stream-json', '--verbose',
    '--no-session-persistence', '--allowedTools', 'WebSearch', 'WebFetch'],
  kullanimKatkisi(satir) {
    const s = nesne(satir);
    if (s?.type === 'system' && s.subtype === 'init' && typeof s.model === 'string') return { tur: 'artis', model: s.model };
    if (s?.type !== 'result') return undefined;
    const k = nesne(s.usage) ?? {};
    const modeller = Object.keys(nesne(s.modelUsage) ?? {});
    return {
      tur: 'toplam', girdi: sayi(k.input_tokens), onbellek_okuma: sayi(k.cache_read_input_tokens),
      onbellek_yazma: sayi(k.cache_creation_input_tokens), cikti: sayi(k.output_tokens),
      ...(typeof s.total_cost_usd === 'number' ? { maliyet_usd: s.total_cost_usd } : {}),
      ...(modeller[0] ? { model: modeller[0] } : {}),
    };
  },
  kullanimOku(satir) {
    const k = nesne(nesne(nesne(satir)?.message)?.usage);
    if (!k) return undefined;
    return {
      baglam: (k.input_tokens ?? 0) + (k.cache_read_input_tokens ?? 0) + (k.cache_creation_input_tokens ?? 0),
      cikti: k.output_tokens ?? 0,
    };
  },
  metinOku(satir) {
    const s = nesne(satir);
    if (s?.type === 'result' && typeof s.result === 'string') return s.result;
    const icerik = nesne(s?.message)?.content;
    if (s?.type !== 'assistant' || !Array.isArray(icerik)) return undefined;
    const metin = icerik.filter((p: Kayit) => p?.type === 'text').map((p: Kayit) => String(p.text)).join('\n');
    return metin === '' ? undefined : metin;
  },
};

function codexEvi(): string {
  return process.env.CODEX_HOME ?? join(homedir(), '.codex');
}

/**
 * Codex'in kullandigi model: exec --json ciktisinda yok; Codex'in kendi oturum dosyasinda var (gercek bicim, 0.170 / 0.171,
 * 2026-12-06): CODEX_HOME/sessions/YYYY/MM/DD/rollout-<zaman>-<thread_id>.jsonl, "turn_context" satirinda payload.model.
 * Yalniz en yeni uc gun klasorune bakilir; bulunamazsa null (uydurulmaz).
 */
export function codexModeli(iplik: string, ev = codexEvi()): string | null {
  const kok = join(ev, 'sessions');
  const yeni = (d: string): string[] => (existsSync(d) ? readdirSync(d).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })) : []);
  const gunler: string[] = [];
  for (const y of yeni(kok)) for (const a of yeni(join(kok, y))) for (const g of yeni(join(kok, y, a))) if (gunler.length < 3) gunler.push(join(kok, y, a, g));
  for (const g of gunler) {
    const ad = readdirSync(g).find((x) => x.endsWith(`-${iplik}.jsonl`));
    if (!ad) continue;
    let model: string | null = null;
    for (const satir of readFileSync(join(g, ad), 'utf8').split('\n')) {
      if (!satir.includes('"turn_context"')) continue;
      try {
        const s = JSON.parse(satir) as { type?: string; payload?: { model?: unknown } };
        if (s.type === 'turn_context' && typeof s.payload?.model === 'string') model = s.payload.model;
      } catch {
        // bozuk satir
      }
    }
    return model;
  }
  return null;
}

/** Son "thread.started" olayinin kimligi: surucu ajanlari sirayla kosar, tur sonunda model bu kimlikle okunur. */
let codexIpligi: string | null = null;

export const CODEX: AjanTanimi = {
  ad: 'codex',
  istemci: /^codex-mcp-client/,
  komutBul() {
    // npm, Windows'ta codex.cmd sarmalayicisi kurar; .cmd kabuk ister. Kabuga girmemek icin asil betik node ile kosulur.
    const sarmalayici = yoldaBul(process.platform === 'win32' ? ['codex.cmd'] : ['codex']);
    if (sarmalayici) {
      const betik = join(dirname(sarmalayici), 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
      if (existsSync(betik)) return { program: process.execPath, onEk: [betik] };
      if (process.platform !== 'win32') return { program: sarmalayici, onEk: [] };
    }
    if (process.platform !== 'win32') return null;
    // npm'siz Windows (Codex raporu, 2026-12-06): PATH'teki codex.exe (tek dosya kurulum ya da uygulama takma adi), yoksa masaustu
    // uygulamasinin CODEX_HOME altina indirdigi surumlerin en yenisi (packages/app-server-daemon/releases/<surum>/bin/codex.exe).
    const exe = yoldaBul(['codex.exe']);
    if (exe) return { program: exe, onEk: [] };
    const surumler = join(codexEvi(), 'packages', 'app-server-daemon', 'releases');
    if (!existsSync(surumler)) return null;
    const adlar = readdirSync(surumler).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const ad of adlar) {
      const aday = join(surumler, ad, 'bin', 'codex.exe');
      if (existsSync(aday)) return { program: aday, onEk: [] };
    }
    return null;
  },
  // --trust olmadan projedeki MCP kaydi okunmaz; --approve-for-me olmadan bassiz kipte arac cagrisi reddedilir;
  // --skip-git-repo-check olmadan Git deposu olmayan klasorde (pencerenin actigi yeni proje) calismaz.
  // MIHENK_CODEX_MODEL verilirse -m ile gecer (ChatGPT hesabinda her model kabul edilmez; Codex reddederse is "baslamadi" olur).
  argumanlar: (istem) => {
    const m = process.env.MIHENK_CODEX_MODEL;
    return ['exec', '--trust', '--skip-git-repo-check', '--approve-for-me', '--json', ...(m ? ['-m', m] : []), istem];
  },
  // Planlama gecici bos klasorde ve defter olmadan calisir: --trust o klasoru kullanicinin Codex ayarina kalici yazardi.
  stdinYeri: '-',
  planlamaArgumanlari: (istem) => ['exec', '--skip-git-repo-check', '--approve-for-me', '--json', istem],
  kullanimKatkisi(satir) {
    const s = nesne(satir);
    if (s?.type === 'thread.started' && typeof s.thread_id === 'string') { codexIpligi = s.thread_id; return undefined; }
    const k = s?.type === 'turn.completed' ? nesne(s.usage) : undefined;
    if (!k) return undefined;
    const okuma = sayi(k.cached_input_tokens);
    let model: string | null = null;
    try {
      model = codexIpligi ? codexModeli(codexIpligi) : null;
    } catch {
      // oturum dosyasi okunamadi: model bilinmiyor kalir
    }
    return { tur: 'artis', girdi: Math.max(0, sayi(k.input_tokens) - okuma), onbellek_okuma: okuma, onbellek_yazma: sayi(k.cache_write_input_tokens), cikti: sayi(k.output_tokens),
      ...(model ? { model } : {}) };
  },
  kullanimOku(satir) {
    // Codex kullanimi yalniz tur sonunda ve toplam olarak verir; canli baglam olcumu yoktur (surucu cikti hacminden tahmin eder).
    const s = nesne(satir);
    const k = s?.type === 'turn.completed' ? nesne(s.usage) : undefined;
    return k ? { cikti: k.output_tokens ?? 0 } : undefined;
  },
  metinOku(satir) {
    const oge = nesne(nesne(satir)?.item);
    return oge?.type === 'agent_message' && typeof oge.text === 'string' ? oge.text : undefined;
  },
};

export const OPENCODE: AjanTanimi = {
  ad: 'opencode',
  istemci: /^opencode/,
  komutBul() {
    const yolda = yoldaBul(process.platform === 'win32' ? ['opencode.exe'] : ['opencode']);
    if (yolda) return { program: yolda, onEk: [] };
    const bulunan = opencodeYerleri().find((y) => existsSync(y));
    return bulunan ? { program: bulunan, onEk: [] } : null;
  },
  // Model verilmezse opencode.json'daki "model" kullanilir (yerel saglayici, or. yerel/qwen3-coder); MIHENK_OPENCODE_MODEL onu ezer.
  stdinYeri: '',
  argumanlar: (istem) => {
    const m = process.env.MIHENK_OPENCODE_MODEL;
    return ['run', '--standalone', '--auto', '--format', 'json', ...(m ? ['-m', m] : []), istem];
  },
  kullanimKatkisi(satir) {
    const s = nesne(satir);
    const p = s?.type === 'step_finish' ? nesne(s.part) : undefined;
    const t = nesne(p?.tokens);
    if (!p || !t) return undefined;
    return {
      tur: 'artis', girdi: sayi(t.input), onbellek_okuma: sayi(nesne(t.cache)?.read), onbellek_yazma: sayi(nesne(t.cache)?.write),
      cikti: sayi(t.output) + sayi(t.reasoning), ...(typeof p.cost === 'number' ? { maliyet_usd: p.cost } : {}),
    };
  },
  kullanimOku(satir) {
    const s = nesne(satir);
    const t = s?.type === 'step_finish' ? nesne(nesne(s.part)?.tokens) : undefined;
    if (!t) return undefined;
    return { baglam: (t.input ?? 0) + (nesne(t.cache)?.read ?? 0), cikti: (t.output ?? 0) + (t.reasoning ?? 0) };
  },
  metinOku(satir) {
    const s = nesne(satir);
    const p = s?.type === 'text' ? nesne(s.part) : undefined;
    return typeof p?.text === 'string' ? p.text : undefined;
  },
};

/**
 * Kilo Code CLI 7.8.27 (OpenCode'dan catallanmis): cikti bicimi OpenCode'la ayni, ayrica step_finish'te model adi var.
 * Oturum acmadan "kilo/kilo-auto/free" ucretsiz yonlendiricisiyle calisir (2026-11-20 denendi); varsayilan model odur.
 */
export const KILO: AjanTanimi = {
  ...OPENCODE,
  ad: 'kilo',
  istemci: /^(kilo|opencode)/i,
  komutBul() {
    // npm, Windows'ta kilo.cmd / kilo.ps1 sarmalayicisi kurar; kabuga girmemek icin asil betik node ile kosulur.
    const sarmalayici = yoldaBul(process.platform === 'win32' ? ['kilo.cmd'] : ['kilo']);
    if (!sarmalayici) return null;
    const betik = join(dirname(sarmalayici), 'node_modules', '@kilocode', 'cli', 'bin', 'kilo');
    if (existsSync(betik)) return { program: process.execPath, onEk: [betik] };
    return process.platform === 'win32' ? null : { program: sarmalayici, onEk: [] };
  },
  // --dir: Kilo oturum klasorunu cwd'den degil PWD'den ve depo kokunden secebiliyor (izlek, 2026-12-11; Asama 60); klasor acikca verilir.
  stdinYeri: '',
  argumanlar: (istem, cwd) => ['run', '--auto', '--format', 'json', ...(cwd ? ['--dir', cwd] : []), '-m', process.env.MIHENK_KILO_MODEL ?? 'kilo/kilo-auto/free', istem],
  kullanimKatkisi(satir) {
    const k = OPENCODE.kullanimKatkisi!(satir);
    const model = nesne(nesne(nesne(satir)?.part)?.model)?.modelID;
    return k && typeof model === 'string' ? { ...k, model } : k;
  },
};

/** npm'in kurdugu sarmalayicinin yanindaki paketin asil betigi (Windows'ta .cmd kabugu atlanir). */
function npmBetigi(sarmalayici: string, paketYolu: string[], betik: string): { program: string; onEk: string[] } | null {
  const s = yoldaBul(process.platform === 'win32' ? [`${sarmalayici}.cmd`] : [sarmalayici]);
  if (!s) return null;
  const yol = join(dirname(s), 'node_modules', ...paketYolu, betik);
  if (existsSync(yol)) return { program: process.execPath, onEk: [yol] };
  return process.platform === 'win32' ? null : { program: s, onEk: [] };
}

/**
 * Cline CLI 3.0.74. Komut ve "run_result" satiri (usage: inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, totalCost;
 * model.id) gercek bir kosudan goruldu (2026-11-20, oturum acilmadan "Unauthorized" ile biten kosu). Istem verilince kendiliginden
 * onayli kipte calisir. Cline'in proje duzeyinde MCP dosyasi yoktur: kayit proje icindeki .cline/mcp_settings.json'a yazilir ve
 * CLINE_MCP_SETTINGS_PATH ile gosterilir (belgede gecen degisken; kullanicinin kuresel ayarina dokunulmaz).
 */
export const CLINE: AjanTanimi = {
  ad: 'cline',
  istemci: /cline/i,
  komutBul: () => npmBetigi('cline', ['cline'], join('bin', 'cline')),
  argumanlar: (istem) => ['--json', '--auto-approve', 'true', istem],
  ortam: (cwd) => ({ CLINE_MCP_SETTINGS_PATH: join(cwd, '.cline', 'mcp_settings.json') }),
  kullanimKatkisi(satir) {
    const s = nesne(satir);
    if (s?.type !== 'run_result') return undefined;
    const k = nesne(s.aggregateUsage) ?? nesne(s.usage) ?? {};
    const model = nesne(s.model)?.id;
    return {
      tur: 'toplam', girdi: sayi(k.inputTokens), onbellek_okuma: sayi(k.cacheReadTokens), onbellek_yazma: sayi(k.cacheWriteTokens),
      cikti: sayi(k.outputTokens), ...(typeof k.totalCost === 'number' ? { maliyet_usd: k.totalCost } : {}),
      ...(typeof model === 'string' ? { model } : {}),
    };
  },
  kullanimOku(satir) {
    const s = nesne(satir);
    const k = s?.type === 'run_result' ? nesne(s.usage) : undefined;
    return k ? { baglam: sayi(k.inputTokens) + sayi(k.cacheReadTokens), cikti: sayi(k.outputTokens) } : undefined;
  },
  metinOku(satir) {
    const s = nesne(satir);
    return s?.type === 'run_result' && typeof s.text === 'string' ? s.text : undefined;
  },
};

/**
 * Qwen Code 0.28.0. DENENMEDI: ucretsiz katmani 2026-04-15'te kapandigi icin bu bilgisayarda calistirilamadi. Komut ve cikti
 * bicimi yalniz belgeden (qwenlm.github.io/qwen-code-docs .../headless): -p, --yolo, --output-format stream-json; olaylar Claude
 * Code'unkiyle ayni adlarla (system/init, assistant, result) ve result.usage icinde token. Gercek kosuda dogrulanana dek
 * kullanim okuyucusu Claude Code'unkidir.
 */
export const QWEN: AjanTanimi = {
  ...CLAUDE,
  ad: 'qwen',
  istemci: /qwen/i,
  komutBul: () => npmBetigi('qwen', ['@qwen-code', 'qwen-code'], 'cli-entry.js'),
  argumanlar: (istem) => ['-p', istem, '--yolo', '--output-format', 'stream-json'],
};

/**
 * Antigravity CLI (agy). DENENMEDI: bu bilgisayarda kurulu degil. Komut ve cikti bicimi yalniz resmi belgeden
 * (antigravity.google/docs/cli/headless, cli/reference; 2026-12-06): -p, --output-format stream-json; olaylar "event" alaniyla
 * init (model), step_update (usage), result (response, usage: input_tokens, output_tokens, thinking_tokens, cache_read_tokens).
 * Izin: -p varsayilan olarak "auto" kipte kosar (Windows'ta v1.4.4+); onay isteyen arac cagrisi reddedilir ve kosu surer.
 * Varsayilan kurulum yeri %LOCALAPPDATA%/agy/bin. MCP ve kapi proje icindeki .agents/plugins/mihenk/ eklentisinden yuklenir.
 */
export const ANTIGRAVITY: AjanTanimi = {
  ad: 'antigravity',
  istemci: /antigravity|agy/i,
  komutBul() {
    const yolda = yoldaBul(process.platform === 'win32' ? ['agy.exe'] : ['agy']);
    if (yolda) return { program: yolda, onEk: [] };
    if (process.platform !== 'win32') return null;
    const yer = join(process.env.LOCALAPPDATA ?? '', 'agy', 'bin', 'agy.exe');
    return existsSync(yer) ? { program: yer, onEk: [] } : null;
  },
  argumanlar: (istem) => ['-p', istem, '--output-format', 'stream-json'],
  kullanimKatkisi(satir) {
    const s = nesne(satir);
    if (s?.event === 'init' && typeof nesne(s.init)?.model === 'string') return { tur: 'artis', model: nesne(s.init)!.model };
    const u = s?.event === 'result' ? nesne(nesne(s.result)?.usage) : undefined;
    if (!u) return undefined;
    return { tur: 'toplam', girdi: sayi(u.input_tokens), onbellek_okuma: sayi(u.cache_read_tokens), onbellek_yazma: 0, cikti: sayi(u.output_tokens) + sayi(u.thinking_tokens) };
  },
  kullanimOku(satir) {
    const s = nesne(satir);
    const u = s?.event === 'step_update' ? nesne(nesne(s.step_update)?.usage) : undefined;
    return u ? { baglam: sayi(u.input_tokens) + sayi(u.cache_read_tokens), cikti: sayi(u.output_tokens) } : undefined;
  },
  metinOku(satir) {
    const s = nesne(satir);
    const r = s?.event === 'result' ? nesne(s.result) : undefined;
    return typeof r?.response === 'string' ? r.response : undefined;
  },
};

export const AJANLAR: Readonly<Record<string, AjanTanimi>> = { claude: CLAUDE, codex: CODEX, opencode: OPENCODE, kilo: KILO, cline: CLINE, qwen: QWEN, antigravity: ANTIGRAVITY };

/**
 * Ajan ciktisinda modeli sunan tarafin hatasi (hiz siniri, kota, asiri yuk, 5xx) var mi? Varsa kisa aciklama.
 * Kilo'nun ucretsiz modeli uyum kosusunda 429 ile kesildi (2026-11-20); bu ajanin uyumsuzlugu sayilmamali.
 * Yalniz aracin kendi "error" olaylarina bakilir; ajanin yazdigi metindeki "rate limit" sozu sayilmaz.
 */
/**
 * Ucretsiz modellerin hesap geneli kotasi doldu mu (Asama 61; OpenCode FreeUsageLimitError / provider.free-limit, izlek
 * 2026-12-11; butun *-free modeller birden)? Bu kota dakikalar icinde dolmaz: beklemek yerine oteki ucretsiz araca gecilir.
 */
export function ucretsizKotaMi(hata: string): boolean {
  return /FreeUsageLimit|free.?limit|free.?usage/i.test(hata);
}

/** Ucretsiz kota dolunca ayni isin gecebilecegi oteki ucretsiz arac. */
export const UCRETSIZ_YEDEK: Readonly<Record<string, string>> = { opencode: 'kilo', kilo: 'opencode' };

export function saglayiciHatasi(metin: string): string | undefined {
  for (const satir of metin.split('\n')) {
    // Claude Code siniri "error" satiri degil, is_error isaretli son satirla bildirir (Asama 94); kendi butce siniri saglayici hatasi degildir.
    if (satir.startsWith('{') && /"type"\s*:\s*"result"/.test(satir) && /"is_error"\s*:\s*true/.test(satir)) {
      try {
        const s = JSON.parse(satir) as { subtype?: string; result?: unknown };
        const m = typeof s.result === 'string' ? s.result : '';
        if (s.subtype !== 'error_max_budget_usd' && /\b(hit|reached|exceeded)\b.*\blimit\b|\blimit\b.*\b(reached|resets?)\b|rate.?limit|overloaded|API Error: (429|5\d\d)|\bquota\b/i.test(m)) return m.slice(0, 160);
      } catch {
        // bozuk satir
      }
      continue;
    }
    if (!/"type"\s*:\s*"error"/.test(satir)) continue;
    if (/"statusCode"\s*:\s*(429|5\d\d)\b|rate.?limit|quota|overloaded|temporarily|FreeUsageLimit|free.?limit|usage.?limit/i.test(satir)) {
      const m = /"message"\s*:\s*"([^"]{1,160})/.exec(satir);
      return m ? m[1] : 'hiz siniri ya da sunucu hatasi';
    }
  }
  return undefined;
}
