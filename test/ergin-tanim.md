# Ergin günlükleri: tanımlar

Bu belge araçtaki her ölçünün tek geçerli tanımıdır. Veri klasöründeki BENIOKU.md kısa bir tanıtımdır; onunla çelişirse bu belge geçerlidir.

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
- **Kare numarası her zaman satırın `k` alanıdır.** Bazı olaylarda başka kare alanları (`i`, `t`, `toz_kare`) vardır; kullanılmaz
  (`toz_kare` bir sonraki kareyi gösterebilir).
- Günlüğün kare sayısı `n` = günlükteki en büyük `k` + 1; kareler 0 … n − 1.
- Olay türü `a/o` çiftidir (ör. `toz/atama`).

Ölçülerde kullanılan olaylar:

- `ben/durum`: ajanın "ben şuyum" kararı. **Ben'in gösterdiği töz `kazanan` alanıdır** (`takip_toz` değil). Aynı karede birden çok
  `ben/durum` varsa o karenin kararı sonuncusudur. Karede `ben/durum` yoksa ya da `kazanan` null ise o karede kazanan boştur.
- `toz/atama`: ajanın bir izi (`iz`) bir tözle (`toz`, kalıcı nesne kimliği; null olabilir) adlandırması; `konum` [x, y].
- `kapanma_kimlik/kare`: değerlendirme kaydı. `verilen` listesinin her öğesi bir nesne içindir: **ilk eleman hakem kimliği, son eleman
  ajanın o nesneye verdiği töz** (null olabilir); aradaki elemanlar kullanılmaz. Aynı karede birden çok satır varsa sonuncusu.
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

Her k karesi için beden görünür mü, görünürse bedenin tözü ne (null olabilir). İki tanım vardır:

- **Kapanma görünürlüğü:** k. karenin `kapanma_kimlik/kare` satırının `verilen` listesinde ilk elemanı 0 olan öğe varsa beden görünür;
  bedenin tözü o öğenin son elemanıdır. Satır ya da öyle bir öğe yoksa görünmez.
- **Atama görünürlüğü:** hakem dünyasının k. karesinde kimlik 0'ın kutusu varsa ve k. karenin `toz/atama` olaylarından **tam olarak
  biri** o kutunun merkezindeyse (her eksende fark ≤ 0,001) beden görünür; bedenin tözü o olayın `toz` alanıdır. Merkezde olay yoksa ya
  da birden çok olay varsa (tözleri aynı olsa da) görünmez. `konum`u olmayan olay merkezde sayılmaz.

**k. karede verilen tözler:** kapanma görünürlüğünde o karenin `verilen` listesindeki null olmayan tözler; atama görünürlüğünde o karenin
`toz/atama` olaylarındaki null olmayan tözler.

## Ben dönüş blokları

Bir görünürlük tanımıyla:

- **Blok:** t − 1. karede beden görünür, t … b − 1 karelerinde görünmez, b. karede yeniden görünür (t ≥ 1) ve **b < n − 60**. Günlük
  bitene kadar görünmezse blok yoktur. Bir blok b'de biter; sonraki blok b'den sonra başlayabilir. Anahtar: (kol, oturum, t).
- **once_dogru:** t − 1. karede bedenin tözü null değil ve o karedeki kazanan bu töze eşit: 1, değilse 0.
- **ilk_dogru_gecikme:** b, b + 1, …, b + 399 kareleri (n'den küçük olanlar) içinde beden görünür, tözü null değil ve kazanan bu töze
  eşit olan ilk x karesi için x − b. Böyle kare yoksa boş.
- **bulundu:** ilk_dogru_gecikme boş değil ve ≤ 10 ise 1, değilse 0.
- **yan_kare:** G = ilk_dogru_gecikme (boşsa 400) olmak üzere [b, b + G) aralığındaki (n'den küçük) karelerden kaçında ben başka bir
  şeyi gösteriyor. x karesinde ben başka şeyi gösteriyor: kazanan boş değil, bedenin x karesindeki tözünden farklı (beden görünmüyorsa her
  kazanan farklı sayılır) ve x. karede verilen tözlerden biri. Aralığa sonraki bir bloğun gizli kareleri düşerse onlar da sayılır.
- **Özet** (kol başına): `blok` = blok sayısı. Ötekiler **yalnız once_dogru = 1 olan bloklarda**: `once_dogru` = bu blokların sayısı,
  `bulundu` = bulundu = 1 olanlar, `bulunmadi` = ilk_dogru_gecikme boş olanlar, `yan_blok` = yan_kare > 0 olanlar, `yan_kare` = yan_kare
  toplamı.

## İz kayması

Her (kol, oturum) için, hakem dünyasında karşılığı olan (k, hakemdeki kare sayısından küçük) her `iz/matris` satırında, `secilen`deki
her `[iz, j, …]` için:

- **Adaylar:** o karede merkezinin j. tespitin kutusunun merkezine L1 uzaklığı (|dx| + |dy|) **1'den küçük** olan bütün hakem
  nesnelerinin kimlikleri. Aday yoksa bu eşleme yok sayılır (iz o karede eşlenmemiş sayılır).
- **Taşınan kimlik kümesi** her iz için tutulur. İz k. karede eşlendi ve k − 1. karede de eşlenmişse karşılaştırma yapılır:
  ortak = taşınan ∩ adaylar. Ortak boş değilse **sürme**, taşınan = ortak. Ortak boşsa **kayma**, taşınan = adaylar.
- İz k − 1. karede eşlenmemişse karşılaştırma yapılmaz ve taşınan = adaylar (önceki küme unutulur).
- `karsilastirma` = sürme + kayma.
