// Sabitler de kuraldir (Asama 55; metamorfik YD-75 / YD-76, kullanici onayi 2026-12-10). Koddaki her sayisal ust duzey sabit burada
// turu, sebebi, varsaydigi baglam ve yeniden sinama tetigiyle durur. Denetimi test/sabit.test.ts: kayitta olmayan ya da degeri
// kayittan farkli sabit testi kirmiziya dusurur (degeri degistiren gerekcesine de bakar).
// Turler:
//   guvenlik  - guvenlik tavani: yeniden sinamayla gevsetilmez; yalniz kullanici karariyla degisir;
//   olcum     - olcumle kuruldu: yeni olcumle guncellenir;
//   varsayim  - olculmedi (tahmin ya da baska aracin varsayilani): tetik gelince olculur;
//   bicim     - sinir degil, bicim ya da kimlik (surum, kapi numarasi): degisirse uyumluluk dusunulur.
// Bu dosya calisma aninda kullanilmaz; yalniz kayit ve denetim icindir.

export const SABIT_TURLERI = ['guvenlik', 'olcum', 'varsayim', 'bicim'] as const;
export type SabitTuru = (typeof SABIT_TURLERI)[number];

export interface Sabit {
  ad: string;
  dosya: string;
  /** Kaynaktaki yazilisi (test karsilastirir). */
  deger: string;
  tur: SabitTuru;
  /** Neden var, neyi onler. */
  sebep: string;
  /** Degerin dogru olmasi icin varsaydigi kosul. */
  baglam: string;
  /** Ne olunca yeniden sinanir (ya da neden gevsetilmez). */
  tetik: string;
}

