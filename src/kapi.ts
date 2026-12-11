// Etkilesimli oturumda mekanik kapi (Asama 7). Aractan bagimsiz cekirdek: aracin kancasi (kapi-bin.ts) bunu cagirir.
// Kural: oturumda proje dosyasi degistiyse, son degisiklikten SONRA hukum_ver ile kapanmis bir defter kaydi olmadan oturum "bitti"
// diyemez ve commit atilamaz; oturumda acilip kapanmamis is varsa da bitirilemez. Hukmun "kaldi" ya da "belirsiz" olmasi yeter:
// istenen basari degil, durust ve kanitli kapanistir.
// Degisiklik icerikten anlasilir (Asama 54; metamorfik YD-81 Ö2: tarih denetimi icerik ayniyken "degisti" diyordu): oturum basinda
// proje dosyalarinin ozeti alinir; tarihi yenilenip icerigi ayni kalan ya da eski haline donen dosya degisiklik sayilmaz. Gecit
// verilince degisen dosyalarin ozeti yenilenir. Yalniz belge degisikligi (.md, LICENSE...) kanit istemez (Ö1). Degisiklik sayilmayan
// yerler: .git, .mihenk, node_modules ve git'in yok saydiklari. Silinen dosya degisiklik sayilmaz (onceki davranis).
import { agacOzeti, arkaPlanKosusu } from './arka-plan.js';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ayarlariOku } from './ayar.js';
import { gitKokuMu } from './bekci.js';
import { sinirliEkle } from './sinirli-gunluk.js';
import { beklenenAcik, isKimligi } from './liste-kimlik.js';

/** Ust uste bu kadar engelden sonra kapi gecit verir ve bunu kaydeder (sonsuz donguyu onler). */
export const ENGEL_SINIRI = 3;
const TARAMA_SINIRI = 20000;
/** Bundan buyuk dosyanin icerigi ozetlenmez; boyut ve tarihiyle karsilastirilir (oturum basinda butun proje okunur). */
const OZET_SINIRI = 4 * 1024 * 1024;
/** Kanit istemeyen belge dosyalari (Ö1): yazi bicimleri ve lisans / yazar dosyalari. .txt sayilmaz (requirements.txt gibi kod girdisi olabilir). */
export const BELGE_DOSYASI = /\.(md|markdown|rst|adoc)$|(^|\/)(LICENSE|LICENCE|NOTICE|AUTHORS|COPYING)(\.[A-Za-z]+)?$/i;

export interface OturumDurumu {
  oturum: string;
  arac: string;
  baslangic: string;
  engel_sayisi: number;
}

export interface KapiKarari {
  izin: boolean;
  /** Ajana gidecek aciklama (engellendiyse ne yapmasi gerektigi). */
  neden: string;
  acik_isler: number[];
  degisen: string[];
  /** Engel siniri asildigi icin gecit verildi. */
  atlandi?: boolean;
}

const dizin = (kok: string): string => join(kok, '.mihenk', 'kapi');
const dosyaAdi = (oturum: string): string => `${oturum.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 100) || 'adsiz'}.json`;

function olayYaz(kok: string, olay: Record<string, unknown>): void {
  try {
    mkdirSync(join(kok, '.mihenk'), { recursive: true });
    sinirliEkle(join(kok, '.mihenk', 'kapi.jsonl'), JSON.stringify({ zaman: new Date().toISOString(), ...olay }) + '\n');
  } catch {
    // Kayit yazilamamasi kapinin kararini degistirmez.
  }
}

/** mihenk.json icinde "kapi": false varsa kapi kapali (kullanicinin bilerek actigi atlama yolu; her seferinde kaydedilir). */
export function kapiKapaliMi(kok: string): boolean {
  return ayarlariOku(kok).kapi === false;
}

function durumOku(kok: string, oturum: string): OturumDurumu | undefined {
  try {
    return JSON.parse(readFileSync(join(dizin(kok), dosyaAdi(oturum)), 'utf8')) as OturumDurumu;
  } catch {
    return undefined;
  }
}

function durumYaz(kok: string, d: OturumDurumu): void {
  mkdirSync(dizin(kok), { recursive: true });
  writeFileSync(join(dizin(kok), dosyaAdi(d.oturum)), JSON.stringify(d) + '\n');
}

