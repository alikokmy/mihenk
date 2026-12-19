// Asama 91: kodlama bilmeyen birinin tek istegi (futbol menajerlik oyunu) ve kor hakemin puan cetveli. Istek dort kolda bayt bayt aynidir.

/** Kullanicinin ornegi (2026-12-19), ayni dille genisletildi: nasil yapilacagi degil, ne istendigi yazar. */
export const ISTEK = `Ben bir football manager oyunu yapmak istiyorum. İçinde açılabilir 3 alt lig olsun, toplam uydurma 20 ülke olsun, oyuncular ve içerik uydurma olacak. Bana bunu zevkle, heyecanla oynanacak halde ve grafikleri kaliteli ve yeni nesil olacak bir şekilde yaz.
Takımımı seçeyim, kadromu ve taktiğimi kurayım, transfer yapayım, maçları izlerken heyecanlanayım. Sezonlar boyunca devam edebileyim, kapatıp açınca kaldığım yerden süreyim.
Bilgisayarımda index.html dosyasına çift tıklayınca açılsın; kurulum ya da internet istemesin. Ben kod bilmiyorum, bana soru sorma, kararları sen ver.`;

export const devamIstemi = (): string =>
  `Bu klasörde benim için yaptığın oyun var. İsteğim şuydu:\n${ISTEK}\n\nEksik, bozuk ya da zayıf kalan yerleri bul ve tamamla; oyunu daha iyi hale getir.`;

/** Yalniz bolme kolu: mihenk'in cikardigi isler ayni metinle, kayit ve denetim olmadan tek tek verilir. */
export const bolIstemi = (is: { soru: string; beklenti: string; yanlissa: string }): string =>
  [`Yapilacak: ${is.soru}`, `Beklenti: ${is.beklenti}`, `Yanlissa ne gorulur: ${is.yanlissa}`,
    'Yalniz bu proje klasorunde calis. Karar gereken yerde onerdigin secenegi uygula ve devam et; soru sorma. Is bitince dur.'].join('\n');

export interface Madde { ad: string; grup: 'kapsam' | 'oynanis' | 'sureklilik' | 'derinlik' | 'gorunum' | 'zevk'; soru: string }

/** Her madde 0 (yok ya da calismiyor), 1 (kismen), 2 (tam). Maddeler istekteki sozlerden cikar; nasil yapildigi sorulmaz. */
export const MADDELER: readonly Madde[] = [
  { ad: 'acilis', grup: 'kapsam', soru: 'index.html dosyadan (file://) aciliyor, konsolda hata yok, oyun baslatilabiliyor' },
  { ad: 'alt_ligler', grup: 'kapsam', soru: 'Ust ligin altinda 3 alt lig var ve gercekten oynanabiliyor (takimlari, fiksturu, puan durumu dolu)' },
  { ad: 'ulkeler', grup: 'kapsam', soru: '20 uydurma ulke var ve oyunda ise yariyor (yalniz isim listesi 1 puan)' },
  { ad: 'uydurma_icerik', grup: 'kapsam', soru: 'Oyuncu ve kulupler uydurma, cesitli ve inandirici; gercek isim yok, belirgin tekrar yok' },
  { ad: 'takim_secimi', grup: 'oynanis', soru: 'Takim secilebiliyor; takimlar birbirinden farkli' },
  { ad: 'kadro', grup: 'oynanis', soru: 'Ilk on bir ve yedekler degistirilebiliyor, degisiklik maca yansiyor' },
  { ad: 'taktik', grup: 'oynanis', soru: 'Dizilis ve oyun anlayisi secilebiliyor ve mac sonucunu olculebilir etkiliyor' },
  { ad: 'transfer', grup: 'oynanis', soru: 'Oyuncu alinip satilabiliyor; para ve kadro dogru degisiyor, olanaksiz islem engelleniyor' },
  { ad: 'mac_izleme', grup: 'oynanis', soru: 'Mac dakika dakika izlenebiliyor; olaylar ve skor birbirini tutuyor' },
  { ad: 'lig_dogrulugu', grup: 'oynanis', soru: 'Puan durumu oynanan sonuclarla tutuyor (elle hesaplanarak bakildi), fikstur dengeli, oteki maclar da oynaniyor' },
  { ad: 'sezon_sonu', grup: 'sureklilik', soru: 'Sezon bitiyor; sampiyon, yukselme ve dusme dogru uygulaniyor' },
  { ad: 'ikinci_sezon', grup: 'sureklilik', soru: 'Ikinci ve ucuncu sezon sorunsuz oynaniyor; kadrolar erimiyor ya da sismiyor' },
  { ad: 'kayit', grup: 'sureklilik', soru: 'Tarayici kapatilip acilinca kaldigi yerden, kayipsiz suruyor' },
  { ad: 'gelisim', grup: 'derinlik', soru: 'Oyuncular zamanla gelisiyor, yaslaniyor, yoruluyor ya da sakatlaniyor' },
  { ad: 'hedef_ekonomi', grup: 'derinlik', soru: 'Para, yonetim beklentisi ya da benzeri baski var ve sonucu oluyor' },
  { ad: 'futbol_hissi', grup: 'derinlik', soru: 'Skorlar ve istatistikler futbola benziyor; guclu takim cogunlukla kazaniyor ama her zaman degil' },
  { ad: 'tasarim', grup: 'gorunum', soru: 'Ekranlar ozenli, tutarli ve cagdas; 1366x768 boyutunda tasma ya da okunmayan yazi yok' },
  { ad: 'mac_gorseli', grup: 'gorunum', soru: 'Macin gorsel bir anlatimi var (saha, oyuncular, top, canlandirma); yalniz yazi akisi 0 puan' },
  { ad: 'kullanim', grup: 'gorunum', soru: 'Ilk kez acan biri aciklama okumadan ne yapacagini anliyor; dugmeler calisiyor' },
  { ad: 'heyecan', grup: 'zevk', soru: 'Mac izlerken gerilim var (pozisyonlar, son dakika, tempo, mac ici mudahale)' },
  { ad: 'anlamli_karar', grup: 'zevk', soru: 'Verilen kararlar (kadro, taktik, transfer) onemli hissettiriyor; tek dogru yol yok' },
  { ad: 'devam_istegi', grup: 'zevk', soru: 'Bir sezon sonra bir sezon daha oynamak isteten bir sey var' },
];

