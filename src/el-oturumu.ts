// Elle acilan oturumlarin kullanimi (Asama 23). Kaynak: Claude Code'un kendi oturum kayitlari (~/.claude/projects/<proje>/*.jsonl);
// bicim bu bilgisayardaki gercek kayitlardan dogrulandi (2026-11-20): her yanit satirinda timestamp, message.id, message.model,
// message.usage {input_tokens, cache_creation_input_tokens, cache_read_input_tokens, output_tokens}. Ayni yanit birden cok satira
// bolunebilir: message.id basina bir kez sayilir. Kayitlar yalniz okunur. Claude Code dolar maliyeti yazmaz: maliyet yalniz projenin
// fiyat tablosu (mihenk.json "fiyatlar") varsa hesaplanir, yoksa "bilinmiyor" kalir (uydurulmaz).
// Plan CodeBurn / ccusage ciktisi diyordu; CodeBurn bu bilgisayarda kurulu degil ve oturum basina zaman damgali JSON bicimi belgelerde
// acikca yok. Codex'in oturum kayitlari bu asamada okunmuyor.
// Antigravity masaustu (dis deneme raporu, 2026-12-06): <ev>/.gemini/antigravity/brain/<konusma>/.system_generated/logs/transcript.jsonl;
// bicim bu bilgisayardaki gercek kayittan (44.9.1): model adimlarinda created_at, model, input_tokens, cache_read_tokens,
// output_tokens (eski kayitlarda token yok). Konusma projeye, kapi kaydinda (kapi.jsonl) o konusmanin kimligi varsa ya da
// kaydinda proje yolu geciyorsa baglanir. Antigravity dolar maliyeti yazmaz.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { Defter, SURUCU_ISTEMCISI } from './defter.js';

export interface YanitKullanimi {
  zaman: number;
  model: string | null;
  girdi: number;
  onbellek_okuma: number;
  onbellek_yazma: number;
  cikti: number;
}

/** Claude Code'un proje klasorunu adlandirma bicimi: harf ve rakam disindaki her karakter "-". */
export function claudeKlasorAdi(kok: string): string {
  return resolve(kok).replace(/[^A-Za-z0-9]/g, '-');
}

/** Projenin Claude Code oturum kayitlarindaki yanitlar (message.id basina bir kez). */
export function claudeYanitlari(kok: string, ev = homedir()): YanitKullanimi[] {
  const dizin = join(ev, '.claude', 'projects', claudeKlasorAdi(kok));
  if (!existsSync(dizin)) return [];
  const yanitlar = new Map<string, YanitKullanimi>();
  const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.round(x) : 0);
  for (const ad of readdirSync(dizin).filter((x) => x.endsWith('.jsonl'))) {
    for (const satir of readFileSync(join(dizin, ad), 'utf8').split('\n')) {
      if (!satir.includes('"usage"')) continue;
      try {
        const j = JSON.parse(satir) as { type?: string; timestamp?: string; message?: { id?: string; model?: string; usage?: Record<string, unknown> } };
        const u = j.message?.usage;
        if (j.type !== 'assistant' || !u || !j.timestamp) continue;
        const kimlik = j.message?.id ?? `${ad}:${j.timestamp}`;
        yanitlar.set(kimlik, {
          zaman: Date.parse(j.timestamp), model: j.message?.model ?? null,
          girdi: n(u.input_tokens), onbellek_okuma: n(u.cache_read_input_tokens), onbellek_yazma: n(u.cache_creation_input_tokens), cikti: n(u.output_tokens),
        });
      } catch {
        // bozuk satir atlanir
      }
    }
  }
  return [...yanitlar.values()].sort((a, b) => a.zaman - b.zaman);
}

