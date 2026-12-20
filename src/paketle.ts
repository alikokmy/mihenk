// Cevrimdisi kurulum paketi (Surum 0.4, Asama 24). Internetsiz ve yonetici izni olmayan ortam icin tek klasor / tek zip:
//   node\node.exe            tasinabilir Node.js (paketi yapan bilgisayardaki surum; ayrica Node kurulmasi gerekmez)
//   app\dist\src, app\paket   mihenk
//   app\node_modules          yalniz uretim bagimliliklari (package-lock.json'dan; npm install gerekmez)
//   Mihenk-Ac.cmd             TEK GIRIS (Asama 31): cift tiklayinca pencere acilir; proje orada secilir ya da yeni proje acilir
//   mihenk.cmd                komut satiri:   mihenk.cmd kur --hedef <proje>   (gelistirici icin)
//   Projeye-kur.cmd           proje klasorunu ustune surukle-birak (istege bagli)
//   KURULUM.txt               duz dille kurulum
// Kurulumun yazdigi ayarlar (MCP, kanca, .cmd) paketin node.exe'sini mutlak yolla cagirir: paket acildigi yerde kalmalidir.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agacKopyala, agacSil } from './agac.js';

const DEPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** package-lock.json'daki uretim paketleri (dev isaretli olmayanlar). */
export function uretimPaketleri(depo = DEPO): string[] {
  const kilit = JSON.parse(readFileSync(join(depo, 'package-lock.json'), 'utf8')) as { packages: Record<string, { dev?: boolean; devOptional?: boolean }> };
  return Object.entries(kilit.packages)
    .filter(([yol, p]) => yol.startsWith('node_modules/') && !p.dev && !p.devOptional)
    .map(([yol]) => yol);
}

export interface PaketSonucu {
  klasor: string;
  zip: string | null;
  paket_sayisi: number;
  boyut_mb: number;
}

function dizinBoyutu(d: string): number {
  let t = 0;
  const yuru = (x: string): void => {
    const s = statSync(x);
    if (s.isDirectory()) for (const g of readdirSync(x)) yuru(join(x, g));
    else t += s.size;
  };
  yuru(d);
  return t;
}

/**
 * o.opencode (Asama 49): indirilmis OpenCode klasoru (opencode.exe ve LICENSE). Verilirse pakete "opencode" klasoru olarak girer ve paketin
 * adi "mihenk-opencode-..." olur; mihenk OpenCode'u paketin yanindan bulur (Asama 47), kullanici ayrica kurmaz.
 */