export const SABITLER: readonly Sabit[] = [
  {
    ad: 'DISK_TABANI', dosya: 'surucu.ts', deger: '1024 * 1024 * 1024', tur: 'guvenlik',
    sebep: 'Bos alan bunun altindaysa yeni is acilmaz; disk dolup bilgisayar ya da defter bozulmasin (Asama 45, metamorfik KP7).',
    baglam: 'Bir isin ciktisi ve defteri 1 GB\'in cok altinda kalir; isletim sistemi de calismak icin bos alana ihtiyac duyar.',
    tetik: 'Guvenlik tavanidir, yeniden sinamayla gevsetilmez; yalniz kullanici karariyla degisir. Is basina disk kullanimi 1 GB\'a yaklasirsa yukseltilir.',
  },
  {
    ad: 'ENGEL_SINIRI', dosya: 'kapi.ts', deger: '3', tur: 'varsayim',
    sebep: 'Ust uste bu kadar engelden sonra kapi gecit verir ve kaydeder; ajan ile kapi sonsuz donguye girmez.',
    baglam: 'Uyan ajan ilk bir iki engelde is_ac / hukum_ver yapar; ucuncu engelde hala uymuyorsa engellemek isi ilerletmez.',
    tetik: 'kapi.jsonl\'den olculur: kapi_atlandi olaylarindan sonra ajanin gecikmeli uydugu oran yuksekse sinir artirilir.',
  },
  {
    ad: 'DONGU_UYARI', dosya: 'kapi.ts', deger: '4', tur: 'varsayim',
    sebep: 'Ayni arac cagrisi bu kadar kez arka arkaya tekrarlaninca ajan uyarilir.',
    baglam: 'CodeBurn Guard\'in varsayilani; mihenk icin olculmedi (Asama 22).',
    tetik: 'kapi.jsonl\'deki dongu uyarilarindan olculur: uyarinin ardindan ajanin donguden ciktigi ve yanlis uyari orani.',
  },
  {
    ad: 'DONGU_DUR', dosya: 'kapi.ts', deger: '8', tur: 'varsayim',
    sebep: 'Ayni arac cagrisi bu kadar kez tekrarlaninca cagri reddedilir; bosa harcanan token durur.',
    baglam: 'CodeBurn Guard\'in varsayilani; mihenk icin olculmedi (Asama 22).',
    tetik: 'kapi.jsonl\'deki dongu retlerinden olculur: rette gercekten takilmis ajan orani ile mesru tekrar (yoklama) orani.',
  },
  {
    ad: 'TARAMA_SINIRI', dosya: 'kapi.ts', deger: '20000', tur: 'varsayim',
    sebep: 'Kapinin degisiklik ararken bakacagi en cok dosya; cok buyuk depoda kanca zaman asimina dusmesin.',
    baglam: 'Kanca 30 sn icinde bitmeli; tipik proje bu sayinin cok altinda.',
    tetik: '20.000 dosyali bir depoda kanca suresi olculur; 30 sn\'ye yaklasirsa sinir dusurulur ya da tarama hizlandirilir.',
  },
  {
    ad: 'OZET_SINIRI', dosya: 'kapi.ts', deger: '4 * 1024 * 1024', tur: 'varsayim',
    sebep: 'Bundan buyuk dosyanin icerigi ozetlenmez, boyut ve tarihle karsilastirilir; oturum basi kancasi yavaslamasin (Asama 54).',
    baglam: 'Kaynak kod dosyalari kucuktur; buyuk dosyalar cogunlukla uretilmis ya da veri dosyasidir.',
    tetik: 'Oturum basi kancasinin suresi buyuk bir projede olculur; buyuk dosyada yanlis "degisti" sayisi kapi.jsonl\'den olculur.',
  },
  {
    ad: 'EN_BUYUK_YEDEK', dosya: 'test-once.ts', deger: '4 * 1024 * 1024', tur: 'varsayim',
    sebep: 'Hazirliktan once bundan buyuk dosyanin eski icerigi bellekte tutulmaz; reddedilen hazirlik onu geri alamaz, not duser (Asama 51).',
    baglam: 'Hazirlik yalniz test yazar; buyuk dosyaya dokunmasi beklenmez. Butun proje bellekte tutulursa bellek sisebilir.',
    tetik: 'surucu.jsonl\'deki geri_alinamayan sayisi olculur; sik gorulurse sinir yukseltilir ya da diske kopya alinir.',
  },
  {
    ad: 'EN_BUYUK', dosya: 'geri.ts', deger: '5 * 1024 * 1024', tur: 'varsayim',
    sebep: 'Bundan buyuk dosya geri alma fotografina girmez; defter klasoru sismesin.',
    baglam: 'Ajanin degistirdigi dosyalar cogunlukla kaynak koddur.',
    tetik: 'Geri alma kayitlarindaki "atlanan" sayisi olculur; kullanicinin geri alamadigi dosya cikarsa yukseltilir.',
  },
  {
    ad: 'GUNLUK_SINIRI', dosya: 'sinirli-gunluk.ts', deger: '5 * 1024 * 1024', tur: 'varsayim',
    sebep: 'Gunluk dosyasi bu boyuta ulasinca bir kez doner; gunlukler sinirsiz buyumez (Asama 44).',
    baglam: 'Bir yillik gunluk kullanimi birkac MB\'yi gecmiyordu (tahmin).',
    tetik: 'Gercek projelerde gunluk buyume hizi olculur; donus ayda birden sik olursa ya da kok neden icin eski kayit gerekirse yeniden bakilir.',
  },
  {
    ad: 'BUDAMA_GUN', dosya: 'defter.ts', deger: '30', tur: 'varsayim',
    sebep: 'Bu yastan buyuk kalici kisit budama adayi sayilir; kurallar yalniz birikmez.',
    baglam: 'metamorfik\'in aylik kural budamasi; mihenk icin olculmedi.',
    tetik: 'Budama adayi kisitlardan kac tanesinin gercekten kaldirildigi olculur; cogu kaliyorsa sure uzatilir.',
  },
  {
    ad: 'SONRAKI_ESIK', dosya: 'sonradan.ts', deger: '3', tur: 'varsayim',
    sebep: 'Bir is "dogru" sayilmadan once ardindan bu kadar is kapanmis olmali (sonradan hukum).',
    baglam: 'Bir isin bozdugu sey cogunlukla sonraki birkac iste ortaya cikar (tahmin; Asama 35 kurali: esik eleyemez, yalniz bekletir).',
    tetik: 'Defterdeki "sonradan yanlis" islerin kac is sonra ortaya ciktigi olculur; dagilim esigin otesine tasiyorsa esik buyutulur.',
  },
  {
    ad: 'VARSAYILAN_KESIF_ORANI', dosya: 'kesif.ts', deger: '20', tur: 'varsayim',
    sebep: 'Oneri ajani secerken her 5 isten birinde verisi az olan ajani dener; oneri tek ajanda donup kalmaz.',
    baglam: 'Kesfin maliyeti (daha zayif ajanin isi) kazancindan (daha iyi ajani bulmak) kucuk; olculmedi.',
    tetik: 'Kesif islerinin basari orani ve kesfin oneriyi degistirdigi durum sayisi olculur; ayarla degistirilebilir.',
  },
  {
    ad: 'VARSAYILAN_ONERI_AYARLARI', dosya: 'oneri.ts', deger: '{ esik: 0.5, enAz: 5, uyumEsigi: 0.8 }', tur: 'varsayim',
    sebep: 'Bir ajan, en az 5 isi varsa ve basari oraninin Wilson alt ucu 0,5\'i geciyorsa aday olur; uyumu %80 altindaki arac aday olmaz.',
    baglam: '5 is araligi daraltmaya yetecek en az sayi kabul edildi (tahmin); esikler kullanici ayariyla degisir.',
    tetik: 'Onerinin sonradan yanlis cikma orani olculur (sonradan hukum); yanlis oneri sikca gorulurse enAz yukseltilir.',
  },
  {
    ad: 'ONSEL', dosya: 'oneri.ts', deger: '2', tur: 'varsayim',
    sebep: 'Bos ya da az isli katmani turun genel oranina ceken onsel agirligi (is sayisi cinsinden); tek iste uc oran cikmasin.',
    baglam: 'Katman basina is sayisi az; 2 is agirligi kucuk ama sifir olmayan bir ceki.',
    tetik: 'Katman tahminlerinin sonraki islerdeki gercek oranla farki olculur; fark buyukse agirlik ayarlanir.',
  },
  {
    ad: 'SINIR', dosya: 'bekci.ts', deger: '5000', tur: 'varsayim',
    sebep: 'Test kurcalama bekcisinin ozetledigi en cok test dosyasi; buyuk depoda is acilisi yavaslamasin.',
    baglam: 'Tipik projede test dosyasi sayisi bunun cok altinda.',
    tetik: 'Test dosyasi bu sayiyi asan bir projede is acilis suresi olculur; asilirsa bekcinin gormedigi dosya notla bildirilir.',
  },
  {
    ad: 'CIKIS_PAYI_MS', dosya: 'dogrulama.ts', deger: '500', tur: 'varsayim',
    sebep: 'Dogrulama komutu ciktiktan sonra cikti borularinin kapanmasi icin beklenen sure; son satirlar kaybolmasin.',
    baglam: 'Alt surecleri olan komutlarda borular ana surec cikinca hemen kapanmayabilir (Windows).',
    tetik: 'Dogrulama ciktisinin kesik geldigi durum olculur; gorulurse pay uzatilir.',
  },
  {
    ad: 'DONUS_SINIRI', dosya: 'sunucu.ts', deger: '4000', tur: 'varsayim',
    sebep: 'Defter aracinin her donusunun ust siniri (karakter); fazlasi dosyaya yazilir, ajanin baglami sismez (Ilke 2).',
    baglam: 'Ajan ozeti ve dosya yolunu gorunce gerekirse dosyayi kendisi okur.',
    tetik: 'Ajanin kesilen donusten sonra dosyayi okumak zorunda kaldigi oran olculur; cok sik ise sinir yukseltilir.',
  },
  {
    ad: 'MCP_ARAC_TANIMI_KARAKTER', dosya: 'ayar-cli.ts', deger: '5524', tur: 'olcum',
    sebep: 'Defter sunucusunun bes aracinin tanimi tools/list yanitinda kac karakter tutuyor; ayar ekrani baglam maliyetini gosterir.',
    baglam: '2026-12-06 olcumu; arac aciklamalari degismedikce gecerli.',
    tetik: 'test/ayar.test.ts gercek sunucudan olcer ve %10 icinde uyusmasini ister; arac aciklamalari degisince yeniden olculur.',
  },
  {
    ad: 'VARSAYILAN_PENCERE_SAAT', dosya: 'defter.ts', deger: '5', tur: 'varsayim',
    sebep: 'Kota penceresi ayarlanmamis abonelik icin varsayilan pencere (saat); kota hesabi bos kalmasin.',
    baglam: 'Yaygin aboneliklerin kullanim penceresi 5 saattir (saglayicinin aciklamasi; mihenk olcmedi).',
    tetik: 'Saglayici pencereyi degistirirse ya da kota bekleme olaylari pencereyle uyusmazsa (surucu.jsonl) olculur ve guncellenir.',
  },
  {
    ad: 'EN_COK_IS', dosya: 'fikir.ts', deger: '12', tur: 'varsayim',
    sebep: 'Fikirden cikan en cok is sayisi; kullanici okuyup duzeltebilecegi kadar kisa liste gorur.',
    baglam: 'Kodlama bilmeyen kullanici uzun listeyi okumaz; buyuk fikir ikinci turda bolunebilir.',
    tetik: 'Kullanicinin listeden sildigi ve ekledigi is sayisi olculur; sik ekleme gorulurse artirilir.',
  },
  {
    ad: 'EN_COK_PROJE', dosya: 'baslangic.ts', deger: '10', tur: 'varsayim',
    sebep: 'Baslangic ekraninda gosterilen son proje sayisi; liste ekrani doldurmasin.',
    baglam: 'Kullanici cogunlukla birkac projeyle calisir.',
    tetik: 'Kullanici listede olmayan eski projeyi sikca klasor seciciyle aciyorsa (son-projeler.json) olculur ve artirilir.',
  },
  {
    ad: 'EN_UZUN_DEGER', dosya: 'log.ts', deger: '300', tur: 'varsayim',
    sebep: 'Gunlukte tek degerin en cok uzunlugu (karakter); uzun istem ve ciktilar gunlugu sisirmesin.',
    baglam: 'Kok neden icin degerin basi yeter; tam metin cikti dosyalarinda durur.',
    tetik: 'Hata raporunda kesik degerin teshisi engelledigi durum gorulurse olculur ve artirilir.',
  },
  {
    ad: 'HUKUM_YAPISI', dosya: 'defter.ts', deger: '1', tur: 'bicim',
    sebep: 'Hukmun hangi kurallarla verildigini gosteren yapi numarasi; eski yapidan kayit oneriye girmez (Asama 46).',
    baglam: 'Hukum kurallari degismedikce ayni kalir.',
    tetik: 'Hukmun anlamini degistiren her degisiklikte bir artirilir (test/yapi.test.ts).',
  },
  {
    ad: 'VARSAYILAN_PORT', dosya: 'pencere.ts', deger: '47700', tur: 'bicim',
    sebep: 'Pencere sunucusunun once denedigi yerel kapi numarasi; dolu ise baska kapi secilir.',
    baglam: 'Yaygin gelistirme sunucularinin kapilarindan uzak bir numara.',
    tetik: 'Kullanici bilgisayarinda sik cakisma (yedek kapiya dusme) gorulurse degistirilir; davranisi bozmaz.',
  },
];
