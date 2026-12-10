// Ajan araclarinin cikti okuyuculari. Ornek satirlar 2026-11-20'deki gercek kosulardan alindi (kisaltildi):
// Claude Code 2.1.326 --output-format stream-json, Codex CLI 0.170.0 exec --json, OpenCode 2.3.2 run --format json.
// Arac surumu degisip alan adlari kayarsa bu test kalir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AJANLAR, CLAUDE, CLINE, CODEX, KILO, OPENCODE, QWEN } from '../src/ajanlar.js';

test('Codex Windows ortaminda npm olmadan da bulunur: PATH icindeki codex.exe, yoksa masaustu uygulamasinin indirdigi en yeni codex.exe', { skip: process.platform !== 'win32' }, () => {
  const ev = mkdtempSync(join(tmpdir(), 'mihenk-codex-ev-'));
  const bos = mkdtempSync(join(tmpdir(), 'mihenk-codex-bos-'));
  for (const s of ['0.170.0-x86_64-pc-windows-msvc', '0.171.0-x86_64-pc-windows-msvc', '0.99.0-x86_64-pc-windows-msvc']) {
    mkdirSync(join(ev, 'packages', 'app-server-daemon', 'releases', s, 'bin'), { recursive: true });
    writeFileSync(join(ev, 'packages', 'app-server-daemon', 'releases', s, 'bin', 'codex.exe'), '');
  }
  const eski = { PATH: process.env.PATH, CODEX_HOME: process.env.CODEX_HOME };
  try {
    process.env.PATH = bos;
    process.env.CODEX_HOME = ev;
    assert.deepEqual(CODEX.komutBul(), { program: join(ev, 'packages', 'app-server-daemon', 'releases', '0.171.0-x86_64-pc-windows-msvc', 'bin', 'codex.exe'), onEk: [] });
    writeFileSync(join(bos, 'codex.exe'), '');
    assert.deepEqual(CODEX.komutBul(), { program: join(bos, 'codex.exe'), onEk: [] }, 'PATH oncelikli');
    process.env.CODEX_HOME = join(ev, 'yok');
    process.env.PATH = mkdtempSync(join(tmpdir(), 'mihenk-codex-bos-'));
    assert.equal(CODEX.komutBul(), null);
  } finally {
    process.env.PATH = eski.PATH;
    if (eski.CODEX_HOME === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = eski.CODEX_HOME;
  }
});

test('Codex Git deposu olmayan klasorde de calisir (yeni proje); planlama gecici klasoru Codex genel ayarina "guvenilir" yazilmaz', () => {
  assert.ok(CODEX.argumanlar('x').includes('--skip-git-repo-check'));
  assert.ok(CODEX.argumanlar('x').includes('--trust'), 'projede MCP kaydi okunur');
  const p = (CODEX as { planlamaArgumanlari?: (i: string) => string[] }).planlamaArgumanlari?.('x') ?? [];
  assert.ok(p.includes('--skip-git-repo-check') && !p.includes('--trust') && p.at(-1) === 'x', p.join(' '));
});

test('Cline: run_result toplam kullanimi, maliyeti ve modeli verir (gercek satir, Cline 3.0.74); MCP dosyasi proje icinden', () => {
  const satir = { type: 'run_result', finishReason: 'error', usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, totalCost: 0 },
    aggregateUsage: { inputTokens: 1200, outputTokens: 80, cacheReadTokens: 300, cacheWriteTokens: 0, totalCost: 0.0123 }, durationMs: 268, text: 'Unauthorized', model: { id: 'anthropic/claude-sonnet-5.5', provider: 'cline' } };
  assert.deepEqual(CLINE.kullanimKatkisi?.(satir), {
    tur: 'toplam', girdi: 1200, onbellek_okuma: 300, onbellek_yazma: 0, cikti: 80, maliyet_usd: 0.0123, model: 'anthropic/claude-sonnet-5.5',
  });
  assert.equal(CLINE.metinOku(satir), 'Unauthorized');
  assert.match(CLINE.ortam!('C:/proje').CLINE_MCP_SETTINGS_PATH!, /proje[\\/]\.cline[\\/]mcp_settings\.json$/);
});

test('Qwen Code (DENENMEDI, belgeye gore): bassiz komut', () => {
  assert.deepEqual(QWEN.argumanlar('x'), ['-p', 'x', '--yolo', '--output-format', 'stream-json']);
});

