// Yontem paketini bir projeye kurar: skiller, AGENTS.md blogu ve defterin MCP kaydi.
// Yollar araclarin kendi belgelerinden dogrulandi (2026-11-19; kaynaklar docs/SONUCLAR.md "Asama 2").
// Kurulum var olan icerigi ezmez ve tekrarlanabilir: ikinci kosu hicbir sey degistirmez.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { agacKopyala } from './agac.js';
import { OPENCODE } from './ajanlar.js';
import { ayarlariOku } from './ayar.js';
import { t } from './dil.js';
import { bosDizinleriSil, dosyayiGeriAl, kayitOku, kayitYaz, ozet, yedegiSil, yedekYaz } from './kaldir.js';
import { surumOku } from './surum.js';
import { projeYolu } from './proje-yolu.js';

/** Kurulu aracin surumunu sorarken en cok bekleme (ms). */
const SURUM_SORMA_MS = 15000;
/** Kapi kancasinin aracta tanimlanan zaman asimi (saniye). Kapi kendi isini birkac saniyede bitirir; asilirsa arac kancayi atlar. */
export const KANCA_ZAMAN_ASIMI_SN = 30;

export type Arac = 'claude' | 'codex' | 'gemini' | 'antigravity' | 'opencode' | 'kilo' | 'cline' | 'qwen';
export const ARACLAR: readonly Arac[] = ['claude', 'codex', 'gemini', 'antigravity', 'opencode', 'kilo', 'cline', 'qwen'];

export interface KurSecenekleri {
  araclar?: readonly Arac[];
  /** Paketin kaynagi; varsayilan bu deponun paket/ dizini. */
  paketDizini?: string;
  /** Defter sunucusunun giris dosyasi; varsayilan bu deponun dist/src/bin.js dosyasi. */
  sunucuYolu?: string;
  /**
   * Kurulumu ayarlara esitle: bu kosuda yazilmayan (kapatilmis ozelliklere ait) dosyalar geri alinir. Ayar menusu ve
   * "mihenk kur" komutu bunu kullanir; ozel bir arac listesiyle cagrilan kur (ornegin uyum senaryolari) eskileri silmez.
   */
  esitle?: boolean;
  /** Surum degisince kendiliginden yenileme (Asama 98): tamami mihenk'in olan bir dosyayi kullanici degistirdiyse ona dokunulmaz. */
  elleDegiseniKoru?: boolean;
  /** Kurulu OpenCode surumu (testler icin); verilmezse bilgisayarda aranir, null: bulunamadi. */
  opencodeSurumu?: string | null;
}

export interface KurSonucu {
  yazilan: string[];
  degismeyen: string[];
  uyarilar: string[];
  /** Esitlemede geri alinan dosyalar (kapatilan ozelliklerin). */
  geri_alinan?: string[];
  /** Kullanici degistirdigi icin dokunulmayan dosyalar (elleDegiseniKoru). */
  korunan?: string[];
}

const BURASI = dirname(fileURLToPath(import.meta.url)); // dist/src
const egik = (yol: string): string => yol.replace(/\\/g, '/');

let opencodeSurumOnbellek: string | null | undefined;
/** Bilgisayardaki OpenCode'un surumu ("2.3.2"); yoksa null. Bir kez okunur. */
export function opencodeSurumu(): string | null {
  if (opencodeSurumOnbellek !== undefined) return opencodeSurumOnbellek;
  const k = OPENCODE.komutBul();
  const r = k ? spawnSync(k.program, [...k.onEk, '--version'], { encoding: 'utf8', timeout: SURUM_SORMA_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }) : null;
  opencodeSurumOnbellek = /(\d+\.\d+\.\d+)/.exec(r?.stdout ?? '')?.[1] ?? null;
  return opencodeSurumOnbellek;
}