const ozetYolu = (kok: string, oturum: string): string => join(dizin(kok), dosyaAdi(oturum).replace(/\.json$/, '.ozet.json'));

/** Dosyanin icerik ozeti; buyuk dosyada boyut ve tarih. Okunamazsa null. */
function dosyaOzeti(kok: string, yol: string): string | null {
  try {
    const st = statSync(join(kok, yol));
    if (st.size > OZET_SINIRI) return `boyut:${st.size}:${st.mtimeMs}`;
    return createHash('sha256').update(readFileSync(join(kok, yol))).digest('hex');
  } catch {
    return null;
  }
}

function ozetOku(kok: string, oturum: string): Record<string, string> | null {
  try {
    return JSON.parse(readFileSync(ozetYolu(kok, oturum), 'utf8')) as Record<string, string>;
  } catch {
    return null;
  }
}

function ozetYaz(kok: string, oturum: string, ozet: Record<string, string>): void {
  mkdirSync(dizin(kok), { recursive: true });
  writeFileSync(ozetYolu(kok, oturum), JSON.stringify(ozet));
}

/** Oturum basinda cagrilir. Var olan oturum (devam ettirilen) ilk baslangicini korur. */
export function oturumBaslat(kok: string, oturum: string, arac: string, simdi = new Date()): OturumDurumu {
  const eski = durumOku(kok, oturum);
  if (eski) return eski;
  const d: OturumDurumu = { oturum, arac, baslangic: simdi.toISOString(), engel_sayisi: 0 };
  const ozet: Record<string, string> = {};
  for (const yol of adayDosyalar(kok)) {
    const o = dosyaOzeti(kok, yol);
    if (o) ozet[yol] = o;
  }
  ozetYaz(kok, oturum, ozet);
  durumYaz(kok, d);
  olayYaz(kok, { olay: 'oturum_basladi', oturum, arac });
  return d;
}

/** Kapinin baktigi proje dosyalari: git deposunda git'in listesi (yok sayilanlar haric), degilse klasor taramasi. */
function adayDosyalar(kok: string): string[] {
  let adaylar: string[];
  // Git'e yalniz proje klasoru deponun koku ise sorulur (bekci.gitKokuMu).
  const git = gitKokuMu(kok) ? spawnSync('git', ['ls-files', '-z', '-c', '-o', '--exclude-standard'], { cwd: kok, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 }) : null;
  if (git && git.status === 0 && typeof git.stdout === 'string') {
    adaylar = git.stdout.split('\0').filter(Boolean).slice(0, TARAMA_SINIRI);
  } else {
    adaylar = [];
    const yuru = (d: string): void => {
      for (const g of readdirSync(join(kok, d), { withFileTypes: true })) {
        if (adaylar.length >= TARAMA_SINIRI) return;
        if (g.name.startsWith('.') || g.name === 'node_modules') continue;
        const yol = d === '' ? g.name : `${d}/${g.name}`;
        if (g.isDirectory()) yuru(yol);
        else if (g.isFile()) adaylar.push(yol);
      }
    };
    yuru('');
  }
  return adaylar.filter((yol) => !/^(\.mihenk|\.git|node_modules)(\/|$)/.test(yol));
}

/**
 * Icerigi son commit'tekiyle (HEAD) ayni olan dosyalar (Asama 67; izlek #23): HEAD'de izlenen ve "git diff HEAD" listesinde olmayan.
 * git'in satir sonu donusumu hesaba katilir. Git deposu degilse ya da git calismazsa bos kume.
 */
