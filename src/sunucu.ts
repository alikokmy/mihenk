// MCP yuzeyi: bes arac. Kurallar burada degil defter.ts'tedir; bu dosya yalniz cevirir ve donusu sinirlar.
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLIENT_INFO_META_KEY, McpServer, type CallToolResult, type ServerContext } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { Defter } from './defter.js';
import { Ret } from './hata.js';
import { jsonKisalt, kisalt } from './sinir.js';
import { kuyrukBekleyenler } from './kapi.js';
import { arkaPlanKosusu, arkaPlandaBaslat } from './arka-plan.js';

export const SURUM = '0.1.0';
/** Her arac donusunun ust siniri (karakter). Fazlasi dosyaya yazilir, donuste ozet ve yol kalir (Ilke 2). */
export const DONUS_SINIRI = 4000;
/** Uzun dogrulamada ilerleme bildirimi araligi (Asama 81; izlek). Istemcinin bosta zaman asimi (Claude Code: 1800 sn) bundan cok uzun. */
export const ILERLEME_ARALIGI_MS = 30_000;

/**
 * Dogrulama surerken istemciye ilerleme bildirimi gonderir (Asama 81; izlek): istemci ilerleme isterse (progressToken) baslangicta ve
 * her ILERLEME_ARALIGI_MS'de bir bildirim gider; istemcinin "yanit ya da ilerleme yok" zaman asimi sunucunun zaman asimiyla yarismaz.
 */
async function ilerlemeyle<T>(ctx: ServerContext, is: Promise<T>, ileti: string): Promise<T> {
  const belirtec = ctx.mcpReq._meta?.progressToken;
  if (belirtec === undefined) return is;
  const bas = Date.now();
  let sira = 0;
  const gonder = (): void => {
    sira += 1;
    const sn = Math.round((Date.now() - bas) / 1000);
    ctx.mcpReq.notify({ method: 'notifications/progress', params: { progressToken: belirtec, progress: sira, message: `${ileti}: ${sn} sn` } }).catch(() => undefined);
  };
  gonder();
  const zamanlayici = setInterval(gonder, ILERLEME_ARALIGI_MS);
  try {
    return await is;
  } finally {
    clearInterval(zamanlayici);
  }
}

const KULLANIM = [
  'mihenk defteri: yapilan isin kaydi ve kaniti burada tutulur.',
  'Sira: (1) ise baslamadan once is_ac ile kayit ac; (2) calis, gerekirse kanit_ekle ve karar_yaz; (3) bitince hukum_ver cagir.',
  'hukum_ver dogrulama komutunu SUNUCUDA kosar: is ancak komut 0 ile cikarsa "gecti" diye kapanir. "Testler gecti" demek isi kapatmaz.',
  'Dogrulama kalirsa is acik kalir: duzelt ve hukum_ver\'i yeniden cagir.',
].join('\n');

/**
 * Kodun damgasi (Asama 65; izlek): mihenk'in derlenmis dosyalarinin en yeni degisiklik zamani. Sunucu acilista damgayi tutar; mihenk
 * yeniden derlenir ya da guncellenirse calisan sunucu eski kodla surer (kancalar her cagrida yeni surec oldugu icin yeni kodu kullanir).
 */
export function kodDamgasi(dizin: string): number {
  try {
    return Math.max(0, ...readdirSync(dizin).filter((d) => d.endsWith('.js')).map((d) => statSync(join(dizin, d)).mtimeMs));
  } catch {
    return 0;
  }
}

export const SURUM_UYARISI = 'mihenk bu oturum acildiktan sonra guncellendi ya da yeniden derlendi; defter sunucusu eski kodla calisiyor. Yeni kurallarin gecmesi icin oturumu kapatip yeniden acin.';

