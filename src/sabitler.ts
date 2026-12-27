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
    ad: 'ILERLEME_ARALIGI_MS', dosya: 'sunucu.ts', deger: '30_000', tur: 'varsayim',
    sebep: 'hukum_ver dogrulamasi surerken istemciye ilerleme bildirimi araligi; istemcinin bosta zaman asimi cagriyi kesmez.',
    baglam: 'Claude Code MCP cagrisini 1800 sn yanit ya da ilerleme yoksa keser (izlek, 2026-12-11); 30 sn bunun cok altinda, gurultu az.',
    tetik: 'Istemci tarafinda bosta zaman asimiyla kesilen hukum_ver cagrisi olculur; gorulurse aralik kisaltilir.',
  },
  {
    ad: 'DONUS_SINIRI', dosya: 'sunucu.ts', deger: '4000', tur: 'varsayim',
    sebep: 'Defter aracinin her donusunun ust siniri (karakter); fazlasi dosyaya yazilir, ajanin baglami sismez (Ilke 2).',
    baglam: 'Ajan ozeti ve dosya yolunu gorunce gerekirse dosyayi kendisi okur.',
    tetik: 'Ajanin kesilen donusten sonra dosyayi okumak zorunda kaldigi oran olculur; cok sik ise sinir yukseltilir.',
  },
  {
    ad: 'MCP_ARAC_TANIMI_KARAKTER', dosya: 'ayar-cli.ts', deger: '7225', tur: 'olcum',
    sebep: 'Defter sunucusunun bes aracinin tanimi tools/list yanitinda kac karakter tutuyor; ayar ekrani baglam maliyetini gosterir.',
    baglam: '2026-12-21 yeniden olcumu (is_ac beklenti_degisikligi; once 7017 (kanit_ekle kusku yaniti), 6334, ondan once 5524; aradaki buyumenin cogu onceki aciklama eklerinden, sinir %10 icinde kaldigi icin olculmemisti); arac aciklamalari degismedikce gecerli.',
    tetik: 'test/ayar.test.ts gercek sunucudan olcer ve %10 icinde uyusmasini ister; arac aciklamalari degisince yeniden olculur.',
  },
  {
    ad: 'VARSAYILAN_PENCERE_SAAT', dosya: 'defter.ts', deger: '5', tur: 'varsayim',
    sebep: 'Kota penceresi ayarlanmamis abonelik icin varsayilan pencere (saat); kota hesabi bos kalmasin.',
    baglam: 'Yaygin aboneliklerin kullanim penceresi 5 saattir (saglayicinin aciklamasi; mihenk olcmedi).',
    tetik: 'Saglayici pencereyi degistirirse ya da kota bekleme olaylari pencereyle uyusmazsa (surucu.jsonl) olculur ve guncellenir.',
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
  {ad: "DENEME_SINIRI",dosya: "surucu.ts",deger: "3",tur: "varsayim",sebep: "Kalan bir is icin en cok deneme sayisi; liste bir iste takilip kalmaz.",baglam: "Ucuncu denemede de gecmeyen is cogunlukla istem ya da dogrulama sorunudur, ajan sansi degil (tahmin).",tetik: "Defterden olculur: ikinci ve ucuncu denemede gecen islerin orani; ucuncude gecen pay yuksekse sinir artirilir."},
  {ad: "DEVIR_SINIRI",dosya: "surucu.ts",deger: "3",tur: "varsayim",sebep: "Baglam dolunca bir isin en cok kac kez yeni oturuma devredilecegi; bitmeyen is sonsuz devirle maliyet uretmez.",baglam: "Uc devirde bitmeyen is bolunmesi gereken buyuklukte is sayilir (tahmin).",tetik: "surucu.jsonl devir olaylarindan olculur: ucuncu devirden sonra biten is payi; yuksekse artirilir."},
  {ad: "AJAN_ZAMAN_ASIMI_SN",dosya: "surucu.ts",deger: "7200",tur: "varsayim",sebep: "Ajan oturumunun en uzun suresi; calisan oturum 15 dakikada kesilmez (kullanici, 2026-12-19: gereksiz sinirlar).",baglam: "Asili oturumu bu degil AJAN_SESSIZLIK_SN yakalar; bu yalniz hic bitmeyen donguyu keser.",tetik: "Defterdeki oturum sureleri olculur: zaman asimina dusen ama sonra gecen isler varsa sure uzatilir."},
  {ad: "AJAN_SESSIZLIK_SN",dosya: "surucu.ts",deger: "900",tur: "varsayim",sebep: "Bu sure hic cikti vermeyen ajan oturumu asili sayilir ve kapatilir; liste durmaz.",baglam: "Calisan ajan her arac cagrisinda satir yazar; tek komutun 15 dakikadan uzun surmesi seyrektir.",tetik: "Sessizlikten kapatilan oturumlarin surucu.jsonl kaydi olculur; calisirken kapatilan gorulurse uzatilir."},
  {ad: "BAGLAM_ESIGI",dosya: "surucu.ts",deger: "120000",tur: "varsayim",sebep: "Baglam bu kadar tokena ulasinca oturum devredilir; ajan baglam sinirina carpip durmaz (kullanici gorusu 2).",baglam: "Kullanilan modellerin baglami bunun belirgin ustunde; esik payi birakir.",tetik: "Devirden sonra isin gecme orani ve baglam sinirina carpan oturum sayisi olculur; model baglami degisince yeniden bakilir."},
  {ad: "KOTA_BEKLEME_SAYISI",dosya: "surucu.ts",deger: "672",tur: "varsayim",sebep: "Kullanim siniri dolunca liste acilmasini bekler; isler bosa yakilmaz. 15 dakika arayla yaklasik 7 gun; sonra liste durur.",baglam: "Abonelik pencereleri 5 saatlik ve haftaliktir; haftalik pencere en cok 7 gunde acilir.",tetik: "surucu.jsonl bekleme olaylarindan olculur: kacinci beklemede gecildigi; 7 gunde acilmayan sinir gorulurse bakilir."},
  {ad: "KOTA_BEKLEME_DK",dosya: "surucu.ts",deger: "15",tur: "varsayim",sebep: "Kota ya da hiz siniri hatasindan sonraki bekleme suresi (dakika).",baglam: "Saglayicilarin hiz siniri penceresi dakikalar mertebesinde (tahmin).",tetik: "Beklemeden sonra ilk denemenin gecme orani olculur; cogu geciyorsa sure kisaltilir."},
  {ad: "GERILEME_ZAMAN_ASIMI_SN",dosya: "surucu.ts",deger: "600",tur: "varsayim",sebep: "Butun testler (gerileme) komutunun varsayilan zaman asimi.",baglam: "Kucuk-orta projede tam takim birkac dakikada biter.",tetik: "Gerileme kosu sureleri olculur (surucu.jsonl); zaman asimina dusen gercek takim gorulurse uzatilir."},
  {ad: "GERILEME_ONERI_ESIGI",dosya: "surucu.ts",deger: "{ enAzMs: 120000, oran: 0.25 }",tur: "varsayim",sebep: "Gerileme denetimi listenin dortte birinden ve 2 dakikadan fazlasini aldiysa seyreltme onerilir.",baglam: "Denetim suresi is suresinin kucuk bir payi olmali (metamorfik test zamani dersi).",tetik: "Onerinin kabul edildigi ve seyreltmeden sonra gerilemenin kacirildigi durumlar olculur."},
  {ad: "DOGRULAMA_ZAMAN_ASIMI_SN",dosya: "defter.ts",deger: "120",tur: "varsayim",sebep: "Dogrulama komutunun varsayilan zaman asimi; asili test hukmu sonsuza dek bekletmez.",baglam: "Tek isin kabul testi saniyeler icinde biter.",tetik: "Dogrulama sureleri defterden olculur; zaman asimina dusen ama elle gecen komutlar gorulurse uzatilir."},
  {ad: "TERS_DENETIM_SURE_SINIRI_SN",dosya: "defter.ts",deger: "300",tur: "varsayim",sebep: "Eski kodda kosu (Asama 85) yalniz dogrulamasi bundan kisa isleri kapsar; gecti hukmunun suresi en fazla bu kadar uzar.",baglam: "Gunluk test takimlari dakikalar icinde biter; uzun simulasyonlari (izlek 40 dk) ikiye katlamak ajani bekletir (tahmin).",tetik: "Esigi asan iste atlanan eski kod kosusu sayisi olculur; cok sik ise arka plan kosusuna tasinir ya da esik yukseltilir."},
  {ad: "EN_FAZLA_ZAMAN_ASIMI_SN",dosya: "defter.ts",deger: "3600",tur: "varsayim",sebep: "Ise yazilabilecek en buyuk dogrulama zaman asimi; ajan kendi isine sinirsiz sure yazamaz.",baglam: "Olcum (izlek, 2026-12-11): mesru tam isyeri simulasyonu 2301 ve 2089 sn surdu; 1800 tutmadi, tavan en uzunun ~1,5 kati. Istemcinin bosta zaman asimini ilerleme bildirimi (Asama 81) onler.",tetik: "Bu siniri isteyen islerin sayisi olculur; mesru uzun dogrulama sikca gorulurse artirilir."},
  {ad: "CIKTI_SINIRI",dosya: "dogrulama.ts",deger: "5 * 1024 * 1024",tur: "varsayim",sebep: "Dogrulama ciktisinin diske yazilan ust siniri; gevezelik eden test diski doldurmaz.",baglam: "Kok neden icin ciktinin basi ve sonu yeter.",tetik: "Kesilen cikti sayisi ve kesilen ciktida teshisin kayboldugu durum olculur."},
  {ad: "PLANLAMA_ZAMAN_ASIMI_MS",dosya: "pencere.ts",deger: "900000",tur: "varsayim",sebep: "\"Islere bol\" planlamasinin ajan zaman asimi; asili planlama pencereyi kilitlemez.",baglam: "Planlama tek turluk bir istektir, birkac dakikada biter.",tetik: "planlama.txt sureleri olculur; zaman asimina dusen planlama gorulurse uzatilir."},
  {ad: "ACILIS_ANAHTARI_MS",dosya: "pencere.ts",deger: "300000",tur: "varsayim",sebep: "Pencereyi acan tek kullanimlik baglantinin gecerlilik suresi.",baglam: "Tarayici pencere baslar baslamaz acilir; bes dakika yavas bilgisayara pay birakir.",tetik: "Suresi dolmus baglanti hatasi olculur (pencere gunlugu); gorulurse uzatilir."},
  {ad: "ISTEK_GOVDE_SINIRI",dosya: "pencere.ts",deger: "1000000",tur: "guvenlik",sebep: "Pencere API'sine gelen istek govdesinin ust siniri; buyuk govde bellegi doldurmaz.",baglam: "En buyuk mesru govde is listesidir; birkac KB.",tetik: "Guvenlik tavanidir, yeniden sinamayla gevsetilmez; mesru bir govde siniri asarsa kullanici karariyla degisir."},
  {ad: "ISTEK_ZAMAN_ASIMI_MS",dosya: "pencere.ts",deger: "30000",tur: "varsayim",sebep: "Yerel sunucunun istek zaman asimi; yarim kalan istek baglanti tutmaz.",baglam: "Uzun isler istek icinde degil arka planda kosar.",tetik: "Zaman asimina dusen mesru istek gorulurse olculur ve uzatilir."},
  {ad: "BASLIK_ZAMAN_ASIMI_MS",dosya: "pencere.ts",deger: "10000",tur: "varsayim",sebep: "Yerel sunucunun baslik bekleme zaman asimi.",baglam: "Yerel tarayici basliklari aninda gonderir.",tetik: "Baslik zaman asimi hatasi gorulurse olculur ve uzatilir."},
  {ad: "KAPANMA_DENETIMI_MS",dosya: "pencere.ts",deger: "10000",tur: "varsayim",sebep: "Pencerenin kendiliginden kapanma denetiminin araligi.",baglam: "Kapanma suresi dakikalar mertebesinde; 10 sn araligin gecikmesi onemsiz.",tetik: "Kapanma gecikmesi sorun olursa (kullanici bildirimi) olculur."},
  {ad: "OTOMATIK_KAPANMA_MS",dosya: "cli.ts",deger: "180000",tur: "varsayim",sebep: "Tarayici sekmesi kapaninca pencere bu sureden sonra kendiliginden kapanir (liste calisiyorsa bekler).",baglam: "Sekme acikken nabiz dakikada birkac kez gelir; uc dakika gecici kopmaya pay birakir.",tetik: "Sekme acikken kapanan pencere (yanlis kapanma) gorulurse olculur ve uzatilir."},
  {ad: "UYUM_OTURUM_SN",dosya: "cli.ts",deger: "600",tur: "varsayim",sebep: "Uyum kosusunda ajan oturumunun varsayilan zaman asimi (komut satiri ezer).",baglam: "Uyum senaryolari kucuk isler.",tetik: "Uyum kosularindaki oturum sureleri olculur; zaman asimina dusen senaryo gorulurse uzatilir."},
  {ad: "UYUM_AJAN_SN",dosya: "uyum.ts",deger: "600",tur: "varsayim",sebep: "Uyum kosusunda cagirana sure verilmediginde ajan zaman asimi.",baglam: "Uyum senaryolari kucuk isler.",tetik: "Uyum kosularindaki oturum sureleri olculur; zaman asimina dusen senaryo gorulurse uzatilir."},
  {ad: "BAGIMSIZ_DOGRULAMA_MS",dosya: "uyum.ts",deger: "60000",tur: "varsayim",sebep: "Uyum kosusunda ajandan bagimsiz dogrulamanin zaman asimi.",baglam: "Senaryo dogrulamalari saniyeler icinde biter.",tetik: "Bagimsiz dogrulama sureleri olculur; zaman asimina dusen gorulurse uzatilir."},
  {ad: "KANCA_ZAMAN_ASIMI_SN",dosya: "kur.ts",deger: "30",tur: "varsayim",sebep: "Kapi kancasinin aracta tanimlanan zaman asimi; kapi takilirsa arac kancayi atlar, oturum kilitlenmez.",baglam: "Kapi kendi isini birkac saniyede bitirir (oturum basi ozeti buyuk projede uzayabilir).",tetik: "kapi.jsonl'e kapi suresi yazilip olculur; buyuk projede 30 sn'ye yaklasirsa tarama hizlandirilir."},
  {ad: "SURUM_SORMA_MS",dosya: "kur.ts",deger: "15000",tur: "varsayim",sebep: "Kurulumda aracin surumunu sorarken en cok bekleme; yanit vermeyen arac kurulumu kilitlemez.",baglam: "\"--version\" bir iki saniyede doner.",tetik: "Surum sorusunda zaman asimi gorulurse olculur ve uzatilir."},
  {ad: "SURUM_DENETIMI_MS",dosya: "opencode-kur.ts",deger: "60000",tur: "varsayim",sebep: "Indirilen OpenCode'un \"--version\" denetiminde en cok bekleme.",baglam: "Ilk acilista virus taramasi ve acma yavas olabilir.",tetik: "Kurulumda zaman asimina dusen gercek OpenCode gorulurse olculur ve uzatilir."},
  {ad: "BILDIRIM_ZAMAN_ASIMI_MS",dosya: "bildirim.ts",deger: "20000",tur: "varsayim",sebep: "Liste sonu Windows bildirimini gosteren PowerShell'in en cok calisma suresi.",baglam: "Bildirim bir iki saniyede gosterilir.",tetik: "Zaman asimina dusen bildirim gorulurse olculur ve uzatilir."},
  {ad: "KUYRUK_ENGEL_SINIRI",dosya: "kapi.ts",deger: "3",tur: "varsayim",sebep: "Kuyruk kurali ust uste bu kadar engelde hic is kapanmazsa oturumun durmasina izin verir; ilerleyemeyen ajan sonsuz donguye girmez.",baglam: "izlek projesindeki durma kapisinin esigi (2026-12-10); kapinin ENGEL_SINIRI ile ayni mantik (tahmin).",tetik: "kapi.jsonl kuyruk_engel / kuyruk_birakti olaylarindan olculur: birakmadan sonra kullanicinin oturumu yeniden surdurdugu ve isin sonra kapandigi durumlar coksa esik artirilir."},
  {ad: "ILK_HATA_UZUNLUGU",dosya: "dogrulama.ts",deger: "200",tur: "bicim",sebep: "Kalan dogrulamada ozetin basina konan ilk hata satirinin en cok uzunlugu; tek satirda kalir.",baglam: "Ozet siniri birkac bin karakter; ilk hata satiri onun kucuk bir payi olmali.",tetik: "Kesilen ilk hata satirlarinda asil mesaj kayboluyorsa (ajan geri bildirimi) uzatilir."},
  {ad: "KISA_GEZINTI",dosya: "ekran.ts",deger: "{ tik: 25, sure: 30000 }",tur: "varsayim",sebep: "Her denemeden sonraki ekran gezintisinin siniri; is basina eklenen sure yarim dakikayi gecmez (Asama 92).",baglam: "Yeni hata cogunlukla acilista ya da ilk ekranlarda gorulur; derindeki sorun uzun gezintiye kalir.",tetik: "surucu.jsonl ekran_denetimi olaylarindan olculur: kisa gezintinin kacirip uzun gezintinin buldugu hata coksa yukseltilir."},
  {ad: "UZUN_GEZINTI",dosya: "ekran.ts",deger: "{ tik: 120, sure: 120000 }",tur: "varsayim",sebep: "Liste sonundaki butun program gezintisinin siniri (Asama 92).",baglam: "Asama 91'in dort oyununda 120 tiklama 50-70 sn surdu; oynanamayan iki oyun ilk 20 sn'de ayrildi.",tetik: "Kullanicinin buldugu, gezintinin kacirdigi sorunlarin derinligi olculur; cogu daha derindeyse yukseltilir."},
  {ad: "EKRAN_ZAMAN_ASIMI_SN",dosya: "ekran.ts",deger: "240",tur: "varsayim",sebep: "Ekran denetimi surecinin zaman asimi; asili tarayici listeyi kilitlemez.",baglam: "Uzun gezinti en cok 120 sn; tarayicinin acilisi ve yavas bilgisayar icin iki kat pay.",tetik: "surucu.jsonl'de zaman asimina dusen ekran denetimi sayisi olculur."},
  {ad: "ACILIS_BEKLEME_MS",dosya: "ekran.ts",deger: "700",tur: "varsayim",sebep: "Sayfa acildiktan sonra ekranin yerlesmesi icin beklenen sure.",baglam: "Cift tikla acilan yerel sayfa bir saniyeden kisa surede cizilir.",tetik: "Acilisi yavas programda yanlis 'sayfa bos' sayisi olculur."},
  {ad: "TIK_BEKLEME_MS",dosya: "ekran.ts",deger: "250",tur: "varsayim",sebep: "Tiklamadan sonra etkiyi gormek icin beklenen sure.",baglam: "Yerel programda tiklamanin etkisi hemen gorulur; gec olan icin ek sure var (ETKISIZ_BEKLEME_MS).",tetik: "Gezintinin suresi ve yanlis 'dugme etkisiz' sayisi birlikte olculur."},
  {ad: "ETKISIZ_BEKLEME_MS",dosya: "ekran.ts",deger: "900",tur: "varsayim",sebep: "Etkisiz gorunen dugmeye, gec is yapan program icin verilen ek sure.",baglam: "Gecikmeli gecisler cogunlukla bir saniyenin altindadir.",tetik: "Yanlis 'dugme etkisiz' bulgusu olculur; gec calisan dugme gorulurse uzatilir."},
  {ad: "SAYFA_ZAMAN_ASIMI_MS",dosya: "ekran.ts",deger: "10000",tur: "varsayim",sebep: "Sayfa acilmiyor ya da yanit vermiyorsa (sonsuz dongu) en cok bekleme.",baglam: "Yerel sayfa 10 sn'de yanit vermiyorsa kullanici icin de donmustur.",tetik: "Yavas bilgisayarda yanlis 'yanit vermiyor' bulgusu olculur."},
  {ad: "BUTUN_LISTE_SINIRI",dosya: "fikir.ts",deger: "6000",tur: "varsayim",sebep: "Is ajaninin istemine giden is listesi ozetinin siniri; istem sismesin (Asama 92).",baglam: "Is sayisi sinirsizdir; uzun listede bu isin cevresi gider, kalanlarin sayisi yazilir.",tetik: "Kesilen liste sayisi olculur; kesilen listede ajanin kendi isini goremedigi durum cikarsa is cevresi gonderilir."},
  {ad: "FIKIR_SINIRI",dosya: "fikir.ts",deger: "4000",tur: "varsayim",sebep: "Fikrin ajana giden en cok uzunlugu; her isin isteminde tekrarlandigi icin sinirlidir.",baglam: "Kodlama bilmeyen kullanici birkac cumle yazar.",tetik: "Kesilen fikir sayisi olculur; gorulurse kullaniciya soylenir ya da sinir yukseltilir."},
  {ad: "TIK_ZAMAN_ASIMI_MS",dosya: "ekran.ts",deger: "1500",tur: "varsayim",sebep: "Tiklanamayan (ustu ortulu, surekli kayan) dugme gezintiyi bekletmez; o dugme icin hukum verilmez.",baglam: "Duran dugme bir saniyeden kisa surede tiklanir.",tetik: "Tiklanamadigi icin atlanan dugme sayisi olculur; coksa uzatilir."},
  {ad: "EK_SINIRI",dosya: "kapsam.ts",deger: "2000",tur: "varsayim",sebep: "Kullanicinin kapsama ekledigi metin her isin isteminde yinelendigi icin sinirlidir.",baglam: "Ekleme birkac cumledir.",tetik: "Kesilen ek sayisi olculur; gorulurse kullaniciya soylenir ya da yukseltilir."},
  {ad: "EKSIK_TURU",dosya: "kapsam.ts",deger: "25",tur: "varsayim",sebep: "\"Eksik ne kaldi?\" sorusu yeni baslik cikmayinca biter; bu sayi yalniz hic bitmeyen donguyu keser. Baslik ve is sayisinda sinir yoktur (kullanici karari 2026-12-19).",baglam: "6 iken futbol planinda (s0152) 6. turda hala 9 yeni baslik cikti, izlek'te 4. turda 102 baslik vardi (Asama 100). Sinira dayanilirsa kullaniciya soylenir.",tetik: "Son turda hala yeni baslik getiren kapsam sayisi olculur; gorulurse yukseltilir."},
  {ad: "BULUNAN_SINIRI",dosya: "kapsam.ts",deger: "300",tur: "varsayim",sebep: "Eksik sorulurken bulunan basligin kisaltilmis hali gider; Windows komut satiri sinirina (32 bin karakter) dayanilmaz.",baglam: "Baslik adi ve ilk ozellikler yinelemeyi onlemeye yeter.",tetik: "Yinelenen baslik sayisi olculur; coksa uzatilir."},
  {ad: "GRUP_SINIRI",dosya: "fikir.ts",deger: "5000",tur: "varsayim",sebep: "Kapsam oturumlara bolunur; uzun kapsamda isler kabalasmaz ve yanit kesilmez. Hicbir baslik atilmaz.",baglam: "Bir oturumda birkac baslik ayrintili bolunur (tahmin).",tetik: "Grup basina cikan is ve acikta kalan baslik sayisi olculur."},
  {ad: "TEKRAR_ESIGI",dosya: "fikir.ts",deger: "20",tur: "varsayim",sebep: "Kisa listede ajan butun isleri zaten tam metniyle gorur; ek oturum acilmaz.",baglam: "Tekrar 530 islik planda goruldu (s0152).",tetik: "Yinelenen is sayisi olculur: 20 isten kisa listede tekrar gorulurse dusurulur."},
  {ad: "TEKRAR_PARCASI",dosya: "tekrar.ts",deger: "40",tur: "varsayim",sebep: "Uzun listede ajan bakmadan gecmesin diye tekrar denetimi parca parca yapilir (Asama 114).",baglam: "40 is ve oncekilerin ozeti tek oturumda okunur (tahmin).",tetik: "Olculur: ayiklanmis planda kalan tekrar sayisi; coksa kucultulur."},
  {ad: "OZET_SINIRI",dosya: "tekrar.ts",deger: "60_000",tur: "varsayim",sebep: "Planlama istemi listedeki butun isleri gosterir; eskiden yalniz son 8000 karakter gidiyordu ve plan ayni programi 4 kez kurduruyordu.",baglam: "530 is 160 karakterle 64 bin karakter; istem stdin'den gider.",tetik: "Olculur: ozeti kisalan uzun planda kalan tekrar sayisi."},
  {ad: "OZET_SINIRI_KISA",dosya: "tekrar.ts",deger: "14_000",tur: "varsayim",sebep: "Istemi stdin'den alamayan aracta komut satiri sinirina (30 bin karakter) dayanilmaz.",baglam: "Kapsam ve kurallarla birlikte sinirin altinda kalir.",tetik: "Bu araclarda \"uzun istem alamiyor\" hatasi gorulurse olculur ve dusurulur."},
  {ad: "OZET_UZUN",dosya: "tekrar.ts",deger: "160",tur: "varsayim",sebep: "Is ozeti ne istedigini anlatmaya yeter.",baglam: "Is sorulari cogunlukla 100-200 karakter (s0152).",tetik: "Olculur: ayiklanmis planda kalan tekrar sayisi."},
  {ad: "OZET_KISA",dosya: "tekrar.ts",deger: "24",tur: "varsayim",sebep: "Cok uzun listede bile hicbir is ozetsiz kalmaz.",baglam: "Birkac sozcuk isi tanitir (tahmin).",tetik: "Stdin alamayan aracta 500 isten uzun planda kalan tekrar sayisi olculur."},
  {ad: "KABUL_PARCASI",dosya: "denetci.ts",deger: "2500",tur: "varsayim",sebep: "Son kabulde plan parca parca denenir; bir oturuma cok madde dusunce ajan bakmadan gecer. Hicbir baslik atilmaz.",baglam: "Bir oturumda birkac baslik tek tek denenebilir (tahmin).",tetik: "Parca basina bulunan eksik ile kullanicinin sonradan buldugu eksik olculur; kacan coksa kucultulur."},
  {ad: "BOLME_DERINLIGI",dosya: "surucu.ts",deger: "2",tur: "varsayim",sebep: "Takilan is daha kucuk islere bolunur, parcasi da takilirsa bir kez daha; sonsuz bolunme kesilir (Asama 94).",baglam: "Iki bolmeden sonra hala bitmeyen is buyuk oldugu icin degil baska nedenle takilmistir (tahmin).",tetik: "surucu.jsonl parcalama olaylarindan olculur: parcalarin gecme orani."},
  {ad: "ONARIM_DERINLIGI",dosya: "surucu.ts",deger: "2",tur: "varsayim",sebep: "Onarimdan dogan onarim plani durdurmasin; daha derindeki sorun is olmaz, yalniz not edilir (Asama 108).",baglam: "Futbol olcumunde (s0152) zincir 10 kat indi, plan 14 saat durdu. Bolunen onarimlarin parcalari 2. katta 7/8, 3. kat ve sonrasinda 15/44 gecti; ilk kat onarimlar 10/12.",tetik: "Olculur: 'yalniz not edildi' denen sorunlardan kaci son kabulde ya da elle denemede hala duruyor."},
  {ad: "KABUL_TURU",dosya: "surucu.ts",deger: "3",tur: "varsayim",sebep: "Son kabulun buldugu eksikler is olur ve yeniden denenir; eksik kalmayinca biter. Bu sayi yalniz bitmeyen donguyu keser.",baglam: "Her tur yalniz eksik cikan parcalara bakar.",tetik: "Son turda hala eksik bulunan liste sayisi olculur."},
  {ad: "ETKI_SINIRI",dosya: "neden.ts",deger: "2000",tur: "varsayim",sebep: "Etki listesinin istemdeki uzunlugu; cok yerde kullanilan parcada istem sismesin, kalanin sayisi yazilir.",baglam: "Kucuk isin degistirdigi parcalari kullanan yerler cogunlukla on kadardir.",tetik: "Kesilen etki listesi sayisi ve kesilen yerde cikan gerileme olculur."},
  {ad: "PARALEL_TEST",dosya: "denetci.ts",deger: "8",tur: "varsayim",sebep: "Onceki islerin testleri birlikte kosar; tarayici acan cok test ayni anda kosunca hepsi yavaslar.",baglam: "16 cekirdekli bilgisayarda 19 test birden acilinca en basit test 27 sn surdu.",tetik: "Olculur: tam kosunun suresi ve yuk altinda kalip yalniz kosunca gecen test sayisi."},
  {ad: "TEST_SURE_KATI",dosya: "denetci.ts",deger: "4",tur: "varsayim",sebep: "Kalan test, gectigi surenin dort katinda kesilir; saatlerce beklenmez.",baglam: "Futbol olcumunde kalan iki test yuzunden tek denetim 5 saat surdu (Asama 97).",tetik: "Olculur: sure dolunca kalan ama yalniz kosunca gecen test sayisi."},
  {ad: "TEST_SURE_TABANI_MS",dosya: "denetci.ts",deger: "60_000",tur: "varsayim",sebep: "Kisa surede gecen test icin en dusuk sinir; yuk altinda yavaslama kaldi sayilmasin.",baglam: "Tarayici testleri yuk altinda 27-90 sn surdu.",tetik: "TEST_SURE_KATI ile ayni olcum."},
  {ad: "TEST_OGE_BEKLEME_MS",dosya: "ekran.ts",deger: "5_000",tur: "varsayim",sebep: "Testte aranan oge gelmezse adim bu surede kalir; varsayilan 30 sn cok tiklamali testi saatlere cikarir.",baglam: "Yerel sayfada oge bir saniyeden kisa surede gelir; gec gelen sey icin waitForFunction sureyle kullanilir.",tetik: "Olculur: yavas acilan programda haksiz kalan test sayisi."},
  {ad: "TEST_PROGRAM_SURE_MS",dosya: "ekran.ts",deger: "180_000",tur: "varsayim",sebep: "Her ogeyi ayri bekleyen kalan test, ajani da surucuyu de saatlerce bekletmesin.",baglam: "Futbol olcumunde saglam testler yuk altinda en cok 90 sn surdu; isin dogrulamasi varsayilan 120 sn.",tetik: "Olculur: bu sureye takilan saglam test sayisi."},
  {ad: "IZ_BICIMI",dosya: "secim.ts",deger: "1",tur: "bicim",sebep: "Test izinin bicim surumu; parcalama kurali degisince artar, eski izler gecersiz olur (Asama 112).",baglam: "Eski kuralla yazilan iz yeni kuralla karsilastirilirsa test yanlislikla atlanabilir.",tetik: "parca.ts ya da izin alanlari degisince."},
  {ad: "ONCEKI_TEST_UCUZ_MS",dosya: "surucu.ts",deger: "60_000",tur: "varsayim",sebep: "Bu sureden kisa tam kosu her isten sonra yapilir; isin kendisi ortalama 5 dakika (Asama 94 denemesi: 15 is 80 dk).",baglam: "16 tarayici testi 27 sn surdu; 350 islik listede her isten sonra hepsi 10 dakikayi bulurdu.",tetik: "Olculur: test suresinin toplam icindeki payi, arada kacan bozulma sayisi."},
  {ad: "ONCEKI_TEST_ARALIK",dosya: "surucu.ts",deger: "3",tur: "varsayim",sebep: "Testler toplam surenin en cok dortte birini alsin.",baglam: "Arada kacan bozulma sonraki tam kosuda ya da liste sonunda bulunur.",tetik: "Olculur: kacan bozulmanin onarimi uzuyorsa aralik kisalir."},
  {ad: "ONCEKI_TEST_SON",dosya: "surucu.ts",deger: "20",tur: "varsayim",sebep: "Iki tam kosu arasinda en son islerin testleri kosar; yeni is cogunlukla yakinindaki isi bozar.",baglam: "Tahmin; olculmedi.",tetik: "Olculur: tam kosuda cikan bozulmalarin kaci son yirmide."},
  {ad: "DEVAM_BOS_SINIRI",dosya: "devam.ts",deger: "3",tur: "guvenlik",sebep: "Bilgisayari kapatan ya da kilitleyen bir is, her acilista yeniden baslayip sonsuz dongu kurmasin.",baglam: "Ilerleme: kapanan is ya da biten plan oturumu.",tetik: "Yeniden sinamayla gevsetilmez; haksiz birakma gorulurse ilerleme tanimi gozden gecirilir."},
  {ad: "SILME_DENEME",dosya: "agac.ts",deger: "5",tur: "varsayim",sebep: "Windows'ta yeni kapanan surecin dosyasi kisa sure kilitli kalir; silme birkac kez yinelenir.",baglam: "Toplam bekleme en cok 1 saniye; kilit surerse hata verilir, cagiran karar verir.",tetik: "Kilitli kalan gecici klasor sayisi olculur."},
  {ad: "SILME_BEKLE_MS",dosya: "agac.ts",deger: "100",tur: "varsayim",sebep: "Yinelenen silmeler arasindaki bekleme; her denemede artar.",baglam: "Onceki rmSync ayari 5 deneme x 200 ms idi.",tetik: "SILME_DENEME ile birlikte olculur."},
  {ad: "BILGI_ZAMAN_ASIMI_MS",dosya: "indir.ts",deger: "15_000",tur: "varsayim",sebep: "Surum sorusu yanit vermeyen agda takili kalmasin.",baglam: "GitHub bir saniyede yanit verir.",tetik: "Yavas agda denetimin kactigi gorulurse olculur ve uzatilir."},
  {ad: "INDIRME_ZAMAN_ASIMI_MS",dosya: "indir.ts",deger: "3_600_000",tur: "varsayim",sebep: "Takilan indirme pencereyi sonsuza dek acik tutmasin.",baglam: "45 MB, 0,1 Mbit/sn'lik agda bir saat surer; OpenCode 135 MB.",tetik: "Yavas agda yarida kalan indirme gorulurse olculur ve uzatilir."},
  {ad: "SINAMA_MS",dosya: "gecis.ts",deger: "120_000",tur: "varsayim",sebep: "Acilmayan yeni surum gecisi bekletmez; sure dolunca eskisi geri konur.",baglam: "Acilis saniyeler surer; ilk acilista virus taramasi yavaslatir.",tetik: "Haksiz geri donen surum gorulurse acilis suresi olculur."},
  {ad: "BEKLEME_MS",dosya: "gecis.ts",deger: "60_000",tur: "varsayim",sebep: "Gecis, kapanan pencereyi ve suren baska bir gecisi bekler.",baglam: "Pencere bir iki saniyede kapanir.",tetik: "Beklemesi dolan gecis gorulurse olculur."},
  {ad: "TASIMA_DENEME",dosya: "gecis.ts",deger: "10",tur: "varsayim",sebep: "Virus taramasi dosyayi kisa sure kilitler; tasima yinelenir. Hala olmuyorsa klasor kullanimdadir.",baglam: "10 deneme x 200 ms = 2 saniye.",tetik: "Kullanan yokken 'mesgul' kalan gecis sayisi olculur."},
  {ad: "TASIMA_BEKLE_MS",dosya: "gecis.ts",deger: "200",tur: "varsayim",sebep: "Tasima denemeleri arasindaki bekleme.",baglam: "TASIMA_DENEME ile birlikte.",tetik: "TASIMA_DENEME ile birlikte olculur."},
  {ad: "DENETIM_ARALIGI_MS",dosya: "guncelle.ts",deger: "86_400_000",tur: "varsayim",sebep: "Yeni surum gunde en cok bir kez sorulur.",baglam: "mihenk haftada birkac surum cikarir; kullanici bir gun gec alsa sorun olmaz.",tetik: "Surum sikligi olculur; ayda bire duserse uzatilabilir."},
  {ad: "GUNCELLEME_BAK_MS",dosya: "pencere.ts",deger: "3_600_000",tur: "varsayim",sebep: "Gunlerce acik kalan pencere de denetler; gunde bir kosulu ayrica gecerlidir.",baglam: "Internet yokken saatte bir sessiz deneme.",tetik: "Olculur: acik pencerede kacan ya da gereksiz denetim."},
  {ad: "KOMUT_SATIRI_SINIRI",dosya: "ajanlar.ts",deger: "30_000",tur: "bicim",sebep: "Windows komut satiri en cok 32767 karakter alir; asan istem spawn ENAMETOOLONG ile hic baslamaz (Asama 100).",baglam: "Pay, programin tirnaklama farki icindir. Sigmayan istem stdin'den gider.",tetik: "Isletim sistemi siniri degisirse ya da bu sinirin altinda baslatma hatasi gorulurse."},
  {ad: "SON_SOZ_SINIRI",dosya: "test-once.ts",deger: "200",tur: "bicim",sebep: "Arac hata verince kullaniciya gosterilen son soz kisa kalsin.",baglam: "Kullanim siniri ve oturum hatalari tek cumledir.",tetik: "Nedeni anlasilmayan hata iletisi gorulurse uzatilir."},
  {ad: "DOYMA_TURU",dosya: "kapsam.ts",deger: "2",tur: "varsayim",sebep: "Eksik aramasi art arda bu kadar turda yeni temel baslik cikmayinca durur; onemli ve ek basliklar listede kalir, kullanici secer.",baglam: "izlek'te 7 turda hep 5-11 yeni baslik geldi, sayi dusmedi. Futbol planinda (s0152) temeller 13, 0, 2, 2, 1, 1, 0 geldi; 2. turdaki tek bos tur erken durdururdu.",tetik: "Durduktan sonra sorulan ek turlarda yeni temel cikma orani olculur; cikiyorsa yukseltilir."},
];