test('Kilo Code: OpenCode bicimi; model adi step_finish icinden (gercek satir, Kilo CLI 7.8.27)', () => {
  const satir = { type: 'step_finish', part: { type: 'step-finish', reason: 'stop', model: { providerID: 'kilo', modelID: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
    cost: 0, tokens: { total: 20474, input: 20448, output: 3, reasoning: 23, cache: { read: 0, write: 0 } } } };
  assert.deepEqual(KILO.kullanimKatkisi?.(satir), {
    tur: 'artis', girdi: 20448, onbellek_okuma: 0, onbellek_yazma: 0, cikti: 26, maliyet_usd: 0, model: 'nvidia/nemotron-3-ultra-550b-a55b:free',
  });
  assert.deepEqual(KILO.argumanlar('x').slice(0, 6), ['run', '--auto', '--format', 'json', '-m', 'kilo/kilo-auto/free']);
  // Asama 60: surucu klasoru verince Kilo'ya --dir ile acikca gecer (Kilo klasoru PWD'den / depo kokunden secebiliyor).
  assert.deepEqual(KILO.argumanlar('x', 'E:/p/alt').slice(4, 6), ['--dir', 'E:/p/alt']);
});

test('Claude Code: "result" olayi oturum toplamini, dolar maliyetini ve modeli verir', () => {
  const satir = {
    type: 'result', total_cost_usd: 0.20296779999999998,
    usage: { input_tokens: 14, cache_creation_input_tokens: 16263, cache_read_input_tokens: 255839, output_tokens: 1082 },
    modelUsage: { 'claude-opus-5-5': { costUSD: 0.20296779999999998 } },
  };
  assert.deepEqual(CLAUDE.kullanimKatkisi?.(satir), {
    tur: 'toplam', girdi: 14, onbellek_okuma: 255839, onbellek_yazma: 16263, cikti: 1082, maliyet_usd: 0.20296779999999998, model: 'claude-opus-5-5',
  });
  assert.deepEqual(CLAUDE.kullanimKatkisi?.({ type: 'system', subtype: 'init', model: 'claude-opus-5-5' }), { tur: 'artis', model: 'claude-opus-5-5' });
  assert.equal(CLAUDE.kullanimKatkisi?.({ type: 'assistant' }), undefined);
});

test('Codex: tur sonu kullanimi; girdiden onbellek ayrilir; maliyet bildirmez', () => {
  const satir = { type: 'turn.completed', usage: { input_tokens: 143225, cached_input_tokens: 133632, cache_write_input_tokens: 0, output_tokens: 1444, reasoning_output_tokens: 424 } };
  assert.deepEqual(CODEX.kullanimKatkisi?.(satir), { tur: 'artis', girdi: 9593, onbellek_okuma: 133632, onbellek_yazma: 0, cikti: 1444 });
});

test('OpenCode: adim sonu token ve maliyet; akil yurutme tokenlari ciktiya eklenir', () => {
  const satir = { type: 'step_finish', part: { type: 'step-finish', cost: 0, tokens: { input: 6671, output: 82, reasoning: 514, cache: { read: 3840, write: 0 } } } };
  assert.deepEqual(OPENCODE.kullanimKatkisi?.(satir), { tur: 'artis', girdi: 6671, onbellek_okuma: 3840, onbellek_yazma: 0, cikti: 596, maliyet_usd: 0 });
  assert.equal(OPENCODE.kullanimKatkisi?.({ type: 'text' }), undefined);
});

test('OpenCode: model verilmezse opencode.json modeli; MIHENK_OPENCODE_MODEL verilirse -m ile gecer', () => {
  const eski = process.env.MIHENK_OPENCODE_MODEL;
  try {
    delete process.env.MIHENK_OPENCODE_MODEL;
    assert.deepEqual(OPENCODE.argumanlar('x'), ['run', '--standalone', '--auto', '--format', 'json', 'x']);
    process.env.MIHENK_OPENCODE_MODEL = 'yerel/qwen3-coder';
    assert.deepEqual(OPENCODE.argumanlar('x'), ['run', '--standalone', '--auto', '--format', 'json', '-m', 'yerel/qwen3-coder', 'x']);
  } finally {
    if (eski === undefined) delete process.env.MIHENK_OPENCODE_MODEL;
    else process.env.MIHENK_OPENCODE_MODEL = eski;
  }
});

test('Codex: MIHENK_CODEX_MODEL verilirse -m ile gecer; kullanilan model Codex\'in kendi oturum dosyasindan (turn_context) okunur', () => {
  const eski = { m: process.env.MIHENK_CODEX_MODEL, ev: process.env.CODEX_HOME };
  const ev = mkdtempSync(join(tmpdir(), 'mihenk-codex-oturum-'));
  try {
    delete process.env.MIHENK_CODEX_MODEL;
    assert.ok(!CODEX.argumanlar('x').includes('-m'));
    process.env.MIHENK_CODEX_MODEL = 'gpt-ornek';
    const a = CODEX.argumanlar('x');
    assert.deepEqual(a.slice(a.indexOf('-m'), a.indexOf('-m') + 2), ['-m', 'gpt-ornek']);
    assert.equal(a.at(-1), 'x');
    // Gercek bicim (Codex 0.170, 2026-12-06): sessions/YYYY/MM/DD/rollout-<zaman>-<thread_id>.jsonl; turn_context.payload.model.
    process.env.CODEX_HOME = ev;
    const iplik = '01a24c96-4791-7a50-b346-bab47433f154';
    mkdirSync(join(ev, 'sessions', '2026', '12', '06'), { recursive: true });
    writeFileSync(join(ev, 'sessions', '2026', '12', '06', `rollout-2026-12-06T21-20-47-${iplik}.jsonl`),
      [JSON.stringify({ type: 'session_meta', payload: { id: iplik } }), JSON.stringify({ type: 'turn_context', payload: { model: 'gpt-6-luna' } })].join('\n'));
    assert.equal(CODEX.kullanimKatkisi?.({ type: 'thread.started', thread_id: iplik }), undefined);
    const k = CODEX.kullanimKatkisi?.({ type: 'turn.completed', usage: { input_tokens: 10, cached_input_tokens: 4, output_tokens: 2 } });
    assert.equal(k?.model, 'gpt-6-luna');
    assert.equal(k?.maliyet_usd, undefined, 'abonelikte dolar maliyeti uydurulmaz');
  } finally {
    if (eski.m === undefined) delete process.env.MIHENK_CODEX_MODEL; else process.env.MIHENK_CODEX_MODEL = eski.m;
    if (eski.ev === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = eski.ev;
  }
});

test('Antigravity CLI (agy; DENENMEDI, resmi belgeye gore): bassiz komut, stream-json kullanimi, model ve son metin; varsayilan kurulum yeri', () => {
  const A = AJANLAR.antigravity!;
  assert.deepEqual(A.argumanlar('x'), ['-p', 'x', '--output-format', 'stream-json']);
  assert.deepEqual(A.kullanimKatkisi?.({ event: 'init', init: { cwd: 'c', model: 'gemini-x' } }), { tur: 'artis', model: 'gemini-x' });
  const sonuc = { event: 'result', result: { conversation_id: 'k', status: 'SUCCESS', response: 'bitti {"dogrulama_komutu": "node --test"}',
    usage: { input_tokens: 10415, output_tokens: 657, thinking_tokens: 616, cache_read_tokens: 2000, total_tokens: 13688 } } };
  assert.deepEqual(A.kullanimKatkisi?.(sonuc), { tur: 'toplam', girdi: 10415, onbellek_okuma: 2000, onbellek_yazma: 0, cikti: 1273 });
  assert.equal(A.metinOku(sonuc), 'bitti {"dogrulama_komutu": "node --test"}');
  assert.deepEqual(A.kullanimOku({ event: 'step_update', step_update: { usage: { input_tokens: 100, cache_read_tokens: 900, output_tokens: 5 } } }), { baglam: 1000, cikti: 5 });
  assert.match('antigravity-client', A.istemci);
  if (process.platform === 'win32') {
    const eski = { PATH: process.env.PATH, LOCALAPPDATA: process.env.LOCALAPPDATA };
    const yerel = mkdtempSync(join(tmpdir(), 'mihenk-agy-'));
    try {
      process.env.PATH = mkdtempSync(join(tmpdir(), 'mihenk-agy-bos-'));
      process.env.LOCALAPPDATA = yerel;
      assert.equal(A.komutBul(), null);
      mkdirSync(join(yerel, 'agy', 'bin'), { recursive: true });
      writeFileSync(join(yerel, 'agy', 'bin', 'agy.exe'), '');
      assert.deepEqual(A.komutBul(), { program: join(yerel, 'agy', 'bin', 'agy.exe'), onEk: [] });
    } finally {
      process.env.PATH = eski.PATH;
      process.env.LOCALAPPDATA = eski.LOCALAPPDATA;
    }
  }
});