export function kur(hedefDizin: string, secenek: KurSecenekleri = {}): KurSonucu {
  const hedef = resolve(hedefDizin);
  mkdirSync(hedef, { recursive: true });
  const ayar = ayarlariOku(hedef);
  const araclar = secenek.araclar ?? ARACLAR.filter((a) => ayar[`arac_${a}`] !== false);
  const skiller = ayar.skiller !== false;
  const yontemMetni = ayar.yontem_metni !== false;
  const istenen = new Set<string>();
  const paket = secenek.paketDizini ?? resolve(BURASI, '..', '..', 'paket');
  const sunucu = secenek.sunucuYolu ?? join(BURASI, 'bin.js');
  const sonuc: KurSonucu = { yazilan: [], degismeyen: [], uyarilar: [] };
  // node her yerde mutlak yolla cagrilir: proje kokune konmus sahte bir node.cmd / node.exe calismasin (superpowers'ta benzer acik cikti)
  // ve PATH'te node olmasa da calissin. Node yeri degisirse 'mihenk kur' yeniden kosulur (mihenk doktor bunu soyler).
  const NODE = egik(process.execPath);
  const mcpKaydi = { command: NODE, args: [egik(sunucu), '--kok', egik(hedef)] };

  // Kurulum kaydi: temiz kaldirma icin her dosyanin kurulumdan onceki hali ve kurulumun yazdigi icerigin ozeti (kaldir.ts).
  const kayit = kayitOku(hedef);
  const yazmadanOnce = (goreli: string, yol: string): void => {
    const g = egik(goreli);
    const k = kayit.dosyalar[g];
    const mevcut = existsSync(yol) ? readFileSync(yol) : undefined;
    if (!k) {
      kayit.dosyalar[g] = { once_vardi: mevcut !== undefined, yedek: mevcut !== undefined, ozet: '' };
      if (mevcut !== undefined) yedekYaz(hedef, g, mevcut);
    } else if (mevcut !== undefined && ozet(mevcut) !== k.ozet) {
      // Kullanici kurulumdan sonra dosyayi degistirmis: yedege donmek onun degisikligini silerdi; kaldirma bu dosyada cerrahi calisir.
      k.yedek = false;
    }
    for (let d = dirname(yol); d.startsWith(hedef) && d !== hedef && !existsSync(d); d = dirname(d)) {
      const gd = egik(relative(hedef, d));
      if (!kayit.dizinler.includes(gd)) kayit.dizinler.push(gd);
    }
  };
  const yazdiktanSonra = (goreli: string, icerik: Buffer): void => {
    kayit.dosyalar[egik(goreli)]!.ozet = ozet(icerik);
  };

  /** Dosya kurulumdan sonra elle degistirilmis mi? git'in satir sonu cevirmesi degisiklik sayilmaz. */
  const korunacakMi = (goreli: string, yol: string): boolean => {
    const k = kayit.dosyalar[egik(goreli)];
    if (!secenek.elleDegiseniKoru || !k || !existsSync(yol)) return false;
    const metin = readFileSync(yol);
    const lf = metin.toString('utf8').replace(/\r\n/g, '\n');
    if ([metin, lf, lf.replace(/\n/g, '\r\n')].some((x) => ozet(x) === k.ozet)) return false;
    (sonuc.korunan ??= []).push(egik(goreli));
    return true;
  };

  /** butun: dosyanin tamami mihenk'indir (blok ya da JSON kaydi degil). */
  const yaz = (goreli: string, icerik: string, butun = false): void => {
    istenen.add(egik(goreli));
    const yol = projeYolu(hedef, egik(goreli), 'dosya');
    if (butun && korunacakMi(goreli, yol)) return;
    if (existsSync(yol) && readFileSync(yol, 'utf8') === icerik) {
      sonuc.degismeyen.push(goreli);
      return;
    }
    yazmadanOnce(goreli, yol);
    mkdirSync(dirname(yol), { recursive: true });
    writeFileSync(yol, icerik);
    yazdiktanSonra(goreli, Buffer.from(icerik));
    sonuc.yazilan.push(goreli);
  };

  const oku = (goreli: string): string | undefined => {
    const yol = projeYolu(hedef, egik(goreli), 'dosya');
    return existsSync(yol) ? readFileSync(yol, 'utf8') : undefined;
  };

  const jsonGuncelle = (goreli: string, degistir: (nesne: Record<string, any>) => void): void => {
    const eski = oku(goreli);
    let nesne: Record<string, any> = {};
    if (eski !== undefined && eski.trim() !== '') {
      try {
        nesne = JSON.parse(eski) as Record<string, any>;
      } catch (e) {
        throw new Error(`${goreli} gecerli JSON degil; dokunulmadi. Once dosyayi duzeltin. (${e instanceof Error ? e.message : String(e)})`);
      }
    }
    degistir(nesne);
    yaz(goreli, JSON.stringify(nesne, null, 2) + '\n');
  };

  const blokGuncelle = (goreli: string, bas: string, son: string, govde: string): void => {
    const blok = `${bas}\n${govde.trim()}\n${son}\n`;
    const eski = oku(goreli);
    if (eski === undefined) return yaz(goreli, blok);
    const i = eski.indexOf(bas);
    const j = eski.indexOf(son);
    if (i >= 0 && j > i) return yaz(goreli, eski.slice(0, i) + blok + eski.slice(j + son.length).replace(/^\n/, ''));
    yaz(goreli, eski.replace(/\n*$/, '\n\n') + blok);
  };

  const skilleriKur = (goreliDizin: string): void => {
    for (const d of readdirSync(join(paket, 'skills'), { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      for (const dosya of readdirSync(join(paket, 'skills', d.name), { recursive: true, withFileTypes: true })) {
        if (!dosya.isFile()) continue;
        const kaynak = join(dosya.parentPath, dosya.name);
        const goreli = join(goreliDizin, d.name, kaynak.slice(join(paket, 'skills', d.name).length + 1));
        const icerik = readFileSync(kaynak);
        const yol = projeYolu(hedef, egik(goreli), 'dosya');
        istenen.add(egik(goreli));
        if (existsSync(yol) && readFileSync(yol).equals(icerik)) {
          sonuc.degismeyen.push(egik(goreli));
        } else if (!korunacakMi(goreli, yol)) {
          yazmadanOnce(goreli, yol);
          mkdirSync(dirname(yol), { recursive: true });
          agacKopyala(kaynak, yol);
          yazdiktanSonra(goreli, icerik);
          sonuc.yazilan.push(egik(goreli));
        }
      }
    }
  };

  // Her oturuma giren kisa blok: Codex ve Antigravity AGENTS.md'yi dogrudan okur.
  if (yontemMetni) blokGuncelle('AGENTS.md', '<!-- mihenk:basla -->', '<!-- mihenk:bitti -->', readFileSync(join(paket, 'AGENTS.md'), 'utf8'));

  // Codex, Gemini CLI, Antigravity, OpenCode, Kilo ve Qwen ortak .agents/skills dizinini okur; Claude Code ve Cline okumaz.
  if (skiller && araclar.some((a) => a !== 'claude' && a !== 'cline')) skilleriKur('.agents/skills');

  if (araclar.includes('claude')) {
    if (skiller) skilleriKur('.claude/skills'); // Claude Code yalniz .claude/skills okur.
    jsonGuncelle('.mcp.json', (n) => {
      n.mcpServers = { ...(n.mcpServers ?? {}), mihenk: mcpKaydi };
    });
    // Claude Code, CLAUDE.md varken AGENTS.md'yi kendiliginden okumaz: icerme satiri gerekir.
    const claudeMd = oku('CLAUDE.md');
    if (!yontemMetni) { /* AGENTS.md blogu yok: icerme satiri da yazilmaz */ }
    else if (claudeMd === undefined) yaz('CLAUDE.md', '@AGENTS.md\n');
    else if (!/^@AGENTS\.md\s*$/m.test(claudeMd)) yaz('CLAUDE.md', claudeMd.replace(/\n*$/, '\n\n') + '@AGENTS.md\n');
    else { sonuc.degismeyen.push('CLAUDE.md'); istenen.add('CLAUDE.md'); }
  }

  if (araclar.includes('codex')) {
    const bas = '# mihenk:basla (mihenk kur yazar)';
    const son = '# mihenk:bitti';
    const eski = oku('.codex/config.toml') ?? '';
    const blokDisi = eski.includes(bas) ? eski.slice(0, eski.indexOf(bas)) + eski.slice(eski.indexOf(son) + son.length) : eski;
    if (/^\[mcp_servers\.mihenk\]/m.test(blokDisi)) {
      sonuc.uyarilar.push(t('kur_codex_elle'));
    } else {
      const args = mcpKaydi.args.map((a) => JSON.stringify(a)).join(', ');
      blokGuncelle('.codex/config.toml', bas, son, `[mcp_servers.mihenk]\ncommand = ${JSON.stringify(NODE)}\nargs = [${args}]`);
    }
  }

  // Mekanik kapi (Asama 7): oturum basi, "bitti" (Stop) ve git commit oncesi (PreToolUse) kancalari. Bicim iki aracin belgesinden:
  // Claude Code https://code.claude.com/docs/en/hooks , Codex https://developers.openai.com/codex/hooks (2026-11-20).
  // Var olan baska kancalara dokunulmaz; yalniz kapi-bin.js'i cagiran grup yenilenir.
  const kapiBin = egik(join(BURASI, 'kapi-bin.js'));
  const kancaEkle = (n: Record<string, any>, olay: string, grup: Record<string, any>): void => {
    const kancalar = (n.hooks ??= {}) as Record<string, any[]>;
    const eski = (kancalar[olay] ?? []).filter((g) => !JSON.stringify(g).includes('kapi-bin.js'));
    kancalar[olay] = [...eski, grup];
  };
  if (araclar.includes('claude')) {
    // Claude Code: kabuksuz (exec) bicim; node.exe dogrudan calisir, tirnak sorunu olmaz.
    const k = (olay: string) => ({ type: 'command', command: NODE, args: ['--disable-warning=ExperimentalWarning', kapiBin, 'claude', olay, '--kok', egik(hedef)], timeout: KANCA_ZAMAN_ASIMI_SN });
    jsonGuncelle('.claude/settings.json', (n) => {
      kancaEkle(n, 'SessionStart', { hooks: [k('oturum')] });
      kancaEkle(n, 'Stop', { hooks: [k('bitir')] });
      kancaEkle(n, 'PreToolUse', { matcher: '*', hooks: [k('arac')] }); // butun araclar: commit, yikici komut ve dongu bekcisi
    });
  }
  if (araclar.includes('codex')) {
    // Codex: komut kabukta (Windows'ta PowerShell ya da cmd) kosar; yalniz cift tirnakli yollar her ikisinde de calisir.
    const k = (olay: string) => {
      const komut = `"${NODE}" --disable-warning=ExperimentalWarning "${kapiBin}" codex ${olay} --kok "${egik(hedef)}"`;
      return { type: 'command', command: komut, commandWindows: komut, timeout: KANCA_ZAMAN_ASIMI_SN };
    };
    jsonGuncelle('.codex/hooks.json', (n) => {
      kancaEkle(n, 'SessionStart', { hooks: [k('oturum')] });
      kancaEkle(n, 'Stop', { hooks: [k('bitir')] });
      kancaEkle(n, 'PreToolUse', { matcher: '.*', hooks: [k('arac')] });
    });
    sonuc.uyarilar.push(t('kur_codex_onay'));
  }

  if (araclar.includes('opencode')) {
    // OpenCode kapisi (Asama 50; 2.4.5 ile denendi): proje eklentisi .opencode/plugins/. Eklenti her kabuk komutundan once kapi-bin'i
    // Claude Code bicimiyle cagirir; "deny" donerse hata firlatir ve OpenCode komutu calistirmaz. OpenCode'da "bitti" (Stop) olayi yok:
    // commit, yikici komut ve dongu bekcisi calisir; kanitsiz "bitti" kapisi OpenCode'da yoktur.
    yaz('.opencode/plugins/mihenk-kapi.js', [
      '// mihenk kapisi (OpenCode eklentisi; "mihenk kur" yazdi, "mihenk kaldir" siler). Commit, yikici komut ve dongu bekcisi.',
      'import { spawnSync } from "node:child_process";',
      `const NODE = ${JSON.stringify(NODE)};`,
      `const KAPI = ${JSON.stringify(kapiBin)};`,
      `const KOK = ${JSON.stringify(egik(hedef))};`,
      'const oturum = "opencode-" + process.pid + "-" + Date.now();',
      'const kos = (olay, girdi) => spawnSync(NODE, ["--disable-warning=ExperimentalWarning", KAPI, "opencode", olay, "--kok", KOK],',
      `  { input: JSON.stringify({ session_id: oturum, cwd: KOK, ...girdi }), encoding: "utf8", windowsHide: true, timeout: ${KANCA_ZAMAN_ASIMI_SN * 1000} });`,
      'export default {',
      '  id: "mihenk-kapi",',
      '  async setup(ctx) {',
      '    kos("oturum", {});',
      '    await ctx.tool.hook("execute.before", (event) => {',
      '      const r = kos("arac", { tool_name: event.tool === "shell" ? "Bash" : String(event.tool), tool_input: event.input ?? {} });',
      '      let c = {};',
      '      try { c = JSON.parse(r.stdout || "{}"); } catch { c = {}; }',
      '      const h = c.hookSpecificOutput;',
      '      if (h && h.permissionDecision === "deny") throw new Error(String(h.permissionDecisionReason));',
      '    });',
      '  },',
      '};',
      '',
    ].join('\n'), true);
  }

  if (araclar.includes('gemini')) {
    jsonGuncelle('.gemini/settings.json', (n) => {
      n.mcpServers = { ...(n.mcpServers ?? {}), mihenk: mcpKaydi };
      // Gemini CLI varsayilan olarak GEMINI.md okur; AGENTS.md icin context.fileName gerekir.
      const baglam = (n.context ??= {}) as Record<string, any>;
      const adlar: string[] = baglam.fileName === undefined ? ['GEMINI.md'] : [baglam.fileName].flat().map(String);
      if (!adlar.includes('AGENTS.md')) adlar.push('AGENTS.md');
      baglam.fileName = adlar;
    });
  }

  if (araclar.includes('antigravity')) {
    // Antigravity (kurulu 44.9.1 surumunun kendi belgesi): MCP sunucusu ya kullanicinin kuresel ayarinda ya da bir eklentinin icinde
    // tanimlanir. Kuresel ayara dokunmamak icin proje icinde kucuk bir eklenti yazilir: .agents/plugins/mihenk/.
    jsonGuncelle('.agents/plugins/mihenk/plugin.json', (n) => {
      n.name = 'mihenk';
    });
    jsonGuncelle('.agents/plugins/mihenk/mcp_config.json', (n) => {
      n.mcpServers = { ...(n.mcpServers ?? {}), mihenk: mcpKaydi };
    });
    // Kapi (dis deneme raporu, 2026-12-06; bicim resmi belgeden: antigravity.google/docs/hooks, build-plugins): eklenti kokunde
    // hooks.json; ustte kanca adi; SessionStart ve Stop duz dizi, PreToolUse matcher gruplu. Komut eklenti klasorunde kosar; proje
    // --kok ile verilir. Gercek Antigravity'de denenmedi.
    const k = (olay: string) => ({ type: 'command', command: `"${NODE}" --disable-warning=ExperimentalWarning "${kapiBin}" antigravity ${olay} --kok "${egik(hedef)}"`, timeout: KANCA_ZAMAN_ASIMI_SN });
    jsonGuncelle('.agents/plugins/mihenk/hooks.json', (n) => {
      n['mihenk-kapi'] = { SessionStart: [k('oturum')], Stop: [k('bitir')], PreToolUse: [{ matcher: '*', hooks: [k('arac')] }] };
    });
  }

  if (araclar.includes('opencode')) {
    // OpenCode 2.x (2.3.2 ile denendi, 2026-11-20): yerli bicim mcp.servers.<ad>. MCP araclari varsayilan olarak "Code Mode" ile
    // sunulur (model JavaScript yazip execute araci icinden cagirir); codemode:false ile araclar modele dogrudan gider
    // (mihenk_is_ac ...). Kucuk yerel modeller (Qwen, DeepSeek) icin dogrudan arac daha guvenilir; mihenk'in bes araci baglami
    // sisirmez. OpenCode 1.x yalniz mcp.<ad> bicimini tanir ve codemode anahtarini bilmez: kurulu surum 1.x ise o bicim yazilir
    // (1.x elde denenmedi). Surum bulunamazsa 2.x bicimi yazilir. Obur bicimdeki eski mihenk kaydi kaldirilir.
    // Kullanicinin provider/model ve oteki MCP kayitlarina dokunulmaz.
    const eskiOpencode = /^1\./.test(secenek.opencodeSurumu === undefined ? opencodeSurumu() ?? '' : secenek.opencodeSurumu ?? '');
    jsonGuncelle('opencode.json', (n) => {
      const mcp = (n.mcp ??= {}) as Record<string, any>;
      const komut = [mcpKaydi.command, ...mcpKaydi.args];
      if (eskiOpencode) {
        if (mcp.servers?.mihenk) {
          delete mcp.servers.mihenk;
          if (Object.keys(mcp.servers).length === 0) delete mcp.servers;
        }
        mcp.mihenk = { type: 'local', command: komut };
      } else {
        delete mcp.mihenk;
        // protocol 'legacy' (2026-12-06): 2.4.5 yeni MCP surumunu yoklar, eski surumdeki mihenk sunucusu yanit vermeyince baglanti 9-20 sn
        // gecikiyordu (ilk tur defter araclari yok). legacy ile 2 sn; 2.3.2 de kabul ediyor.
        mcp.servers = { ...(mcp.servers ?? {}), mihenk: { type: 'local', command: komut, codemode: false, protocol: 'legacy' } };
      }
    });
  }

  if (araclar.includes('kilo')) {
    // Kilo Code CLI 7.8.27: bicim aracin kendi "kilo mcp add" komutunun yazdigi dosyadan okundu (mcp.<ad>, type local, command dizisi).
    // O komut kullanicinin kuresel ayarina yazdigi icin kullanilmaz; kayit proje kokundeki kilo.json'a yazilir (belge: kilo.ai/docs/automate/mcp).
    jsonGuncelle('kilo.json', (n) => {
      n.$schema ??= 'https://app.kilo.ai/config.json';
      n.mcp = { ...(n.mcp ?? {}), mihenk: { type: 'local', command: [mcpKaydi.command, ...mcpKaydi.args] } };
    });
  }

  if (araclar.includes('cline')) {
    // Cline 3.0.74 (docs.cline.bot): skill'leri .cline/skills ve .claude/skills'ten okur (.agents/skills'i okumaz); AGENTS.md'yi okur.
    // MCP kaydi kullanici duzeyindedir; proje icindeki bu dosya CLINE_MCP_SETTINGS_PATH ile gosterilir (surucu bunu yapar).
    if (skiller) skilleriKur('.cline/skills');
    jsonGuncelle('.cline/mcp_settings.json', (n) => {
      n.mcpServers = { ...(n.mcpServers ?? {}), mihenk: mcpKaydi };
    });
  }

  if (araclar.includes('qwen')) {
    // Qwen Code 0.28.0 (qwenlm.github.io/qwen-code-docs: mcp, hooks). DENENMEDI: ucretsiz katman kapali, bu bilgisayarda calistirilamadi.
    // Proje ayari .qwen/settings.json; MCP ve kanca bicimi Claude Code'unkiyle ayni; kabuk araci adi "run_shell_command".
    const k = (olay: string) => ({ type: 'command', command: `"${NODE}" --disable-warning=ExperimentalWarning "${kapiBin}" qwen ${olay} --kok "${egik(hedef)}"`, timeout: KANCA_ZAMAN_ASIMI_SN });
    jsonGuncelle('.qwen/settings.json', (n) => {
      n.mcpServers = { ...(n.mcpServers ?? {}), mihenk: mcpKaydi };
      kancaEkle(n, 'SessionStart', { hooks: [k('oturum')] });
      kancaEkle(n, 'Stop', { hooks: [k('bitir')] });
      kancaEkle(n, 'PreToolUse', { matcher: '.*', hooks: [k('arac')] });
    });
  }

  // Defter klasoru projeyle birlikte saklanmaz.
  const yoksay = oku('.gitignore') ?? '';
  // Satir zaten varsa dosya yine istenenlerdendir: yoksa esitleme (ikinci kurulum, onarim) onu "artik istenmeyen" sanip geri alirdi.
  if (/^\.mihenk\/?\s*$/m.test(yoksay)) { sonuc.degismeyen.push('.gitignore'); istenen.add('.gitignore'); }
  else yaz('.gitignore', `${yoksay}${yoksay === '' || yoksay.endsWith('\n') ? '' : '\n'}.mihenk/\n`);

  // Surucu icin ornek is listesi: kullanici kopyalayip mihenk-isler.json adiyla duzenler.
  yaz('mihenk-isler.ornek.json', JSON.stringify(ORNEK_LISTE, null, 2) + '\n', true);

  // Tek adimda baslatma (Ilke 3): Windows'ta cift tiklanir dosya. Baska sistemde denenmedigi icin yazilmaz.
  if (process.platform === 'win32') {
    const cli = egik(join(BURASI, 'cli.js'));
    yaz('mihenk-baslat.cmd', ['@echo off', 'rem mihenk: is listesini (mihenk-isler.json) yurutur. Cift tiklayin.', `"${process.execPath}" --disable-warning=ExperimentalWarning "${cli}" sur --hedef "%~dp0."`, 'echo.', 'pause', ''].join('\r\n'), true);
    yaz('mihenk-pencere.cmd', ['@echo off', 'rem mihenk: projeyi yoneteceginiz pencereyi tarayicida acar. Cift tiklayin; isiniz bitince bu siyah pencereyi kapatin.',
      `"${process.execPath}" --disable-warning=ExperimentalWarning "${cli}" pencere --hedef "%~dp0."`, ''].join('\r\n'), true);
    yaz('mihenk-rapor.cmd', ['@echo off', 'rem mihenk: ne yapildigini duz dilde gosteren raporu acar. Cift tiklayin.',
      `"${process.execPath}" --disable-warning=ExperimentalWarning "${cli}" rapor --hedef "%~dp0." --ac`, ''].join('\r\n'), true);
    yaz('mihenk-ayarlar.cmd', ['@echo off', 'rem mihenk: ozellikleri acip kapatir (numara yazin, Enter). Cift tiklayin.',
      `"${process.execPath}" --disable-warning=ExperimentalWarning "${cli}" ayar --hedef "%~dp0." --menu`, 'echo.', 'pause', ''].join('\r\n'), true);
    // Bu dosya en sonda kendini siler: "(goto) 2>nul & del" kalibi cmd'nin "batch file cannot be found" uyarisini onler.
    // Kaldirma (--cmd-den) bu dosyaya dokunmaz; icerik kurulumun yazdigi gibi degilse cmd de silmez.
    yaz('mihenk-kaldir.cmd', ['@echo off', 'rem mihenk: mihenk\'in bu projeye ekledigi her seyi geri alir; sizin dosyalariniza dokunmaz. Cift tiklayin.',
      `"${process.execPath}" --disable-warning=ExperimentalWarning "${cli}" kaldir --hedef "%~dp0." --cmd-den`, 'if errorlevel 1 (pause & exit /b 1)', 'echo.', 'pause', '(goto) 2>nul & del "%~f0"', ''].join('\r\n'), true);
  }

  // Esitleme: kayitta olup bu kosuda istenmeyen dosyalar (kapatilan ozellik ya da arac) geri alinir. mihenk.json ayarlarin kendisidir.
  const geriAlinan: string[] = [];
  if (secenek.esitle) {
    for (const [g, k] of Object.entries(kayit.dosyalar).sort(([a], [b]) => b.localeCompare(a))) {
      if (istenen.has(g) || g === 'mihenk.json') continue;
      const s = { silinen: [] as string[], geri_yuklenen: [] as string[], ayiklanan: [] as string[], birakilan: [] as string[] };
      dosyayiGeriAl(hedef, g, k, s);
      geriAlinan.push(...s.silinen, ...s.geri_yuklenen, ...s.ayiklanan);
      sonuc.uyarilar.push(...s.birakilan);
      delete kayit.dosyalar[g];
      yedegiSil(hedef, g);
    }
    bosDizinleriSil(hedef, kayit);
  }
  sonuc.geri_alinan = geriAlinan;
  const surum = surumOku();
  if (sonuc.yazilan.length > 0 || geriAlinan.length > 0 || kayit.mihenk_surumu !== surum) kayitYaz(hedef, { ...kayit, mihenk_surumu: surum });
  return sonuc;
}

const ORNEK_LISTE = {
  aciklama: 'Bu dosyayi mihenk-isler.json adiyla kopyalayip duzenleyin. Her is icin: ne yapilacak (soru), dogru yapilinca ne gorulur (beklenti), yanlissa ne gorulur (yanlissa) ve isin bittigini gosteren tek komut (dogrulama_komutu).',
  ajan: 'codex',
  saklama: 'yerel',
  uyanik_tut: false,
  isler: [
    {
      tur: 'hata_duzeltme',
      soru: 'npm test kaliyor; hatayi bul ve duzelt.',
      beklenti: 'npm test gecer.',
      yanlissa: 'npm test yine kalir.',
      dogrulama_komutu: 'npm test',
    },
  ],
};
