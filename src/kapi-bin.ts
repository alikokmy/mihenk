#!/usr/bin/env node
// Arac kancasinin girisi: node kapi-bin.js <arac> <olay> --kok <proje>
//   olay: oturum (SessionStart), bitir (Stop), arac (PreToolUse; yalniz git commit denetlenir)
// Girdi stdin'den aracin JSON'u; cikti aracin bekledigi bicimde. Claude Code ve Codex ayni bicimi kullanir
// (Stop: {"decision":"block","reason"}; PreToolUse: hookSpecificOutput.permissionDecision "deny").
// Kapinin kendi hatasi oturumu kilitlememek icin gecit verir ve .mihenk/kapi.jsonl'a "kapi_hatasi" yazar.
import './node-yolu.js';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ayarlariOku } from './ayar.js';
import { bilesikCommitMi, cagriImzasi, commitMi, donguDenetimi, kapiDenetimi, oturumBaslat, yikiciKomut } from './kapi.js';
import { dilAyarla, sistemDili, t } from './dil.js';
import { sinirliEkle } from './sinirli-gunluk.js';

const [arac = 'bilinmiyor', olay = ''] = process.argv.slice(2);
const i = process.argv.indexOf('--kok');
const girdi = ((): Record<string, any> => {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}') as Record<string, any>;
  } catch {
    return {};
  }
})();
const kok = resolve(i >= 0 ? process.argv[i + 1]! : process.env.CLAUDE_PROJECT_DIR ?? girdi.cwd ?? process.cwd());
const oturum = String(girdi.session_id ?? girdi.sessionId ?? 'adsiz');

const dilKur = (): void => {
  const d = ayarlariOku(kok).dil;
  dilAyarla(d === 'en' || d === 'tr' ? d : sistemDili());
};
const reddet = (neden: string): void => {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: neden } }));
};

try {
  // Yikici komut bekcisi surucu kipinde de calisir (surucu de geri donussuz silmeye karsi korunmali).
  const yikici = olay === 'arac' && ayarlariOku(kok).bekci_yikici !== false
    ? yikiciKomut(((c) => (Array.isArray(c) ? c.join(' ') : String(c ?? '')))(girdi.tool_input?.command), kok)
    : null;
  // Dongu bekcisi (Asama 22): ayni cagri arka arkaya tekrarlaniyorsa once uyarir, sonra durdurur.
  const dongu = !yikici && olay === 'arac' && ayarlariOku(kok).bekci_oturum_dongu !== false
    ? donguDenetimi(kok, oturum, arac, cagriImzasi(String(girdi.tool_name ?? ''), girdi.tool_input ?? null))
    : null;
  if (dongu && dongu.karar !== 'izin') {
    dilKur();
    reddet(t(dongu.karar === 'ret' ? 'k_dongu_ret' : 'k_dongu_uyari', { sayi: dongu.sayi }));
  } else if (yikici) {
    mkdirSync(join(kok, '.mihenk'), { recursive: true });
    sinirliEkle(join(kok, '.mihenk', 'kapi.jsonl'), JSON.stringify({ zaman: new Date().toISOString(), olay: 'yikici_engel', arac, oturum, neden: yikici }) + '\n');
    reddet(`mihenk: yikici komut reddedildi: ${yikici}. Proje icinde kalan, geri alinabilir bir yol kullanin.`);
  } else if (process.env.MIHENK_SURUCU === '1') {
    // Surucu kipi: isi surucu dogrular ve kapatir; ajan kendisi hukum veremez (SURUCU_ISI). Kapi burada yalniz kaydeder.
    if (olay === 'bitir') {
      sinirliEkle(join(kok, '.mihenk', 'kapi.jsonl'), JSON.stringify({ zaman: new Date().toISOString(), olay: 'surucu_kipi', arac, oturum }) + '\n');
    }
  } else if (olay === 'oturum') {
    oturumBaslat(kok, oturum, arac);
  } else if (olay === 'bitir') {
    const k = kapiDenetimi(kok, oturum, arac, 'bitir');
    if (!k.izin) process.stdout.write(JSON.stringify({ decision: 'block', reason: k.neden }));
  } else if (olay === 'arac') {
    const komut = girdi.tool_input?.command;
    const metin = Array.isArray(komut) ? komut.join(' ') : String(komut ?? '');
    if (commitMi(metin)) {
      const k = kapiDenetimi(kok, oturum, arac, 'commit', new Date(), bilesikCommitMi(metin));
      if (!k.izin) {
        process.stdout.write(JSON.stringify({
          hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: k.neden },
        }));
      }
    }
  }
} catch (e) {
  try {
    mkdirSync(join(kok, '.mihenk'), { recursive: true });
    sinirliEkle(join(kok, '.mihenk', 'kapi.jsonl'),
      JSON.stringify({ zaman: new Date().toISOString(), olay: 'kapi_hatasi', arac, kanca: olay, hata: e instanceof Error ? e.message : String(e) }) + '\n');
  } catch {
    // yazilamadi
  }
}
process.exitCode = 0;