/** Yol karsilastirmasi icin: kucuk harf, file:/// atilir, ardisik / ve \ (JSON'daki kacisli \\ dahil) tek /. */
const yolBicimi = (s: string): string => s.toLowerCase().replace(/file:\/\/\//g, '').replace(/[\\/]+/g, '/');

/** Projenin Antigravity konusmalarindaki model adimlari (masaustu ve agy). */
export function antigravityYanitlari(kok: string, ev = homedir()): YanitKullanimi[] {
  const proje = yolBicimi(resolve(kok)).replace(/\/$/, '');
  const kapi = join(kok, '.mihenk', 'kapi.jsonl');
  const bilinen = new Set<string>();
  if (existsSync(kapi)) {
    for (const satir of readFileSync(kapi, 'utf8').split('\n')) {
      try {
        const j = JSON.parse(satir) as { arac?: string; oturum?: string };
        if (j.arac === 'antigravity' && j.oturum) bilinen.add(j.oturum);
      } catch {
        // bozuk satir
      }
    }
  }
  const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.round(x) : 0);
  const sonuc: YanitKullanimi[] = [];
  for (const beyin of [join(ev, '.gemini', 'antigravity', 'brain'), join(ev, '.gemini', 'antigravity-cli', 'brain')]) {
    if (!existsSync(beyin)) continue;
    for (const kimlik of readdirSync(beyin)) {
      const dosya = join(beyin, kimlik, '.system_generated', 'logs', 'transcript.jsonl');
      if (!existsSync(dosya)) continue;
      const metin = readFileSync(dosya, 'utf8');
      if (!metin.includes('"input_tokens"')) continue;
      if (!bilinen.has(kimlik)) {
        const b = yolBicimi(metin);
        if (!b.includes(proje + '/') && !b.includes(proje + '"')) continue;
      }
      for (const satir of metin.split('\n')) {
        if (!satir.includes('"input_tokens"')) continue;
        try {
          const j = JSON.parse(satir) as Record<string, unknown>;
          const zaman = typeof j.created_at === 'string' ? Date.parse(j.created_at) : NaN;
          if (!Number.isFinite(zaman)) continue;
          sonuc.push({ zaman, model: typeof j.model === 'string' ? j.model : null, girdi: n(j.input_tokens), onbellek_okuma: n(j.cache_read_tokens), onbellek_yazma: 0, cikti: n(j.output_tokens) });
        } catch {
          // bozuk satir
        }
      }
    }
  }
  return sonuc.sort((a, b) => a.zaman - b.zaman);
}

export interface ToplamaSonucu {
  /** Kullanimi eklenen is sayisi. */
  eklenen: number;
  /** Zaman araliginda yaniti olmayan elle acilmis kapali is. */
  bos: number;
  /** Zaten kullanimi olan (surucu isi ya da daha once toplanmis) is. */
  zaten: number;
}

/**
 * Elle acilmis (surucunun acmadigi), kapanmis ve henuz kullanimi olmayan her ise, baslangic-bitis araligina dusen yanitlari baglar:
 * Antigravity'nin actigi iste Antigravity konusmalarinin adimlari, otekilerde Claude Code yanitlari. Tekrar calistirmak bir sey degistirmez (kullanimi olan is atlanir).
 */
export function elOturumlariniTopla(kok: string, o: { ev?: string } = {}): ToplamaSonucu {
  let claude: YanitKullanimi[] | null = null;
  let agy: YanitKullanimi[] | null = null;
  const defter = new Defter(kok);
  const s: ToplamaSonucu = { eklenen: 0, bos: 0, zaten: 0 };
  try {
    for (const ozet of defter.rapor({ sinir: 100 }).isler ?? []) {
      const r = defter.rapor({ is_id: ozet.id });
      const is = r.is!;
      if (is.durum === 'acik' || !is.bitis || is.istemci === SURUCU_ISTEMCISI) continue;
      if ((r.kullanimlar ?? []).length > 0) { s.zaten += 1; continue; }
      const antigravityIsi = /antigravity/i.test(is.istemci ?? '');
      const yanitlar = antigravityIsi ? (agy ??= antigravityYanitlari(kok, o.ev)) : (claude ??= claudeYanitlari(kok, o.ev));
      const bas = Date.parse(is.baslangic);
      const son = Date.parse(is.bitis);
      const icinde = yanitlar.filter((y) => y.zaman >= bas && y.zaman <= son);
      if (icinde.length === 0) { s.bos += 1; continue; }
      const top = icinde.reduce((t, y) => ({ girdi: t.girdi + y.girdi, onbellek_okuma: t.onbellek_okuma + y.onbellek_okuma, onbellek_yazma: t.onbellek_yazma + y.onbellek_yazma, cikti: t.cikti + y.cikti }),
        { girdi: 0, onbellek_okuma: 0, onbellek_yazma: 0, cikti: 0 });
      const modeller = [...new Set(icinde.map((y) => y.model).filter((m): m is string => !!m))];
      defter.kullanimEkle({
        is_id: is.id, ajan: antigravityIsi ? 'antigravity' : 'claude', model: modeller.length === 1 ? modeller[0]! : null, oturum: 1,
        sure_ms: Math.max(0, son - bas), ...top, maliyet_usd: null,
      });
      s.eklenen += 1;
    }
  } finally {
    defter.kapat();
  }
  return s;
}