export function sunucuKur(defter: Defter, kodDizini = dirname(fileURLToPath(import.meta.url))): McpServer {
  const acilisDamgasi = kodDamgasi(kodDizini);
  const sunucu = new McpServer({ name: 'mihenk-defter', version: SURUM }, { instructions: KULLANIM });

  const donus = (arac: string, veri: unknown, hata = false): CallToolResult => {
    let metin = typeof veri === 'string' ? veri : JSON.stringify(veri, null, 1);
    if (metin.length > DONUS_SINIRI) {
      const goreli = `.mihenk/ciktilar/donus-${arac}-${Date.now()}-${process.pid}.txt`;
      let yazildi = true;
      try {
        writeFileSync(join(defter.kok, goreli), metin);
      } catch {
        yazildi = false;
      }
      if (veri && typeof veri === 'object' && !Array.isArray(veri)) {
        // JSON donusu JSON kalir (Asama 80; izlek): programla okuyan istemci json.loads ile okur.
        metin = jsonKisalt(veri as Record<string, unknown>, DONUS_SINIRI, {
          kisaltildi: true, tam_uzunluk: metin.length, tam_metin: yazildi ? goreli : null,
          not: 'Donus siniri asildi: uzun yazilar ve diziler (son ogeler kalir) kisaltildi. Tam JSON tam_metin dosyasinda.',
        });
      } else {
        const not = yazildi
          ? `[mihenk: donus ${metin.length} karakterdi, kisaltildi. Tam metin: ${goreli}]`
          : `[mihenk: donus ${metin.length} karakterdi, kisaltildi; tam metin dosyaya yazilamadi]`;
        metin = `${kisalt(metin, DONUS_SINIRI - not.length - 1).metin}\n${not}`;
      }
    }
    return { content: [{ type: 'text', text: metin }], ...(hata ? { isError: true } : {}) };
  };

  const calistir = async (arac: string, ctx: ServerContext, f: () => unknown): Promise<CallToolResult> => {
    istemci(ctx); // ilk cagrida baglanti olayi loga yazilir
    try {
      // Defter kapatma anahtari (Asama 60): projenin kendi betiklerinin baslattigi yardimci ajanlar (belge yazan, simulasyon) defteri
      // kendiliginden kullanmasin diye alt surece MIHENK_DEFTER=kapali verilir. Okuma (rapor) serbest.
      if (process.env.MIHENK_DEFTER === 'kapali' && arac !== 'rapor') {
        throw new Ret('DEFTER_KAPALI', 'Bu oturumda mihenk defteri kapali (MIHENK_DEFTER=kapali): is kaydi acilmaz ve kapatilmaz. Isinizi kayitsiz yapin.');
      }
      const sonuc = await f();
      // Surum etkinligi (Asama 65): kod diskte degistiyse her donus uyari tasir.
      if (kodDamgasi(kodDizini) > acilisDamgasi && sonuc && typeof sonuc === 'object' && !Array.isArray(sonuc)) {
        return donus(arac, { mihenk_uyarisi: SURUM_UYARISI, ...(sonuc as Record<string, unknown>) });
      }
      return donus(arac, sonuc);
    } catch (e) {
      if (e instanceof Ret) return donus(arac, `RET [${e.kod}]: ${e.message}`, true);
      return donus(arac, `HATA: ${e instanceof Error ? e.message : String(e)}`, true);
    }
  };

  // Istemci kimligi iki yoldan gelir. Yeni cag (2026-07-28): her istegin zarfinda. Eski cag: el sikismada.
  // Kok neden (2026-11-20): yalniz ikincisi okundugu icin Antigravity'nin actigi iste istemci alani bos kalmisti.
  const gorulen = new Set<string>();
  function istemci(ctx?: ServerContext): string | undefined {
    const zarf = (ctx?.mcpReq.envelope as Record<string, unknown> | undefined)?.[CLIENT_INFO_META_KEY] as
      | { name?: string; version?: string }
      | undefined;
    const k = zarf?.name ? zarf : sunucu.server.getClientVersion();
    if (!k?.name) return undefined;
    const ad = `${k.name} ${k.version ?? ''}`.trim();
    if (!gorulen.has(ad)) {
      gorulen.add(ad);
      defter.baglantiKaydet(ad);
    }
    return ad;
  }

  sunucu.server.oninitialized = () => void istemci();

  sunucu.registerTool(
    'is_ac',
    {
      title: 'Is kaydi ac',
      description:
        'Ise BASLAMADAN once cagrilir; kayit acilmadan is baslamaz. Kisa bir kayit acar: ne soruluyor, ne bekleniyor, yanlissa ne gorulur ve ' +
        'isin bittigini hangi komut gosterir. Donen is_id oteki araclarda kullanilir. Kayit sonradan degistirilemez.',
      inputSchema: z.object({
        tur: z.string().describe('Is turu, kisa etiket: hata_duzeltme, ozellik, yeniden_duzenleme, test, belge, arastirma, yapilandirma gibi'),
        soru: z.string().describe('Yapilacak is ya da yanitlanacak soru (en fazla 1000 karakter)'),
        beklenti: z.string().describe('Is dogru yapilinca ne gorulecek'),
        yanlissa: z.string().describe('Yaklasim yanlissa ne gorulur (yanlislama olcutu)'),
        dogrulama_komutu: z
          .string()
          .optional()
          .describe(
            'Isin bittigini gosteren tek komut (hukum vitesinde zorunlu), or. "npm test" ya da "pytest -q tests/test_x.py". Proje kokunde, kabuksuz kosar: ' +
              '&&, |, >, $ gibi kabuk karakterleri ve izin listesi disindaki programlar reddedilir.',
          ),
        ajan: z.string().describe('Isi yuruten ajan araci, or. claude-code, codex, gemini-cli'),
        model: z.string().describe('Kullanilan model kimligi'),
        zaman_asimi_sn: z.number().int().optional().describe('Dogrulama komutunun zaman asimi, saniye (varsayilan 120)'),
        bilgi_komutu: z.string().optional().describe('Istege bagli bilgi denetimi (bicim, lint): kalirsa is yine gecer ama kayda not duser.'),
        vites: z.enum(['kesif', 'hukum']).optional().describe('hukum (varsayilan): tam yontem, dogrulama komutu zorunlu. kesif: hafif kayit (soru, beklenti, yanlissa); komut istege bagli; komutsuz kesif "gecti" diye kapanmaz ve oneride basari sayilmaz.'),
        aile: z.string().optional().describe('Is ailesi adi: birbirine bagli isler (ayni kok neden, birbirini gerektiren parcalar) tek aile olarak birlikte yapilir. Verilirse bolme_plani zorunlu.'),
        bolme_plani: z.string().optional().describe('Aile isi icin: sonuc kotu cikarsa aileyi hangi iki parcaya bolersiniz.'),
        esdeger: z.boolean().optional().describe('Yeniden duzenleme / hizlandirma (davranis degismemeli): true ise hukum dogrulamayi is acilirkenki kodda da kosar; sure ve yol suzulmus ciktilar ayni degilse is "gecti" olmaz.'),
        beklenti_degisikligi: z.boolean().optional().describe('Is yalniz test beklentisini degistiriyorsa (davranis degil) true: degisen testin eski kodda da gecmesi beklenen sonuc sayilir, kalirsa kusku yazilir.'),
        ust_is: z.number().int().optional().describe('Bu isi doguran ust isin is_id numarasi: baska bir ajanin size verdigi isin kaydini aciyorsaniz onu yazin (alt ajan, ucretsiz ajan).'),
        etiket: z.string().optional().describe('Is listesindeki (mihenk-isler.json) isin kimligi; liste isini yapiyorsaniz verin. Kapi isi bununla kapanmis sayar.'),
        zorluk: z.enum(['kolay', 'orta', 'zor']).optional().describe('Isin zorlugu, durust tahmin: kolay, orta ya da zor. Oneri hesabi ajanlari ayni zorluk karisiminda karsilastirir.'),
      }),
    },
    (g, ctx) =>
      calistir('is_ac', ctx, async () => {
        const kimlik = istemci(ctx);
        // Kuyruk eslesmesi (Asama 62; izlek #19): etiketsiz kayit, listede bekleyen bir isin sorusuyla ayniysa (ya da "[kimlik]" ile
        // basliyorsa) o isin kimligini alir; eslesmiyorsa ve listede bekleyen is varsa yanit uyari tasir.
        let etiket = g.etiket;
        let kuyrukUyarisi: string | undefined;
        if (!etiket) {
          const k = kuyrukBekleyenler(defter.kok);
          if (k && k.bekleyen.length > 0) {
            const soru = g.soru.trim();
            const es = k.bekleyen.find((x) => x.soru.trim() === soru || soru.startsWith(`[${x.kimlik}]`));
            if (es) etiket = es.kimlik;
            else kuyrukUyarisi = `Bu kayit is listesindeki (mihenk-isler.json) hicbir isle eslesmedi; listede ${k.bekleyen.length} bekleyen is var (siradaki: [${k.bekleyen[0]!.kimlik}]). Liste isini yapiyorsaniz kaydi etiket ile acin, yoksa liste isi kapanmis sayilmaz.`;
          }
        }
        const is = defter.isAc({ ...g, ...(etiket ? { etiket } : {}), ...(kimlik ? { istemci: kimlik } : {}) });
        // Bos kanit bekcisi: ajan dosyaya dokunmadan once dogrulama bir kez kosulur (yanit bu bitince doner).
        const b = await defter.baslangicDogrula(is.id);
        return {
          is_id: is.id, durum: is.durum, dogrulama_komutu: is.dogrulama_komutu, zaman_asimi_sn: is.zaman_asimi_sn,
          ...(b.kosuldu ? { baslangic_dogrulamasi: b.gecti ? 'GECTI (is baslamadan): bu komut yapacaginiz degisikligi olcmuyor olabilir; daha iyi bir dogrulama icin isi kaldi diye kapatip yeni kayit acin' : 'kaldi (beklenen)' } : {}),
          ...(etiket && !g.etiket ? { etiket } : {}),
          ...(kuyrukUyarisi ? { kuyruk_uyarisi: kuyrukUyarisi } : {}),
          mesaj: `Kayit acildi. Is bitince hukum_ver(is_id=${is.id}) cagirin; dogrulamayi sunucu kosar.` +
            (is.baslangic_kod ? ' Kod bu kayittan once degismis: hukumden once istekteki her kurali sinayan bir test oldugunu denetleyin, eksigi ekleyin.' : ''),
        };
      }),
  );

  sunucu.registerTool(
    'kanit_ekle',
    {
      title: 'Kanit / not ekle',
      description:
        'Acik bir ise ajanin notunu ekler (gozlem, olcum, ara sonuc). Bu bir BEYANDIR: kayda "ajan" kaynagiyla girer ve hukmu etkilemez. ' +
        'Isi kapatan tek sey hukum_ver\'in kostugu dogrulamadir. SUPHELI kapanan ise bir kez kusku yaniti da yazilir.',
      inputSchema: z.object({
        is_id: z.number().int().describe('is_ac\'in dondurdugu numara'),
        icerik: z.string().describe('Not (en fazla 4000 karakter)'),
      }),
    },
    (g, ctx) => calistir('kanit_ekle', ctx, () => defter.kanitEkle(g)),
  );

  sunucu.registerTool(
    'karar_yaz',
    {
      title: 'Karar notu yaz',
      description:
        'Karar gereken yerde durmak yerine onerilen secenegi uygula ve karari buraya yaz: secenekler, secilen ve en guclu karsi gorus. ' +
        'Kullanici sonradan okuyup veto edebilir.',
      inputSchema: z.object({
        is_id: z.number().int().describe('is_ac\'in dondurdugu numara'),
        konu: z.string().describe('Neye karar verildi'),
        secenekler: z.array(z.string()).describe('Degerlendirilen secenekler (en az iki)'),
        secilen: z.string().describe('Uygulanan secenek'),
        karsi_gorus: z.string().describe('Secilene karsi en guclu gorus'),
        kisit_ekler: z.boolean().optional().describe('Eski bicim: true = kisit "gecici".'),
        kisit: z.enum(['gecici', 'kalici', 'gevsetir']).optional().describe('Karar sira, on kosul ya da yeni basamak ekliyorsa "gecici" ya da "kalici" (kalici: kalkma_kosulu zorunlu); bir kisiti kaldiriyorsa "gevsetir".'),
        kalkma_kosulu: z.string().optional().describe('Kalici kisit icin: hangi olcum ya da gozlem onu gereksiz kilar.'),
        gevsettigi: z.number().int().optional().describe('kisit "gevsetir" ise kaldirilan kisit kararinin numarasi.'),
      }),
    },
    (g, ctx) => calistir('karar_yaz', ctx, () => defter.kararYaz(g)),
  );

  sunucu.registerTool(
    'hukum_ver',
    {
      title: 'Hukum ver (dogrulamayi sunucu kosar)',
      description:
        'Is bittiginde cagrilir. Kayittaki dogrulama komutunu sunucu kosar; cikis kodu, sure ve cikti ozeti deftere yazilir. ' +
        'Komut 0 ile cikarsa is "gecti" diye kapanir; cikmazsa is ACIK KALIR, duzeltip yeniden cagirin. ' +
        'Vazgecilen is icin hukum="kaldi", dogrulamanin isi olcmedigi durumda hukum="belirsiz" verin; ikisi de gerekce ister.',
      inputSchema: z.object({
        is_id: z.number().int().describe('is_ac\'in dondurdugu numara'),
        hukum: z.string().optional().describe('gecti (varsayilan), kaldi ya da belirsiz'),
        gerekce: z.string().optional().describe('kaldi ve belirsiz icin zorunlu: neden'),
        kos: z.boolean().optional().describe('false: kaldi/belirsiz dogrulama kosmadan, yalniz gerekceyle kapanir (uzun dogrulamada vazgecis). Once en az bir sunucu kosusu gerekir; hic kosu yoksa KOSU_YOK ile reddedilir'),
        arka_plan: z.boolean().optional().describe('Uzun dogrulama icin: true ise komut ayri bir surecte kosar, cagri hemen doner; is sonuc yazilana kadar acik kalir. Sonuca rapor(is_id) ile bakin.'),
      }),
    },
    (g, ctx) =>
      calistir('hukum_ver', ctx, async () => {
        // Arka plan (Asama 71): dogrulama ayri surecte; ayni is icin suren kosu varken ikinci hukum verilmez.
        const suren = arkaPlanKosusu(defter.kok, g.is_id);
        if (suren) throw new Ret('ARKA_PLAN_SURUYOR', `is ${g.is_id} icin arka plan dogrulamasi ${suren.baslangic} tarihinden beri suruyor; bitince sonuc deftere yazilir. rapor(is_id=${g.is_id}) ile bakin.`);
        if (g.arka_plan === true && (g.hukum === undefined || g.hukum === 'gecti')) {
          defter.rapor({ is_id: g.is_id }); // kayit var mi
          const k = arkaPlandaBaslat(defter.kok, g.is_id);
          return { mesaj: `Dogrulama arka planda basladi (surec ${k.pid}). Is sonuc yazilana kadar acik; rapor(is_id=${g.is_id}) ile bakin.`, is_id: g.is_id, durum: 'acik', arka_plan: k };
        }
        const h = await ilerlemeyle(ctx, defter.hukumVer({
          is_id: g.is_id,
          ...(g.hukum === undefined ? {} : { hukum: g.hukum as never }),
          ...(g.gerekce === undefined ? {} : { gerekce: g.gerekce }),
          ...(g.kos === undefined ? {} : { kos: g.kos }),
        }), `is ${g.is_id} dogrulamasi suruyor`);
        // mesaj basta: donus kesilirse bile ajan once sonucu okur.
        const { mesaj, ...gerisi } = h;
        return { mesaj, ...gerisi };
      }),
  );

  sunucu.registerTool(
    'rapor',
    {
      title: 'Defter raporu',
      description:
        'Defterin durumunu doner. is_id verilirse o isin kaydi, kanitlari ve kararlari; verilmezse durum sayilari ve son isler listesi. ' +
        'Oturum basinda acik isleri gormek icin durum="acik" ile cagirin.',
      inputSchema: z.object({
        is_id: z.number().int().optional().describe('Tek isin ayrintisi icin'),
        durum: z.string().optional().describe('Liste suzgeci: acik, gecti, kaldi, belirsiz'),
        sinir: z.number().int().optional().describe('Listelenecek en fazla is (varsayilan 20, en fazla 100)'),
      }),
    },
    (g, ctx) =>
      calistir('rapor', ctx, () => {
        const r = defter.rapor({
          ...(g.is_id === undefined ? {} : { is_id: g.is_id }),
          ...(g.durum === undefined ? {} : { durum: g.durum as never }),
          ...(g.sinir === undefined ? {} : { sinir: g.sinir }),
        });
        // Arka plan dogrulamasi suruyorsa (Asama 71) tek isin raporu bunu soyler.
        const k = g.is_id === undefined ? null : arkaPlanKosusu(defter.kok, g.is_id);
        return k ? { arka_plan_suruyor: k, ...r } : r;
      }),
  );

  return sunucu;
}