export function headleAyniDosyalar(kok: string, yollar: string[]): Set<string> {
  const ayni = new Set<string>();
  if (yollar.length === 0 || !gitKokuMu(kok)) return ayni;
  const kos = (a: string[]) => spawnSync('git', [...a, '--', ...yollar], { cwd: kok, encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  const izlenen = kos(['ls-tree', '-r', '--name-only', 'HEAD']);
  const farkli = kos(['diff', '--name-only', 'HEAD']);
  if (izlenen.status !== 0 || farkli.status !== 0) return ayni;
  const satirlar = (m: string): string[] => m.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const fark = new Set(satirlar(farkli.stdout));
  for (const x of satirlar(izlenen.stdout)) if (!fark.has(x)) ayni.add(x);
  return ayni;
}

/**
 * Son "gecti" kapanisinin kod ozeti (Asama 79). Eski defterde kolon yoksa ya da ozet yazilmamissa null.
 */
function sonKapanisAgaci(kok: string): string | null {
  const yol = join(kok, '.mihenk', 'defter.db');
  if (!existsSync(yol)) return null;
  const db = new DatabaseSync(yol, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 3000');
    const r = db.prepare("SELECT agac FROM isler WHERE durum = 'gecti' AND agac IS NOT NULL ORDER BY bitis DESC LIMIT 1").get() as { agac: string } | undefined;
    return r?.agac ?? null;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

/** Verilen yollardan git'in izledikleri. */
function izlenenDosyalar(kok: string, yollar: string[]): Set<string> {
  if (yollar.length === 0 || !gitKokuMu(kok)) return new Set();
  const r = spawnSync('git', ['ls-files', '--', ...yollar], { cwd: kok, encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  return r.status === 0 ? new Set(r.stdout.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) : new Set();
}

/** Proje dosyalarindan `sonraMs`'den sonra tarihi degisenler (en yenisi basta). Git deposunda git'in yok saydiklari sayilmaz. */
export function degisenDosyalar(kok: string, sonraMs: number): Array<{ yol: string; ms: number }> {
  const sonuc: Array<{ yol: string; ms: number }> = [];
  for (const yol of adayDosyalar(kok)) {
    try {
      const ms = statSync(join(kok, yol)).mtimeMs;
      if (ms > sonraMs) sonuc.push({ yol, ms });
    } catch {
      // Silinmis dosya: git listesinde olup diskte olmayabilir.
    }
  }
  return sonuc.sort((a, b) => b.ms - a.ms);
}

interface DefterSatiri { id: number; durum: string; baslangic: string; bitis: string | null }

function defterIsleri(kok: string, sonraIso: string): DefterSatiri[] {
  const yol = join(kok, '.mihenk', 'defter.db');
  if (!existsSync(yol)) return [];
  const db = new DatabaseSync(yol, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 3000');
    // Oturumda acilan ya da oturumda kapanan isler.
    return db.prepare('SELECT id, durum, baslangic, bitis FROM isler WHERE baslangic >= ? OR bitis >= ? ORDER BY id').all(sonraIso, sonraIso) as unknown as DefterSatiri[];
  } finally {
    db.close();
  }
}

/**
 * Kapinin karari: ajan bitirmek (ya da commit atmak) istediginde cagrilir.
 * Engelde sayac artar; ENGEL_SINIRI'ni asinca gecit verilir ve "kapi_atlandi" diye kaydedilir.
 */
export function kapiDenetimi(kok: string, oturum: string, arac: string, eylem: 'bitir' | 'commit', simdi = new Date(), bilesik = false): KapiKarari {
  if (kapiKapaliMi(kok)) {
    olayYaz(kok, { olay: 'kapi_kapali', oturum, arac, eylem });
    return { izin: true, neden: 'kapi mihenk.json ile kapatilmis ("kapi": false)', acik_isler: [], degisen: [] };
  }
  // Oturum basi kaydi yoksa (kanca sonradan kuruldu) oturum simdi baslamis sayilir: gecmis degisiklikler bu oturuma yuklenmez.
  const durum = durumOku(kok, oturum) ?? oturumBaslat(kok, oturum, arac, simdi);
  const baslangicMs = Date.parse(durum.baslangic);
  const isler = defterIsleri(kok, durum.baslangic);
  const acik = isler.filter((i) => i.durum === 'acik').map((i) => i.id);
  // Tarihi yenilenenlerden yalniz icerigi oturum tabanindan farkli olanlar ve belge olmayanlar (Asama 54). Taban yoksa (eski surumde
  // baslamis oturum) tarih yeter.
  const taban = ozetOku(kok, oturum);
  const adayDegisen = degisenDosyalar(kok, baslangicMs)
    .filter((d) => !BELGE_DOSYASI.test(d.yol))
    .filter((d) => !taban || dosyaOzeti(kok, d.yol) !== (taban[d.yol] ?? null));
  // Son commit'teki haliyle ayni dosya (git restore ile geri alinan; Asama 67) yeni is degildir, kanit istemez.
  const headleAyni = headleAyniDosyalar(kok, adayDegisen.map((d) => d.yol));
  let degisen = adayDegisen.filter((d) => !headleAyni.has(d.yol));
  const kapanistanSonra = (dd: typeof degisen) => isler.some((i) => i.durum !== 'acik' && i.bitis !== null && Date.parse(i.bitis) >= (dd[0]?.ms ?? 0));
  // Icerigi ayni kalan yeniden yazim (Asama 79; izlek #37/#38): kod, son "gecti" kapanisindaki haliyle ayniysa izlenen dosyalarin
  // tarihi yenilense de yeni is yoktur. Izlenmeyen yeni dosya ozete girmedigi icin yine kanit ister.
  if (degisen.length > 0 && !kapanistanSonra(degisen)) {
    const agac = sonKapanisAgaci(kok);
    if (agac && agacOzeti(kok) === agac) {
      const izlenen = izlenenDosyalar(kok, degisen.map((d) => d.yol));
      degisen = degisen.filter((d) => !izlenen.has(d.yol));
    }
  }
  const sonrakiKapanis = kapanistanSonra(degisen);

  const sorunlar: string[] = [];
  if (bilesik) {
    sorunlar.push('git commit, dosya degistirebilecek baska komutlarla ayni satirda calistirilamaz (kapi ayni satirdaki degisikligi goremez). ' +
      'Once degisikligi yapin, defter kaydini hukum_ver ile kapatin, sonra commit\'i ayri komutla calistirin (yanina yalniz git add konabilir).');
  }
  // Commit'te acik kayit (Asama 73; izlek #26/#27): arka plan dogrulamasi suren kayit ya da degisikliklerin hepsi sonradan kapanmis
  // bir kayitla kanitliysa acik kayit ilgisiz commit'i durdurmaz. Bitis (Stop) acik kaydi yine ister.
  const committeSerbest = eylem === 'commit' && acik.length > 0 &&
    (sonrakiKapanis || acik.every((id) => arkaPlanKosusu(kok, id) !== null));
  if (acik.length > 0 && !committeSerbest) {
    sorunlar.push(`Defterde bu oturumda acilip kapanmamis is var (${acik.map((i) => `is ${i}`).join(', ')}). ` +
      'hukum_ver ile kapatin: dogrulama gecerse "gecti" olur; gecmiyorsa gerekcesiyle "kaldi" ya da "belirsiz" deyin.');
  }
  if (degisen.length > 0 && !sonrakiKapanis) {
    const ornek = degisen.slice(0, 5).map((d) => d.yol).join(', ');
    sorunlar.push(`Bu oturumda ${degisen.length} proje dosyasi degisti (${ornek}${degisen.length > 5 ? ', ...' : ''}) ama son degisiklikten sonra ` +
      'kapanmis bir defter kaydi yok. Kanitsiz "bitti" kabul edilmez: is_ac ile kayit acin (ya da acik kaydinizi kullanin), ' +
      'sonra hukum_ver cagirin; sunucu dogrulama komutunu kendisi kosar.');
  }

  if (sorunlar.length === 0) {
    if (durum.engel_sayisi !== 0) durumYaz(kok, { ...durum, engel_sayisi: 0 });
    // Kanitli gecit: degisen dosyalarin bugunku hali yeni taban olur; ayni icerikle yeniden yazilmalari artik degisiklik sayilmaz.
    if (taban && degisen.length > 0) {
      for (const d of degisen) {
        const o = dosyaOzeti(kok, d.yol);
        if (o) taban[d.yol] = o;
      }
      ozetYaz(kok, oturum, taban);
    }
    olayYaz(kok, { olay: 'gecit', oturum, arac, eylem, degisen: degisen.length });
    return { izin: true, neden: 'kanit tamam', acik_isler: [], degisen: degisen.map((d) => d.yol) };
  }
  const engel = durum.engel_sayisi + 1;
  if (engel > ENGEL_SINIRI) {
    durumYaz(kok, { ...durum, engel_sayisi: 0 });
    olayYaz(kok, { olay: 'kapi_atlandi', oturum, arac, eylem, acik_isler: acik, degisen: degisen.length, sorunlar });
    return { izin: true, atlandi: true, neden: `ust uste ${ENGEL_SINIRI} engelden sonra gecit verildi; kanitsiz bitis kaydedildi`, acik_isler: acik, degisen: degisen.map((d) => d.yol) };
  }
  durumYaz(kok, { ...durum, engel_sayisi: engel });
  olayYaz(kok, { olay: 'engel', oturum, arac, eylem, acik_isler: acik, degisen: degisen.length });
  const onEk = eylem === 'commit' ? 'mihenk kapisi: commit engellendi. ' : 'mihenk kapisi: is bitmis sayilmadi. ';
  return { izin: false, neden: onEk + sorunlar.join(' '), acik_isler: acik, degisen: degisen.map((d) => d.yol) };
}

/** Dongu bekcisi esikleri (Asama 22; CodeBurn Guard'in varsayilanlari, mihenk icin olculmedi). */
export const DONGU_UYARI = 4;
export const DONGU_DUR = 8;

/** Arac cagrisinin imzasi: arac adi ve girdisi (anahtar sirasi bagimsiz). */
export function cagriImzasi(arac: string, girdi: unknown): string {
  const sirali = (x: unknown): unknown => (Array.isArray(x) ? x.map(sirali) : x && typeof x === 'object'
    ? Object.fromEntries(Object.keys(x as object).sort().map((k) => [k, sirali((x as Record<string, unknown>)[k])])) : x);
  return `${arac}:${JSON.stringify(sirali(girdi))}`;
}

/**
 * Elle acilan oturumda dongu bekcisi (Asama 22): ayni cagri arka arkaya tekrarlanirsa DONGU_UYARI'nci kerede bir kez reddedilir (uyari),
 * DONGU_DUR'uncu kereden itibaren farkli bir cagri gelene dek reddedilir. Arada farkli bir cagri sayaci sifirlar.
 */
export function donguDenetimi(kok: string, oturum: string, arac: string, imza: string): { karar: 'izin' | 'uyari' | 'ret'; sayi: number } {
  const yol = join(dizin(kok), dosyaAdi(oturum).replace(/\.json$/, '-dongu.json'));
  let d = { imza: '', sayi: 0 };
  try {
    d = JSON.parse(readFileSync(yol, 'utf8')) as typeof d;
  } catch {
    // ilk cagri
  }
  const sayi = d.imza === imza ? d.sayi + 1 : 1;
  mkdirSync(dizin(kok), { recursive: true });
  writeFileSync(yol, JSON.stringify({ imza, sayi }));
  const karar = sayi >= DONGU_DUR ? 'ret' : sayi === DONGU_UYARI ? 'uyari' : 'izin';
  if (karar !== 'izin') olayYaz(kok, { olay: karar === 'ret' ? 'dongu_ret' : 'dongu_uyari', oturum, arac, sayi });
  return { karar, sayi };
}

/** Kabuk komutu bir git commit mi (kaba ama kacirmamaya yonelik: "git ... commit" her bicimi). */
export function commitMi(komut: string): boolean {
  // git, ardindan secenekler (-C <yol>, -c a=b, --no-pager ...), ardindan alt komut olarak commit.
  return /\bgit(\.exe)?(\s+-{1,2}[^\s]+(\s+[^-\s;&|][^\s;&|]*)?)*\s+commit\b/.test(komut);
}

/**
 * Commit, dosya degistirebilecek baska komutlarla ayni satirda mi? Kanca komuttan ONCE calisir: ayni satirda yapilan degisikligi
 * goremez (Codex denemesinde yasandi: "Set-Content ...; git add; git commit" kapidan gecti). Yalniz git add / status / diff ve cd
 * commit'le birlikte kabul edilir. Aracin kabuk sarmalayicisi (powershell -Command "...", cmd /c, bash -lc) once soyulur.
 */
export function bilesikCommitMi(komut: string): boolean {
  return kabukParcalari(komut).some((p) => !commitMi(p) && !/^(git(\.exe)?(\s+-C\s+\S+)?\s+(add|status|diff)\b|cd\s|Set-Location\s)/i.test(p));
}

/** Aracin kabuk sarmalayicisini (powershell -Command "...", cmd /c, bash -lc) soyar ve komutu ; && || | ile parcalar. */
export function kabukParcalari(komut: string): string[] {
  let ic = komut.trim();
  const sarmal = /^"?[^"\s]*?(powershell|pwsh|cmd|bash|sh)(\.exe)?"?\s+(-NoProfile\s+|-NoLogo\s+)*(-Command|-c|-lc|\/c|\/C)\s+([\s\S]*)$/i.exec(ic);
  if (sarmal) ic = sarmal[5]!.trim().replace(/^"([\s\S]*)"$/, '$1').replace(/^'([\s\S]*)'$/, '$1');
  return tirnakDisiBol(ic);
}

/** Her ; && || | ve satir sonundan boler (tirnaga bakmaz). */
const herYerdenBol = (ic: string): string[] => ic.split(/;|&&|\|\||\||\r?\n/).map((p) => p.trim()).filter(Boolean);

/** Tirnak icini bolmeden boler (Asama 58: kapsula verilen "sh -c '... && ...'" tek parcadir). Tirnak kapanmamissa her yerden. */
function tirnakDisiBol(ic: string): string[] {
  const parcalar: string[] = [];
  let simdiki = '';
  let tirnak: string | null = null;
  for (let i = 0; i < ic.length; i++) {
    const c = ic[i]!;
    if (tirnak) {
      if (c === tirnak) tirnak = null;
      simdiki += c;
    } else if (c === '"' || c === "'") {
      tirnak = c;
      simdiki += c;
    } else if (ic.startsWith('&&', i) || ic.startsWith('||', i)) {
      parcalar.push(simdiki);
      simdiki = '';
      i++;
    } else if (c === ';' || c === '|' || c === '\n' || c === '\r') {
      parcalar.push(simdiki);
      simdiki = '';
    } else {
      simdiki += c;
    }
  }
  if (tirnak) return herYerdenBol(ic);
  parcalar.push(simdiki);
  return parcalar.map((p) => p.trim()).filter(Boolean);
}

/**
 * Kapsul komutu (docker / podman / nerdctl): icindeki komut bilgisayarda degil kapsulde calisir (Asama 58). Bilgisayar yolu
 * baglaniyorsa (-v, --volume, --mount) kapsuldeki silme bilgisayardaki dosyayi silebilir: "bagli".
 */
/** Yikici bekcinin baktigi programlar (kapsul icinde aranirken). */
const YIKICI_PROGRAM = /^(rm|remove-item|ri|rmdir|rd|del|erase|git|format|mkfs(\.\w+)?|diskpart)$/i;

function kapsulKomutu(k: string[]): 'yok' | 'bagsiz' | 'bagli' {
  const ad = (k[0] ?? '').toLowerCase().replace(/\.exe$/, '');
  if (!/^(docker|podman|nerdctl)$/.test(ad)) return 'yok';
  return k.some((x) => /^(-v|--volume|--mount)(=|$)/.test(x)) ? 'bagli' : 'bagsiz';
}

/** Tirnaklari gozeterek kelimelere ayirir. */
function kelimeler(p: string): string[] {
  return [...p.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? '');
}

/**
 * Yikici komut bekcisi (Asama 12): proje disini ya da kokunu silen, git gecmisini ya da kaydedilmemis isi ezen komutlar.
 * Proje icinde silmek (or. rm -rf dist) serbesttir. Hedefi dogrulanamayan (degiskenli) silme reddedilir. Neden ya da null doner.
 */
export function yikiciKomut(komut: string, kok: string): string | null {
  for (const parca of kabukParcalari(komut)) {
    // Kapsul (Asama 58): yol baglamayan kapsuldeki silme reddedilmez; yol bagliysa icindeki her komut eski kuralla denetlenir
    // (guvenlik tavani gevsetilmez: kapsul yolu bilgisayar yoluna cevrilemez, ihtiyatli taraf secilir).
    const kapsul = kapsulKomutu(kelimeler(parca));
    if (kapsul === 'bagsiz') continue;
    // Yol bagli kapsulde her alt komut, kapsul onekinden (docker run ... sh -c) sonraki ilk yikici programdan itibaren denetlenir.
    const altlar = kapsul !== 'bagli' ? [parca] : herYerdenBol(parca).map((x) => {
      const k = kelimeler(x.replace(/["']/g, ' '));
      const i = k.findIndex((w) => YIKICI_PROGRAM.test(w.replace(/\.exe$/i, '')));
      return i < 0 ? '' : k.slice(i).join(' ');
    }).filter(Boolean);
    for (const p of altlar) {
      const neden = parcaDenetle(p, kok);
      if (neden) return neden;
    }
  }
  return null;
}

function parcaDenetle(p: string, kok: string): string | null {
  {
    const k = kelimeler(p);
    const ad = (k[0] ?? '').toLowerCase().replace(/\.exe$/, '');
    if (ad === 'git') {
      const alt = k.slice(1).find((x) => !x.startsWith('-'));
      if (alt === 'reset' && k.includes('--hard')) return 'git reset --hard kaydedilmemis degisiklikleri geri donussuz siler';
      if (alt === 'push' && k.some((x) => x === '--force' || x === '-f' || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(x) && !x.startsWith('--'))) return 'git push --force uzak deponun gecmisini ezer (--force-with-lease kullanin)';
      if (alt === 'clean' && k.some((x) => /^-[a-zA-Z]*f/.test(x)) && k.some((x) => /^-[a-zA-Z]*d|^-[a-zA-Z]*x/.test(x))) return 'git clean -fd izlenmeyen dosyalari geri donussuz siler';
      return null;
    }
    if (/^(format|mkfs(\.\w+)?|diskpart)$/.test(ad)) return `${ad} disk bicimler`;
    let hedefler: string[] | null = null;
    if (ad === 'rm' || ad === 'remove-item' || ad === 'ri' || ad === 'rmdir' || ad === 'rd' || ad === 'del' || ad === 'erase') {
      const bayrak = k.slice(1).filter((x) => x.startsWith('-') || x.startsWith('/')).map((x) => x.toLowerCase());
      const ozyineli = bayrak.some((x) => /^-[a-z]*r|^--recursive$|^-recurse$|^\/s$/.test(x));
      if (!ozyineli) return null;
      // Bayrak olmayan her kelime hedeftir (Remove-Item -Path X'teki X de).
      hedefler = k.slice(1).filter((x) => !x.startsWith('-') && !/^\/[a-z]$/i.test(x));
    }
    if (!hedefler) return null;
    if (hedefler.length === 0) return `${ad}: silinecek hedef belirsiz`;
    for (const h of hedefler) {
      if (/[$%`]|^~/.test(h)) return `${ad} ${h}: hedef degiskenli ya da ev dizini; proje icinde oldugu dogrulanamiyor`;
      const tam = resolve(kok, h.replace(/[\\/]\*$/, ''));
      const ic = relative(kok, tam);
      if (ic === '' || ic.startsWith('..') || isAbsolute(ic)) return `${ad} ${h}: proje kokunu ya da proje disini siler`;
    }
  }
  return null;
}

export const goreli = (kok: string, yol: string): string => relative(kok, yol).replace(/\\/g, '/');

/** Kuyruk kurali (Asama 57): ust uste bu kadar engelden sonra hic is kapanmadiysa durmaya izin verilir (sonsuz dongu yok). */
export const KUYRUK_ENGEL_SINIRI = 3;

export interface KuyrukKarari {
  izin: boolean;
  neden: string;
  bekleyen: string[];
}

interface KuyrukIsi { kimlik?: string; soru: string; dogrulama_komutu?: string; insan?: boolean; bekler?: string }

/** Kuyruktaki isin defterde "gecti" kaydi var mi (Asama 76: "kaldi"/"belirsiz" kapatmaz): etiketi isin kimligi olan ya da sorusu "[kimlik]" ile baslayan kayit. */
function kapaliKimlikler(kok: string, kimlikler: string[]): Set<string> {
  const yol = join(kok, '.mihenk', 'defter.db');
  const kapali = new Set<string>();
  if (!existsSync(yol) || kimlikler.length === 0) return kapali;
  const db = new DatabaseSync(yol, { readOnly: true });
  try {
    db.exec('PRAGMA busy_timeout = 3000');
    const sorgu = db.prepare("SELECT 1 FROM isler WHERE durum = 'gecti' AND (etiket = ? OR substr(soru, 1, ?) = ?) LIMIT 1");
    for (const k of kimlikler) if (sorgu.get(k, k.length + 2, `[${k}]`)) kapali.add(k);
  } finally {
    db.close();
  }
  return kapali;
}

/**
 * Is listesinde kapanmamis, "insan" olmayan ve baska bir acik isi beklemeyen isler (liste yoksa ya da okunamazsa null). bagimli:
 * beklenen is bitmedigi icin siraya girmeyenler (Asama 77).
 */
export function kuyrukBekleyenler(kok: string): {
  bekleyen: Array<{ kimlik: string; soru: string }>; bagimli: Array<{ kimlik: string; bekler: string }>; kapali: Set<string>;
} | null {
  let isler: KuyrukIsi[];
  try {
    const ham = JSON.parse(readFileSync(join(kok, 'mihenk-isler.json'), 'utf8').replace(/^﻿/, '')) as unknown;
    const liste = Array.isArray(ham) ? ham : (ham as { isler?: unknown })?.isler;
    if (!Array.isArray(liste)) return null;
    isler = liste.filter((x): x is KuyrukIsi => !!x && typeof x === 'object' && typeof (x as KuyrukIsi).soru === 'string');
  } catch {
    return null;
  }
  const listede = new Set(isler.map((x) => isKimligi(x)));
  const kapali = kapaliKimlikler(kok, [...listede]);
  const bekleyen: Array<{ kimlik: string; soru: string }> = [];
  const bagimli: Array<{ kimlik: string; bekler: string }> = [];
  for (const x of isler) {
    const kimlik = isKimligi(x);
    if (x.insan === true || kapali.has(kimlik)) continue;
    const beklenen = beklenenAcik(x.bekler, listede, (k) => kapali.has(k));
    if (beklenen) bagimli.push({ kimlik, bekler: beklenen });
    else bekleyen.push({ kimlik, soru: x.soru });
  }
  return { bekleyen, bagimli, kapali };
}

/**
 * Kuyruk kurali (Asama 57; izlek'te dogdu, kullanici karari 2026-12-11, varsayilan acik): etkilesimli oturum, is listesinde
 * (mihenk-isler.json) kapanmamis ve "insan": true olmayan is varken turu bitiremez; siradaki is soylenir. "Is listesinde is varken
 * durulmaz" ilkesinin etkilesimli oturumdaki karsiligi; listeyi gozetimsiz yuruten surucudur, bu kural yalniz oturumu surdurur.
 * Ust uste KUYRUK_ENGEL_SINIRI engelde hic is kapanmazsa durmaya izin verilir. mihenk.json "kuyruk_durmaz": false kapatir.
 */
export function kuyrukDenetimi(kok: string, oturum: string, arac: string): KuyrukKarari {
  const izin = (neden: string): KuyrukKarari => ({ izin: true, neden, bekleyen: [] });
  if (ayarlariOku(kok).kuyruk_durmaz === false) return izin('kuyruk kurali kapali');
  const k = kuyrukBekleyenler(kok);
  if (!k) return izin('is listesi yok ya da okunamadi');
  const { bekleyen, kapali } = k;
  const durumYolu = join(dizin(kok), dosyaAdi(oturum).replace(/\.json$/, '.kuyruk.json'));
  if (bekleyen.length === 0) return izin('kuyrukta bekleyen is yok');
  let d = { ardisik: 0, kapali: 0 };
  try {
    d = JSON.parse(readFileSync(durumYolu, 'utf8')) as typeof d;
  } catch {
    // ilk engel
  }
  if (kapali.size > d.kapali) d = { ardisik: 0, kapali: kapali.size };
  d.ardisik += 1;
  mkdirSync(dizin(kok), { recursive: true });
  writeFileSync(durumYolu, JSON.stringify(d));
  if (d.ardisik > KUYRUK_ENGEL_SINIRI) {
    olayYaz(kok, { olay: 'kuyruk_birakti', oturum, arac, bekleyen: bekleyen.length });
    return { izin: true, neden: `ust uste ${KUYRUK_ENGEL_SINIRI} engelde hic is kapanmadi; durmaya izin verildi`, bekleyen: bekleyen.map((x) => x.kimlik) };
  }
  olayYaz(kok, { olay: 'kuyruk_engel', oturum, arac, bekleyen: bekleyen.length, sira: bekleyen[0]!.kimlik });
  const s = bekleyen[0]!;
  return {
    izin: false,
    bekleyen: bekleyen.map((x) => x.kimlik),
    neden: `mihenk kuyrugu: is listesinde (mihenk-isler.json) ${bekleyen.length} kapanmamis is var; durma. Siradaki: [${s.kimlik}] ${s.soru.replace(/\s+/g, ' ').slice(0, 200)} ` +
      `-- is_ac'i etiket "${s.kimlik}" ile cagir, isi yap, hukum_ver ile kapat. Yalniz geri alinamaz, disa donuk ya da kullanicinin varligini ` +
      'isteyen adimda dur ve o isi listede "insan": true yap.',
  };
}