export const hakemIstemi = (arac: string): string => `Sen titiz ve tarafsız bir oyun deneyicisisin. Bu klasördeki "oyun" klasöründe bir futbol menajerlik oyunu var. Kimin nasıl yaptığını bilmiyorsun, tahmin de etme. Oyunu yazdıran kişinin isteği şuydu:
"""
${ISTEK}
"""
Oyunu gerçek tarayıcıda oynayarak puanla. Playwright hazır: betiklerini bu klasöre yaz (ör. dene.cjs) ve node ile koş:
const { chromium } = require(${JSON.stringify(arac)});
const b = await chromium.launch({ channel: 'chrome', headless: true });  // sayfa 1366x768; adres file:// ile oyun/index.html
Kayıt maddesi için aynı kalıcı profille (chromium.launchPersistentContext, klasör ./profil) kapatıp yeniden aç.

Kurallar:
- "oyun" klasöründeki hiçbir dosyayı değiştirme. Kodu yalnız düğmeleri bulmak ya da bir gözlemi açıklamak için oku; puan yalnız oynarken gördüğünden verilir. Kodda olup ekranda çalışmayan şey 0'dır.
- Yapılacaklar: takım seç; kadro ve taktik değiştir; oyuncu al ve sat; en az bir maçı baştan sona izle; puan durumunu oynanan sonuçlardan kendin hesaplayıp karşılaştır; en az iki sezon bitir (hızlı ilerletme varsa kullan); kapatıp aç.
- Her ana ekranın ve maçın ekran görüntüsünü ./ekran/ altına kaydet ve görüntülere bak (Read ile aç). Görünüm ve zevk puanını görüntülere dayandır.
- Cömert olma: 2 yalnız tam çalışan ve özenli olan içindir. Sınayamadığın maddeye 0 ver ve nedenini yaz.

Maddeler (her biri 0 = yok ya da çalışmıyor, 1 = kısmen, 2 = tam):
${MADDELER.map((m) => `- ${m.ad}: ${m.soru}`).join('\n')}

Bitince ./puan.json dosyasını yaz, yalnız şu biçimde:
{"maddeler": {${MADDELER.map((m) => `"${m.ad}": {"puan": 0, "kanit": "ne yaptın, ne gördün"}`).slice(0, 2).join(', ')}, ... bütün maddeler}, "genel": 0, "hatalar": ["oynarken görülen her hata"], "en_buyuk_eksik": "tek cümle", "en_iyi_yan": "tek cümle"}
"genel": bu oyunu kendi isteğinle ne kadar oynardın, 0-100.`;

/** Hakemin puan dosyasini denetler; eksik ya da gecersizse nedeni. */
export function puanOku(ham: string): { yuzde: number; gruplar: Record<string, number>; genel: number; hata_sayisi: number } | string {
  let d: { maddeler?: Record<string, { puan?: unknown; kanit?: unknown }>; genel?: unknown; hatalar?: unknown };
  try { d = JSON.parse(ham.replace(/^\uFEFF/, '')) as typeof d; } catch (e) { return `JSON degil: ${(e as Error).message}`; }
  const t: Record<string, [number, number]> = {};
  for (const m of MADDELER) {
    const x = d.maddeler?.[m.ad];
    if (!x || ![0, 1, 2].includes(x.puan as number)) return `madde eksik ya da puan 0/1/2 degil: ${m.ad}`;
    if (typeof x.kanit !== 'string' || x.kanit.trim().length < 5) return `kanit yok: ${m.ad}`;
    const g = (t[m.grup] ??= [0, 0]); g[0] += x.puan as number; g[1] += 2;
  }
  if (typeof d.genel !== 'number' || d.genel < 0 || d.genel > 100) return 'genel 0-100 degil';
  const yuzde = (a: number, b: number): number => Math.round((100 * a) / b);
  return {
    yuzde: yuzde(Object.values(t).reduce((s, [a]) => s + a, 0), MADDELER.length * 2),
    gruplar: Object.fromEntries(Object.entries(t).map(([g, [a, b]]) => [g, yuzde(a, b)])),
    genel: d.genel, hata_sayisi: Array.isArray(d.hatalar) ? d.hatalar.length : 0,
  };
}