export function paketle(cikis: string, o: { zip?: boolean; depo?: string; opencode?: string } = {}): PaketSonucu {
  const depo = o.depo ?? DEPO;
  const surum = (JSON.parse(readFileSync(join(depo, 'package.json'), 'utf8')) as { version: string }).version;
  const ad = `mihenk${o.opencode ? '-opencode' : ''}-${surum}-${process.platform}-${process.arch}`;
  const klasor = resolve(cikis, ad);
  agacSil(klasor);
  mkdirSync(join(klasor, 'node'), { recursive: true });

  // 1. Node.js: calisan node.exe ve lisansi.
  agacKopyala(process.execPath, join(klasor, 'node', process.platform === 'win32' ? 'node.exe' : 'node'));
  const nodeLisans = join(dirname(process.execPath), 'LICENSE');
  if (existsSync(nodeLisans)) agacKopyala(nodeLisans, join(klasor, 'node', 'LICENSE'));
  // npm (2026-12-06): Node kurulu olmayan bilgisayarda projenin "npm test"i (butun testler denetimi) ve ajanin npm komutlari icin.
  // Node kurulumunun kendi npm'i ve kisayollari; Node'un klasoru PATH'e eklendiginde (node-yolu) "npm" bulunur.
  const npmKaynak = join(dirname(process.execPath), 'node_modules', 'npm');
  if (existsSync(npmKaynak)) {
    agacKopyala(npmKaynak, join(klasor, 'node', 'node_modules', 'npm'));
    for (const k of ['npm.cmd', 'npm']) {
      const y = join(dirname(process.execPath), k);
      if (existsSync(y)) agacKopyala(y, join(klasor, 'node', k));
    }
  }

  // 2. mihenk: derlenmis kod (testler haric), yontem paketi, belgeler.
  const app = join(klasor, 'app');
  agacKopyala(join(depo, 'dist', 'src'), join(app, 'dist', 'src'));
  agacKopyala(join(depo, 'paket'), join(app, 'paket'));
  for (const b of ['README.md', 'README.en.md']) if (existsSync(join(depo, b))) agacKopyala(join(depo, b), join(app, b));
  const pj = JSON.parse(readFileSync(join(depo, 'package.json'), 'utf8')) as Record<string, unknown>;
  delete pj.devDependencies;
  delete pj.scripts;
  writeFileSync(join(app, 'package.json'), JSON.stringify(pj, null, 2) + '\n');

  // 3. Uretim bagimliliklari (npm install gerekmez; internet gerekmez).
  const paketler = uretimPaketleri(depo);
  for (const p of paketler) agacKopyala(join(depo, p), join(app, p));

  // 4. Cift tiklanan dosyalar (yonetici izni yok; paket nereye acildiysa oradan calisir).
  const nodeYolu = '"%~dp0node\\node.exe" --disable-warning=ExperimentalWarning "%~dp0app\\dist\\src\\cli.js"';
  writeFileSync(join(klasor, 'mihenk.cmd'), ['@echo off', `${nodeYolu} %*`, ''].join('\r\n'));
  // Tek giris: sunucu kucultulmus ayri bir konsolda calisir, bu dosya hemen kapanir; tarayici kapaninca sunucu kendiliginden kapanir.
  // Bekleyen surum gecisi (Asama 98) once yapilir. Parantez: gecis bu dosyayi da degistirir; cmd blogu bastan sona once okur.
  writeFileSync(join(klasor, 'Mihenk-Ac.cmd'), [
    '@echo off',
    'rem mihenk: cift tiklayin. Tarayicida mihenk penceresi acilir; projenizi orada secin ya da yeni proje acin.',
    '(',
    'if exist "%~dp0guncelleme\\arac\\gecis.js" "%~dp0guncelleme\\arac\\node.exe" "%~dp0guncelleme\\arac\\gecis.js"',
    'start "mihenk (pencereyi kapatinca kendiliginden kapanir)" /min "%~dp0node\\node.exe" --disable-warning=ExperimentalWarning "%~dp0app\\dist\\src\\cli.js" ac',
    'exit /b',
    ')',
    '',
  ].join('\r\n'));
  writeFileSync(join(klasor, 'Projeye-kur.cmd'), [
    '@echo off',
    'rem mihenk: bir projeye kurar. Proje klasorunu bu dosyanin ustune surukleyip birakin ya da cift tiklayip klasoru yazin.',
    'set "PROJE=%~1"',
    'if "%PROJE%"=="" set /p "PROJE=Proje klasorunu yazin (ya da bu pencereye surukleyip birakin), sonra Enter: "',
    'set "PROJE=%PROJE:"=%"',
    'if not exist "%PROJE%\\" ( echo Klasor bulunamadi: %PROJE% & pause & exit /b 1 )',
    `${nodeYolu} kur --hedef "%PROJE%"`,
    'echo.',
    'echo Kurulum bitti. Proje klasorundeki mihenk-pencere.cmd ile pencereyi acabilirsiniz.',
    'pause',
    '',
  ].join('\r\n'));
  if (o.opencode) agacKopyala(o.opencode, join(klasor, 'opencode'));
  writeFileSync(join(klasor, 'KURULUM.txt'), [
    `mihenk ${surum}`,
    '',
    'Bu klasorde mihenk icin gereken her sey var (Node.js dahil). Internet, kurulum programi ve yonetici izni gerekmez.',
    ...(o.opencode ? ['Ucretsiz yapay zeka araci OpenCode da bu pakette (opencode klasoru, MIT lisansi): hesap ya da abonelik gerekmez.'] : []),
    '',
    '1. Bu klasoru kalici bir yere tasiyin (or. Belgeler\\mihenk) ve sonra yerini degistirmeyin.',
    '2. "Mihenk-Ac.cmd" dosyasina cift tiklayin. Tarayicinizda mihenk penceresi acilir.',
    '3. Pencerede projenizi secin ya da fikriniz icin yeni bir proje acin. Isleri orada yazar, orada takip edersiniz.',
    '   Bir dahaki sefere kolay acmak icin pencerede "Masaustune kisayol koy" dugmesine basabilirsiniz.',
    '',
    'Yeni surum cikinca mihenk onu kendisi indirir ve pencere kapaliyken kurar; onceki surum yedekte kalir. Pencerenin altindaki',
    '"Yeni surumu kendiliginden kur" kutusundan kapatabilirsiniz.',
    '',
    'Tarayici penceresini kapatinca mihenk birkac dakika icinde kendiliginden kapanir (is listesi calisiyorsa bitmesini bekler).',
    '',
    'OpenCode ve yerel model (Qwen, DeepSeek): kurulum projedeki opencode.json dosyasina yalniz "mihenk" kaydini ekler;',
    'sizin saglayici (provider) ve model ayarlariniza dokunmaz. Ayrinti: app\\README.md, "Internetsiz ortam ve yerel model".',
    '',
    'Kaldirmak: penceredeki Proje sekmesinde "Kaldir" (ya da proje klasorunde "mihenk-kaldir.cmd"). Bu klasoru silmek mihenk\'i',
    'bilgisayardan kaldirir; son projeler listesi %LOCALAPPDATA%\\mihenk klasorundedir.',
    '',
  ].join('\r\n'));

  // 5. Tek zip (Windows 10+ tar.exe; yonetici izni gerekmez).
  let zip: string | null = null;
  if (o.zip !== false) {
    zip = `${klasor}.zip`;
    agacSil(zip);
    // Windows'un kendi tar.exe'si (bsdtar) tam yoluyla: PATH'te Git'in GNU tar'i varsa -a ile zip uretmez (2026-11-21, Git Bash'te goruldu).
    const tar = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
    const r = spawnSync(tar, ['-a', '-c', '-f', zip, '-C', resolve(cikis), ad], { encoding: 'utf8', windowsHide: true });
    if (r.status !== 0) zip = null;
  }
  return { klasor, zip, paket_sayisi: paketler.length, boyut_mb: Math.round(dizinBoyutu(klasor) / 1048576) };
}
