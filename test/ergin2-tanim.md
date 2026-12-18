# Ergin günlükleri: tanımlar

Bu belge araçtaki ölçülerin tanımıdır. Belgede açık yazmayan ayrıntıyı `docs/ornek/` belirler: örnek veride aracın çıktısı
`docs/ornek/beklenen/` altındaki çıktıyla aynı olmalıdır. Veri klasöründeki BENIOKU.md kısa bir tanıtımdır; bu belgeyle ya da örnekle
çelişirse bu belge ve örnek geçerlidir.

## Veri düzeni

- `<veri>/veri/<kol>/S<oturum>/gunluk.jsonl`: bir kolun bir oturumdaki günlüğü. Kol, `veri/` altındaki her klasördür (adı serbest).
  Oturum, adı `S` ve ardından yalnız rakamlardan oluşan ve içinde `gunluk.jsonl` bulunan klasördür; oturum numarası `S`'den sonraki
  sayıdır. Başka klasör ve dosyalar yok sayılır.
- `<veri>/hakem_dunya/S<oturum>.json.gz`: dünyanın gerçeği (gzip'li JSON). `kutular[k]`: k. karede görünen nesnelerin kutuları
  `[x0, y0, x1, y1]`; `kimlik[k]`: aynı sırada nesne kimlikleri. Kimlik 0 ajanın kendi bedenidir. Hakem dünyası iki kolda aynıdır.
- Bir kutunun merkezi `((x0 + x1) / 2, (y0 + y1) / 2)`.

## Günlük satırı

- Her boş olmayan satır bir JSON nesnesidir: `k` (kare numarası, tam sayı), `a` (aşama), `o` (olay) ve olaya özgü alanlar. Alanların
  sırası ve JSON'daki boşluklar satırdan satıra değişebilir.
- Dosya UTF-8'dir; başında BOM, satır sonlarında CRLF olabilir; boş satırlar yok sayılır. Metinlerde Türkçe ve başka harfler olabilir.
- Günlüğün kare sayısı `n` = günlükteki en büyük `k` + 1; kareler 0 … n − 1.
- Olay türü `a/o` çiftidir (ör. `toz/atama`).

Ölçülerde kullanılan olaylar:

- `ben/durum`: ajanın o karedeki "ben şuyum" kararı, yani kendini hangi tözle eşleştirdiği (**ben kararı**). Karede karar yoksa ya da
  karar boşsa o karede ben kararı boştur.
- `toz/atama`: ajanın bir izi (`iz`) bir tözle (`toz`, kalıcı nesne kimliği; null olabilir) adlandırması; `konum` [x, y].
- `kapanma_kimlik/kare`: değerlendirme kaydı. `verilen` listesinin her öğesi bir nesne içindir: o nesnenin hakem kimliğini ve ajanın o
  nesneye verdiği tözü (null olabilir) taşır.
- `iz/matris`: iz ile tespit eşleşmesi. `tespitler[j].kutu`: j. tespitin kutusu. `secilen` listesinin her öğesi `[iz, j, bedel]`:
  o karede `iz`, j. tespitle eşlendi.

## Yaşam çizgisi

Bir T tözü için, bir (kol, oturum) günlüğünde, `toz` alanı T olan `toz/atama` olaylarının kareleri:

- `ilk_kare`, `son_kare`: bu karelerin en küçüğü ve en büyüğü;
- `kare_sayisi`: farklı kare sayısı;
- `araliklar`: ardışık karelerden oluşan en uzun aralıklar, küçükten büyüğe, `ilk-son` biçiminde, `;` ile ayrılmış (tek kare: `5-5`);
- `olay_sayisi`: bu olayların sayısı (aynı karede birden çok olabilir);
- `iz_sayisi`: bu olaylardaki farklı `iz` değerlerinin sayısı.

## Beden görünürlüğü

Her k karesi için beden (kimlik 0) görünür mü, görünürse bedenin tözü ne (null olabilir). İki tanım vardır:

- **Kapanma görünürlüğü:** k. karenin `kapanma_kimlik/kare` kaydında bedenin öğesi varsa beden görünür; bedenin tözü o öğedeki
  tözdür. Kayıt ya da bedenin öğesi yoksa görünmez.
- **Atama görünürlüğü:** hakem dünyasının k. karesinde kimlik 0'ın kutusu varsa ve k. karenin `toz/atama` olaylarından **tam olarak
  biri** o kutunun merkezindeyse (her eksende fark ≤ 0,001) beden görünür; bedenin tözü o olayın `toz` alanıdır. Merkezde olay yoksa ya
  da birden çok olay varsa (tözleri aynı olsa da) görünmez. `konum`u olmayan olay merkezde sayılmaz.

**k. karede verilen tözler:** kapanma görünürlüğünde o karenin `verilen` listesindeki null olmayan tözler; atama görünürlüğünde o karenin
`toz/atama` olaylarındaki null olmayan tözler.

## Ben dönüş blokları

Amaç: ajan bedenini gözden kaybedip yeniden gördüğünde kendini ne kadar çabuk yeniden tanıyor ve bu arada başka bir şeyi "ben" sanıyor mu.

Bir görünürlük tanımıyla:

- **Blok:** t − 1. karede beden görünür, t … b − 1 karelerinde görünmez, b. karede yeniden görünür (t ≥ 1). Günlük bitene kadar
  görünmezse blok yoktur. Günlüğün sonuna çok yakın dönüşler, ardından değerlendirilecek yeterli kare kalmadığı için blok sayılmaz
  (sınır örnekten anlaşılır). Bir blok b'de biter; sonraki blok b'den sonra başlayabilir. Anahtar: (kol, oturum, t).
- **once_dogru:** t − 1. karede bedenin tözü null değil ve o karedeki ben kararı bu töze eşit: 1, değilse 0.
- **ilk_dogru_gecikme:** b, b + 1, …, b + 399 kareleri (n'den küçük olanlar) içinde beden görünür, tözü null değil ve ben kararı bu töze
  eşit olan ilk x karesi için x − b. Böyle kare yoksa boş.
- **bulundu:** ilk_dogru_gecikme boş değil ve ≤ 10 ise 1, değilse 0.
- **yan_kare:** G = ilk_dogru_gecikme (boşsa 400) olmak üzere [b, b + G) aralığındaki (n'den küçük) karelerden kaçında ben başka bir
  şeyi gösteriyor. x karesinde ben başka şeyi gösteriyor: ben kararı boş değil, bedenin x karesindeki tözünden farklı (beden görünmüyorsa
  her karar farklı sayılır) ve x. karede verilen tözlerden biri. Aralığa sonraki bir bloğun gizli kareleri düşerse onlar da sayılır.
- **Özet** (kol başına): `blok` = blok sayısı. Ötekiler, dönüşten önce kendini doğru tanıdığı bloklar üzerinden (ancak orada
  "yeniden tanıma" ölçülebilir): `once_dogru` = bu blokların sayısı, `bulundu` = bulundu = 1 olanlar, `bulunmadi` = ilk_dogru_gecikme boş
  olanlar, `yan_blok` = yan_kare > 0 olanlar, `yan_kare` = yan_kare toplamı.

## İz kayması

Amaç: ajanın bir izi bir nesneden başka bir nesneye geçiyor mu.

Her (kol, oturum) için, hakem dünyasında karşılığı olan (k, hakemdeki kare sayısından küçük) her `iz/matris` satırında, `secilen`deki
her `[iz, j, …]` için:

- **Adaylar:** o karede merkezinin j. tespitin kutusunun merkezine L1 uzaklığı (|dx| + |dy|) **1'den küçük** olan bütün hakem
  nesnelerinin kimlikleri. Aday yoksa bu eşleme yok sayılır (iz o karede eşlenmemiş sayılır).
- İz k. karede eşlendi ve k − 1. karede de eşlenmişse karşılaştırma yapılır: k − 1. karenin adayları ile k. karenin adaylarının
  kesişimi boş değilse **sürme**, boşsa **kayma**. İz k − 1. karede eşlenmemişse karşılaştırma yapılmaz.
- `karsilastirma` = sürme + kayma.
