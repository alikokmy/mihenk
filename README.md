# mihenk

**Fikrinizi yazın, yapay zekâ yazılıma çevirsin; mihenk de işin gerçekten yapıldığını denetlesin.**

mihenk, bilgisayarınızdaki bir yapay zekâ kodlama aracına (örneğin Claude Code) iş yaptıran bir penceredir. Siz ne istediğinizi kendi
cümlelerinizle yazarsınız. mihenk bunu küçük işlere böler, işleri sırayla yapay zekâya verir ve her işin bittiğini kendi denetimiyle
doğrular. Yapay zekâ "bitti" dedi diye iş bitmiş sayılmaz.

Kod yazmayı bilmeniz, komut satırı kullanmanız ya da yönetici izni almanız gerekmez. Şu an yalnız **Windows** için.

## Başlamak

### 1. mihenk'i indirin

mihenk işi kendisi yapmaz; bir yapay zekâ kodlama aracına yaptırır. Hangisini indireceğiniz bunun için ne kullandığınıza bağlı:

- **Aboneliğiniz yoksa (önerilen):**
  **[mihenk + OpenCode'u indir (Windows, zip, yaklaşık 177 MB)](https://github.com/alikokmy/mihenk/releases/latest/download/mihenk-opencode-windows.zip)**.
  İçinde ücretsiz yapay zekâ aracı [OpenCode](https://opencode.ai) da var. Hesap, abonelik ya da kurulum gerekmez; OpenCode'un ücretsiz
  modelleriyle hemen çalışır.
- **Claude Code, Codex ya da OpenCode zaten kuruluysa:**
  **[Yalnız mihenk'i indir (Windows, zip, yaklaşık 45 MB)](https://github.com/alikokmy/mihenk/releases/latest/download/mihenk-windows.zip)**.
  Bilgisayarda hiç araç yoksa mihenk penceresi ücretsiz OpenCode'u kurmayı önerir; tek düğmeyle indirip kurar.

Sonra:

1. İndirilen zip dosyasına sağ tıklayıp **Tümünü ayıkla**'yı seçin.
2. Çıkan klasörü kalıcı bir yere koyun, örneğin **Belgeler**. Sonra yerini değiştirmeyin.

Bundan sonrası kendiliğinden: yeni sürüm çıkınca mihenk onu indirir, dener ve siz pencereyi kapatınca kurar (sürüm 0.16'dan beri).
Pencerenin altındaki kutudan kapatabilir, aynı yerden önceki sürüme dönebilirsiniz. Bunun için yalnız sürüm bilgisi sorulur; projenizden
hiçbir şey gönderilmez.

İnternet gerekir: yapay zekâ, işi internet üzerinden çalışan bir modelle yapar. OpenCode'un ücretsiz modelleri zamanla değişebilir;
bazıları ücretsiz dönemde verileri modeli geliştirmek için kullanabilir (ayrıntı: [OpenCode Zen](https://opencode.ai/docs/zen)). Daha güçlü
ya da gizli çalışma için ücretli bir araç ya da kendi bilgisayarınızdaki model (aşağıda "İnternetsiz ortam ve yerel model") seçilebilir.

### 2. (İsterseniz) ücretli bir araç

En çok denenen araç **Claude Code**'dur; ücretli bir abonelik ya da API hesabı ister:

- Kurulum: [Claude Code kurulum sayfası](https://code.claude.com/docs/en/setup). Windows bölümündeki tek satırlık komutu
  PowerShell'e yapıştırmanız yeter; yönetici izni gerekmez.
- Kurulumdan sonra bir kez `claude` yazıp Anthropic hesabınızla giriş yapın.

Başka seçenekler: Codex CLI, Kilo Code CLI. Birden çok araç kuruluysa mihenk hangisinin hangi işte daha iyi olduğunu ölçüp önerir.
Hangi aracın ne kadar denendiği aşağıdaki "Ayrıntılar" bölümünde.

### 3. Açın

1. Klasördeki **`Mihenk-Ac.cmd`** dosyasına çift tıklayın. Siyah bir pencere açılır, ardından tarayıcınızda mihenk sayfası gelir.
2. İnternetten indirildiği için Windows bir güvenlik uyarısı gösterebilir. **Çalıştır**'a basın; uyarıda bu düğme yoksa önce **Ek
   bilgi**'ye, sonra **Yine de çalıştır**'a basın.
3. Sayfada **Yeni proje** açın ya da üzerinde çalışmak istediğiniz klasörü seçin. mihenk o klasöre kurulmak için izninizi ister.
4. Bir dahaki sefere kolay açmak için sayfadaki **Masaüstüne kısayol koy** düğmesine basın.

### 4. Fikrinizi yazın

1. **İş listesi** sekmesinde "Fikrinizi yazın" kutusuna ne istediğinizi yazın. Örnek: "Yemek tariflerimi saklayıp arayabileceğim basit
   bir uygulama istiyorum."
2. **İşlere böl**'e basın. mihenk önce araştırır: böyle bir programda neler bulunur, benzerleri ne yapıyor, "kolay" ya da "zevkli" nasıl
   ölçülür. Bulduğu her şeyi önem sırasıyla gösterir ve sorar: "Ekleyeceğiniz ya da çıkaracağınız bir şey var mı?" İstemediğinizin
   işaretini kaldırın, aklınıza geleni yazın, **Onaylıyorum, işlere böl**'e basın. İş sayısının sınırı yoktur; uzun liste uzun sürer.
3. **Listeyi başlat**'a basın. İşler sırayla yapılır; sizden başka bir şey istenmez. Her işin durumunu sayfada görürsünüz: sırada,
   yapılıyor, bitti, olmadı.
4. Fikriniz açılınca tarayıcıda çalışan bir sayfaysa mihenk onu sizin yerinize açıp düğmelerine basar (bilgisayardaki Edge ya da
   Chrome ile). Hata çıkarsa iş bitmiş sayılmaz. Her işi, yapandan ayrı bir yapay zekâ oturumu da dener; eksiği bir testle
   gösterirse iş tamamlatılır. Liste bitince onayladığınız plan baştan denenir, eksik kalanlar yeni iş olarak eklenir. Denetçi de
   yanılabilir, oyunun zevkli olup olmadığını da bilemez: son bakış sizindir.
   Bir şey bozulursa mihenk önce nedenine bakar: son iş mi bozdu, yoksa sorun önceden vardı da şimdi mi göründü? Eski sorun son
   işe yüklenmez; onu düzeltecek ayrı bir iş açılır.
5. Bir iş ancak mihenk'in denetimi geçince **bitti** sayılır. Yapay zekâ kendi denetimini değiştirdiyse iş yine biter, liste durmaz;
   yanına **Dikkat** notu düşer. **Defter** sekmesinde bu notlu işleri görürsünüz: uygunsa **Kabul ediyorum**'a, değilse
   **Değişikliklerini geri al**'a basarsınız. Bakmasanız da liste çalışmayı sürdürür.

Bilgisayarı kapatmadan uzun bir listeyi gece boyu çalıştırabilirsiniz. **Ayarlar** sekmesindeki "Liste sürerken bilgisayarı uyanık
tut" uykuyu önler.

Bilgisayar kapanır ya da yeniden başlarsa, Windows oturumunuzu açtığınızda mihenk kaldığı yerden kendiliğinden sürdürür; biten işler
yeniden yapılmaz. İstemezseniz **Ayarlar** sekmesindeki "Bilgisayar açılınca yarım listeyi sürdür" anahtarını kapatın.

Tarayıcı sekmesini kapatınca mihenk birkaç dakika içinde kendiliğinden kapanır; liste çalışıyorsa bitmesini bekler.

### Sık sorulanlar

- **Bir şey ters gitti, ne yapayım?** **Proje** sekmesindeki **Durum** her satırda TAMAM ya da SORUN yazar ve ne yapılacağını söyler.
  "Bu bilgisayarda yapay zekâ aracı bulunamadı" yazıyorsa aynı kartta **OpenCode'u kur (ücretsiz)** düğmesine basın.
- **Yapay zekânın yaptığı bir değişikliği geri almak istiyorum.** **Defter** sekmesinde o işin yanındaki **Değişikliklerini geri al**.
  Önce ne olacağını gösterir.
- **Ne kadar harcadım, hangi araç daha iyi?** **Öneri ve maliyet** sekmesi.
- **Dili İngilizce yapmak istiyorum.** **Ayarlar** sekmesinde **Dil**.
- **Hata bildirmek istiyorum.** **Proje** sekmesinde **Hata raporu oluştur**. Durum, ayarlar ve son günlüklerden oluşan tek dosya açılır;
  ev klasörünüzün yolu ve anahtar benzeri metinler çıkarılmıştır. Onu [GitHub'da yeni bir konu](https://github.com/alikokmy/mihenk/issues) açarak ekleyin.
- **mihenk'i kaldırmak istiyorum.** Bir projeden: **Proje** sekmesinde **Kaldır**; proje mihenk'ten önceki haline döner. Bilgisayardan:
  indirdiğiniz klasörü silin.
- **İnternetim yok / kendi modelimi kullanmak istiyorum.** Aşağıda "İnternetsiz ortam ve yerel model".

---

## Ayrıntılar (meraklısı ve geliştirici için)

Bundan sonrası teknik bilgidir; mihenk'i kullanmak için okumanız gerekmez.

mihenk, kodlama ajanlarının bağlandığı, işi kayda alan, kanıtı kendisi denetleyen, iş listesini kesintisiz yürüten ve hangi işin hangi
ajana verileceğini ölçerek öneren ince bir katmandır. Ad: mihenk taşı, altının ayarını sınamak için kullanılan taştır. Proje iki şeyi
sınar: yapılan işin doğruluğunu ve işi yapan ajanın o iş türündeki değerini (doğruluk, süre, maliyet).

**Durum: sürüm 0.16.** Ayrıntılı geçmiş ve açık kalemler [docs/IS_PLANI.md](docs/IS_PLANI.md) ve [docs/SONUCLAR.md](docs/SONUCLAR.md)
içinde.

| Araç | Kurulum | Gerçek denemede | Kapı (kanca) |
|---|---|---|---|
| Claude Code | var | defter, sürücü, uyum 16/16, maliyet | var, denendi |
| Codex CLI | var; npm ya da masaüstü uygulamasının codex.exe'si bulunur | defter, sürücü, uyum 15/16, token ve model adı (maliyet abonelikte bilinmiyor; model `MIHENK_CODEX_MODEL` ile seçilir); Git deposu olmayan yeni projede de çalışır | var, denendi (bir kez onay ister) |
| OpenCode | var; pencereden tek tıkla ya da OpenCode'lu paketle | defter, sürücü, uyum 16/16, maliyet; 2.4.5 hesapsız ücretsiz modelle uçtan uca (Node'suz temiz ortamda paketle 2/2); internet kesikken yerel model (sahte sunucuyla) | var (2.4.5, eklenti): kanıtsız commit, yıkıcı komut, döngü; "bitti" kapısı yok (OpenCode'da o olay yok) |
| Kilo Code CLI | var | defter, sürücü, uyum 16/16, maliyet; ücretsiz modelle oturumsuz | yok |
| Antigravity | var | masaüstünde defter (dış deneme: beş araç da çalıştı), token (`maliyet-topla`); agy komut satırı aracıyla sürücü ve uyum belgeye göre yazıldı, **denenmedi** | belgeye göre yazıldı (eklenti hooks.json: kanıtsız bitti ve commit, yıkıcı komut, döngü), Antigravity'de denenmedi |
| Cline CLI | var | **denenmedi**: hesapla oturum açmak gerekiyor | yok |
| Qwen Code | var | **denenmedi**: ücretsiz katmanı kapandı; kurulum belgeye göre yazıldı | belgeye göre yazıldı, denenmedi |
| Gemini CLI | var | **denenmedi**: ücretsiz katmanda kaldırılmış | yok |

- [README.en.md](README.en.md): English.
- [docs/ARASTIRMA.md](docs/ARASTIRMA.md): benzer açık kaynak projelerin taraması ve hüküm.
- [docs/IS_PLANI.md](docs/IS_PLANI.md): onaylı iş planı, iki bağlayıcı ilke, aşama sonuçları ve açık kararlar.
- [AGENTS.md](AGENTS.md): bu depoda çalışan ajanlar için kısa kurallar.

## Defter (MCP sunucusu)

Ajan araçları deftere MCP üzerinden bağlanır. Beş araç vardır:

| Araç | Ne yapar |
|---|---|
| `is_ac` | İşe başlamadan kısa kayıt açar: tür, soru, beklenti, "yanlışsa ne görürüz", doğrulama komutu, ajan ve model |
| `kanit_ekle` | Ajanın notunu ekler. Beyandır; hükmü etkilemez |
| `karar_yaz` | Karar notu: seçenekler, seçilen, en güçlü karşı görüş |
| `hukum_ver` | Doğrulama komutunu **sunucuda** koşar. Komut 0 ile çıkarsa iş "geçti" diye kapanır (bekçi bulgusu varsa yanına şüpheli notu düşer); çıkmazsa iş açık kalır |
| `rapor` | Durum sayıları, iş listesi ya da tek işin ayrıntısı |

Kurallar metinde değil, kodda ve veritabanında durur: kaydı olmayan işe yazılmaz, doğrulama geçmeden iş "geçti" olmaz, kapanan iş değişmez.

```
npm install
npm test          # derler ve testleri koşar (geçici dosyalar .gecici/ altında, iş bitince silinir)
npm run test:dosya -- fikir takim    # yalnız adı verilen test dosyaları
node dist/src/bin.js --kok <proje dizini>    # sunucuyu stdio üzerinden başlatır
```

## Bir projeye kurmak

```
node <mihenk yolu>/dist/src/cli.js kur --hedef <proje dizini>
```

Bu komut yedi skill'i (`.claude/skills` ve `.agents/skills`), her oturuma giren kısa kural bloğunu (`AGENTS.md`) ve defterin MCP kaydını
(Claude Code, Codex CLI, Gemini CLI, Antigravity ve OpenCode için ayrı ayar dosyaları) yazar. Var olan içeriği ezmez; yalnız bir araç için
`--arac claude` gibi daraltılır. Skill'lerin hangisinin testle zorlanan kural, hangisinin öneri olduğu
[docs/SONUCLAR.md](docs/SONUCLAR.md) "Aşama 2" tablosundadır.

Kurulum ayrıca proje klasörüne örnek bir iş listesi (`mihenk-isler.ornek.json`) ve Windows'ta çift tıklanır bir başlatma dosyası
(`mihenk-baslat.cmd`) bırakır.

## İnternetsiz ortam ve yerel model

İnterneti olmayan, modeli (Qwen, DeepSeek...) kendi sunucusunda OpenAI uyumlu bir API ile çalıştıran ve OpenCode kullanan ortam için.

**Paket.** İnternetli bir bilgisayarda depodan `npm run paketle` çalıştırılır. Sonuç `cikti/mihenk-<sürüm>-win32-x64.zip` dosyasıdır
(yaklaşık 45 MB). İçinde Node.js (`node\node.exe`, `npm` ile), mihenk ve bütün bağımlılıkları bulunur. `npm run paketle -- --opencode`
OpenCode'un son sürümünü indirip SHA-256'sını doğrular ve lisansıyla pakete koyar (`mihenk-opencode-...zip`, yaklaşık 180 MB). Hedef bilgisayarda internet, `npm install`,
Node.js kurulumu ya da yönetici izni gerekmez. Zip kalıcı bir klasöre açılır (ör. `Belgeler\mihenk`). Ardından proje klasörü
`Mihenk-Ac.cmd` dosyasına çift tıklanır ve proje pencerede seçilir (ya da yeni proje açılır); ayrıntılı adımlar paketteki `KURULUM.txt` içindedir. Kurulumun yazdığı ayarlar
paketteki `node.exe` dosyasını tam yoluyla çağırır, bu yüzden klasörün yeri sonradan değiştirilmemelidir. İnternet yoksa yeni sürüm
denetimi sessizce geçilir; pencerenin altındaki kutudan tümüyle kapatılabilir.

**OpenCode.** Kurulum `opencode.json` içine yalnız mihenk kaydını ekler. Sizin sağlayıcı (`provider`), model ve öteki MCP
ayarlarınıza dokunmaz. Kayıt, bilgisayardaki OpenCode sürümüne göre yazılır:

- **2.x:** `mcp.servers.mihenk` biçimi, `codemode: false` ve `protocol: "legacy"` ile. `legacy` olmadan OpenCode 2.4.5 önce yeni
  MCP sürümünü yokluyor ve mihenk'e bağlantı 9-20 sn gecikiyordu; ilk turda defter araçları görünmüyordu (2.3.2 de bu alanı kabul ediyor). OpenCode 2.x, MCP araçlarını varsayılan olarak "Code Mode" ile sunar:
  model bir JavaScript parçası yazar ve aracı onun içinden çağırır. Bu ayar kapatılınca mihenk'in beş aracı modele doğrudan araç olarak
  gider (`mihenk_is_ac` ...), bu da küçük yerel modeller için daha güvenilirdir.
- **1.x:** `mcp.mihenk` biçimi (1.x elde denenmedi).

Örnek `opencode.json` (sağlayıcı kısmı sizindir; mihenk kaydını kurulum ekler):

```json
{
  "provider": {
    "yerel": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "Yerel model",
      "options": { "baseURL": "http://10.0.0.5:8000/v1", "apiKey": "gerekmiyorsa-herhangi-bir-deger" },
      "models": { "qwen3-coder": { "name": "Qwen3 Coder", "tool_call": true } }
    }
  },
  "model": "yerel/qwen3-coder",
  "small_model": "yerel/qwen3-coder",
  "share": "disabled",
  "autoupdate": false
}
```

- `@ai-sdk/openai-compatible`, OpenCode'un kendi dosyasının içinde gelir; internetten indirilmez.
- OpenCode'un model listesini internetten çekmesini kapatmak için `OPENCODE_DISABLE_MODELS_FETCH=1`, güncelleme denetimini kapatmak
  için `OPENCODE_DISABLE_AUTOUPDATE=1` kullanılır. İkisi de yönetici izni gerektirmez; kalıcı yapmak için PowerShell'de
  `setx OPENCODE_DISABLE_MODELS_FETCH 1` yazılır.
- Sürücünün kullanacağı model `opencode.json` dosyasındaki `model` değeridir. Başka bir model için `MIHENK_OPENCODE_MODEL=yerel/deepseek-v3`.
- Model sunucusunda araç çağırma açık olmalıdır. Örneğin vLLM'de `--enable-auto-tool-choice` ve modele uygun `--tool-call-parser`
  gerekir. Bu OpenCode dışındaki bir ayardır ve burada denenmedi.

**Denendi (2026-11-20, OpenCode 2.3.2).** Dış istekler çalışmayan bir vekil sunucuya yönlendirilerek internet kesildi. Qwen yerine
sahte bir yerel OpenAI uyumlu sunucu kullanıldı. Bu koşullarda:

- istekler yalnız yerel sunucuya gitti;
- beş mihenk aracı isteğe doğrudan araç olarak girdi;
- modelin `mihenk_is_ac` çağrısı deftere kayıt açtı (`test/opencode-yerel.test.ts`).

Paket, PATH'te Node olmayan ortamda ve başka bir klasöre açılmış haliyle de denendi: kurulum, doktor ve MCP sunucusu çalıştı
(`test/cevrimdisi.test.ts`). Gerçek bir Qwen ya da DeepSeek sunucusuyla deneme yapılmadı.

## Sorular

- **Yapay zekâ "bitti" dedi ama gerçekten bitti mi?** Pencerede **Defter** sekmesine bakın ya da `mihenk rapor --ac`. "Başarıyla bitti" yalnız
  işin denetimi mihenk tarafından çalıştırılıp geçtiyse yazar.
- **mihenk bu projede çalışıyor mu?** `mihenk doktor` ya da pencerede **Proje** sekmesindeki "Durum": her satırda TAMAM ya da SORUN ve ne yapılacağı.
- **Yapay zekânın yaptığı bir işi geri almak istiyorum.** Pencerede **Defter** sekmesinde "Değişikliklerini geri al" (önce ne olacağını
  gösterir) ya da `mihenk geri-al <iş numarası>`.
- **Gece boyu bir iş listesi çalıştırmak istiyorum.** Pencerede **İş listesi** sekmesinde işleri yazıp "Listeyi başlat" ya da `mihenk sur`.
  Uyku açıksa **Ayarlar** sekmesinde "Liste sürerken bilgisayarı uyanık tut".
- **Hangi yapay zekâ aracı hangi işte daha iyi?** Pencerede **Öneri ve maliyet** sekmesi ya da `mihenk oneri`.
- **Kendi açtığım Claude Code ya da Antigravity oturumları ne kadar harcadı?** `mihenk maliyet-topla` (ya da **Öneri ve maliyet** sekmesindeki düğme).
- **Bir özelliği kapatmak istiyorum.** Pencerede **Ayarlar** sekmesi ya da `mihenk ayar <ad> kapa`.
- **Bir sorun var, nasıl bildiririm?** `mihenk hata-paketi` (ya da **Proje** sekmesinde "Hata raporu oluştur"): durum, ayarlar ve son günlüklerden oluşan, ev klasörü
  yolu ve anahtarları çıkarılmış tek dosya üretir.
- **mihenk'i kaldırmak istiyorum.** `mihenk-kaldir.cmd` dosyasına çift tıklayın ya da `mihenk kaldir`.

## Pencere: her şeyi tek yerden yönetmek

Pencere `Mihenk-Ac.cmd` ya da masaüstü kısayoluyla açılır; kurulu bir projede proje klasöründeki `mihenk-pencere.cmd` doğrudan o projeyi
açar. Tarayıcıda beş sekmeli bir pencere açılır: **Proje** (kur, güncelle,
kaldır), **İş listesi** (işleri yazın, başlatın, ilerlemeyi canlı izleyin, durdurun), **Defter** (geçmiş işler, nedenleri, şüpheler,
tek tıkla geri alma, rapor), **Ayarlar** (her ayarın anlaşılır adı, kısa açıklaması, Açık / Kapalı anahtarı ve "Dosyayı aç";
altında amacı, sonucu ve varsayılanın ne yaptığı; bu notlar en üstteki kutuyla gizlenir) ve **Öneri ve maliyet**. Pencere yalnız bu bilgisayardan açılır (127.0.0.1) ve her açılışta değişen bir
anahtarla korunur; başka bir web sitesi ona ulaşamaz. Kurulum ve yönetici izni gerekmez. Tarayıcı sekmesini kapatınca mihenk birkaç dakika içinde kendiliğinden kapanır.

**Dosya ya da komut satırı gerekmez.** Komut satırının yapabildiği her şey ve ayar dosyalarının her alanı pencerede de var:

- **İş listesi** sekmesinde "Liste ayarları" bölümü: dolar ve süre sınırları, deneme sayısı, oturum süresi, kullanım sınırında bekleme,
  projenin bütün testleri.
- Her işin "Bu işe özel" bölümü: o işi yapacak araç ve denetim süresi.
- **Ayarlar** sekmesinin "Gelişmiş" bölümü: izin verilen programlar, abonelikli araçlar, fiyatlar ve denetim süreleri.
- İşin denetim komutu izin verilmeyen bir program kullanıyorsa uyarının yanında "izin ver" düğmesi çıkar.

Bir test, komut satırına eklenen her yeni seçeneğin ve dosyalara eklenen her yeni alanın pencerede de olmasını zorunlu kılar.

## Özellikleri açıp kapatmak

Proje klasöründeki `mihenk-ayarlar.cmd` dosyasına çift tıklayın. Her özellik bir numarayla listelenir; numarayı yazıp Enter'a basınca
açılır ya da kapanır ve hemen uygulanır, yalnız Enter çıkar. (Komut satırından: `mihenk ayar`, `mihenk ayar skiller kapa`.)

| Anahtar | Ne yapar | Varsayılan |
|---|---|---|
| `kapi` | kanıtsız "bitti" ve commit'i engelleyen kapı | açık |
| `skiller` | ajana yöntemi öğreten beceriler | açık |
| `yontem_metni` | AGENTS.md'deki kısa mihenk kuralları | açık |
| `arac_<araç>` | o araç için defter bağlantısı (ve varsa kapı kancası) | açık |
| `saklama` | geçen işten sonra: `yerel` commit, `yok`, `yerel_gonder` | `yerel` |
| `uyanik_tut` | liste yürürken bilgisayarı uyanık tut | kapalı |
| `otomatik_devam` | bilgisayar kapanırsa oturum açılınca yarım listeyi sürdür | açık |
| `dil` | iletilerin dili: `tr`, `en` ya da `sistem` (bilgisayarın dili) | `tr` |
| `bildirim` | liste bitince ya da durunca Windows bildirimi | açık |
| `bilgi_notlari` | ayarların altında amaç, sonuç ve varsayılan bilgisi | açık |
| `geri_alma` | her işin başında ve sonunda fotoğraf; `geri-al` bunu kullanır | açık |
| `geri_alma_sakla` | geri alınabilecek en son kaç işin fotoğrafı saklansın (0: hiçbiri) | 5 |
| `bekci_test_kurcalama` | iş sırasında var olan testten satır silindi ya da değişti, test silindi ya da atlandıysa "geçti"ye şüpheli notu (yalnız ekleme sayılmaz) | açık |
| `bekci_bos_kanit` | iş açılınca doğrulama bir kez koşar; zaten geçiyorsa "geçti"ye şüpheli notu | kapalı |
| `gerileme` | bütün test takımı ne zaman koşsun: `liste_sonunda`, `gonderirken`, `her_iste`, `kapali` | `liste_sonunda` |
| `bekci_dongu` | iş listesinde, aynı hatayı iki kez veren işte kalan denemeler harcanmaz | açık |
| `bekci_yikici` | proje dışını silen ve git geçmişini ezen komutlar reddedilir | açık |
| `bekci_kararsiz` | geçen doğrulama bir kez daha koşulur; sonuç değişirse iş "belirsiz (kararsız)" | kapalı |

**Hız:** her iş için doğrulama bir kez koşar: iş bitince, işin kendi komutuyla. Bu komutu hızlı ve hedefli yazın. Bütün test takımı
varsayılan olarak listenin başında ve sonunda birer kez koşar; uzun sürüyorsa sürücü ölçüp "yalnız göndermeden önce" kipini önerir.

Kapatılan özelliğin dosyaları kaldırmadaki gibi geri alınır; yeniden açınca dosyalar bayt bayt önceki haline döner. Ayarlar `mihenk.json`'da
durur ve yalnız varsayılandan farklı olanlar yazılır. Liste, kurulumun her oturumda ajana eklediği yaklaşık metin yükünü de gösterir (token).

## Ne yapıldı: rapor ve bildirim

`mihenk-rapor.cmd` dosyasına çift tıklayınca tarayıcıda tek sayfalık bir rapor açılır: kaç iş başarıyla bitti, hangisi neden yapılamadı,
ne kadar sürdü, ne kadar tuttu. Kodlama terimi kullanmaz. "Başarıyla bitti", işin kendi denetiminin mihenk tarafından çalıştırılıp
geçtiği anlamına gelir; yapay zekânın "bitti" demesi sayılmaz. Sürücü her liste sonunda raporu yeniler ve (Windows'ta) ekranın köşesinde
kısa bir bildirim gösterir; bildirim ayarlardan kapatılabilir (`bildirim`). Rapor `.mihenk/rapor.html` dosyasındadır.

## Bir işi geri almak

Her işin başında ve sonunda projenin bir fotoğrafı alınır (git gerekmez). Beğenmediğiniz ya da yarım kalan bir işin değişikliklerini
geri almak için:

```
node <mihenk yolu>/dist/src/cli.js geri-al <iş numarası> --hedef <proje>
```

İşin değiştirdiği dosyalar eski haline döner, eklediği dosyalar silinir, sildiği dosyalar geri gelir. İş bittikten sonra başka bir işin
ya da sizin değiştirdiğiniz dosyalara dokunulmaz; bunlar "dokunulmadı" diye yazılır. Önce ne olacağını görmek için `--deneme` ekleyin.
Yapay zekânın baştan yazdığı bir programda, bitmeyen bir iş önceki işlerin testlerini bozuk bıraktıysa mihenk o işi kendiliğinden geri alır ve
bunu iş satırına yazar.

5 MB'tan büyük dosyalar fotoğrafa girmez ve geri alınamaz. Varsayılan olarak son 5 işin fotoğrafı saklanır, eskileri silinir
(`geri_alma_sakla`; 0 hiçbirini tutmaz, `geri_alma` kapatılırsa fotoğraf hiç alınmaz). Sürücü "kaldı" kapanan işte bu komutu kendisi hatırlatır.

## Kaldırmak

Proje klasöründeki `mihenk-kaldir.cmd` dosyasına çift tıklayın (ya da: `node <mihenk yolu>/dist/src/cli.js kaldir --hedef <proje>`).
mihenk'in eklediği her şey geri alınır: oluşturduğu dosyalar silinir, değiştirdiği dosyalar kurulumdan önceki haline bayt bayt döner.
Kurulumdan sonra sizin değiştirdiğiniz dosyalarda yalnız mihenk'in parçası çıkarılır, sizin eklediğiniz durur. Ne yapıldığı tek tek yazılır.
Kaldırma planını pencerede veya `mihenk kaldir --deneme` ile görebilirsiniz. Kurulum kaydı eksikse dosyalar yerinde bırakılır.

İş kaydınız (defter) silinmez: proje dışına, `%LOCALAPPDATA%\mihenk\kaldirilan\` altına taşınır ve yeri yazılır. Böylece proje kurulumdan
önceki gibi kalır, kayıt da kaybolmaz. Kaydı da silmek isterseniz: `kaldir --defter-dahil`. Vazgeçerseniz yeniden `mihenk kur` yeter.

## İş listesini yürütmek (sürücü)

Ajan ve doğrulama komutları sizin hesabınızın yetkileriyle çalışır; bu yüzden mihenk'i yalnız güvendiğiniz bir klasöre kurun (kurulurken
bir kez söylenir, sonra her çalıştırmada sorulmaz).

Sürücü, yazdığınız iş listesini sırayla bir ajan aracına verir ve liste bitene dek siz başında olmadan sürdürür.

1. `mihenk-isler.ornek.json` dosyasını `mihenk-isler.json` adıyla kopyalayın ve işlerinizi yazın. Her iş için dört şey gerekir: ne
   yapılacak (`soru`), doğru yapılınca ne görülür (`beklenti`), yanlışsa ne görülür (`yanlissa`) ve işin bittiğini gösteren tek komut
   (`dogrulama_komutu`, ör. `npm test`).
2. `mihenk-baslat.cmd` dosyasına çift tıklayın. (Komut satırından: `node <mihenk yolu>/dist/src/cli.js sur --hedef <proje>`.)
3. Bitince pencerede kaç işin geçtiği, kaçının kaldığı yazar. Ayrıntı `.mihenk/defter.jsonl` içindedir.

Bilmeniz gerekenler:

- **İşin bittiğine ajan değil sürücü karar verir:** doğrulama komutunu kendisi koşar. Ajan "bitti" dese de komut geçmeden iş kapanmaz.
- **Başka yeri bozan iş:** bütün test takımı (`gerileme_komutu`; yazmazsanız `package.json` test betiği) `gerileme` ayarına göre
  koşar. `liste_sonunda` (varsayılan): listenin başında ve sonunda; kalırsa uyarır; uzun sürüyorsa daha hızlı kipi önerir.
  `gonderirken`: uzak depoya göndermeden önce; kalırsa iş yalnız yerelde saklanır. `her_iste`: her denemede; önceden geçeni bozan iş "geçti" sayılmaz (yavaş). Testler liste başlamadan
  zaten kalıyorsa denetim yapılamaz ve bu söylenir.
- **Harcama ve süre tavanı:** listede `butce_usd` / `is_butce_usd` (dolar) ve `sure_tavani_dk` / `is_sure_tavani_dk` (dakika)
  yazabilirsiniz. İş tavanı dolunca o iş "belirsiz (bütçe)" kapanır, sıradakine geçilir; liste tavanı dolunca liste durur ve yeniden
  başlatınca kaldığı yerden sürer. Dolar tavanı yalnız maliyetini bildiren araçlarda işler (Codex aboneliği sayılamaz: süre tavanı kullanın).
- **Model sağlayıcısı reddederse** (hız sınırı, kota): sürücü bekler (`kota_bekleme_dk`, varsayılan 15) ve yeniden dener; bu deneme hakkından düşmez.
  Sınır açılana dek yaklaşık 7 gün bekler (`kota_bekleme_sayisi`); sonra liste durur, yeniden başlatınca kaldığı yerden sürer.
- **Aynı hatada ısrar edilmez:** doğrulama iki denemede aynı hatayı verirse kalan denemeler harcanmaz.
- **Yıkıcı komut reddedilir** (Claude Code, Codex, Qwen kancası; sürücü kipinde de): proje dışını ya da kökünü silen `rm -rf` /
  `Remove-Item -Recurse`, `git reset --hard`, `git push --force`, `git clean -fd`. Proje içinde silmek (`rm -rf dist`) serbesttir.
- **Liste tek iş yüzünden durmaz:** bir iş üç denemede geçmezse "kaldı" diye kapanır, sıradakine geçilir. Yarıda kesilen liste yeniden
  başlatılınca biten işleri atlar.
- **Hangi araç:** listede `ajan` yazarsınız (`codex`, `opencode`, `kilo`, `claude`; denenmemiş: `cline`, `qwen`); yazmazsanız kurulu olan ilk araç kullanılır. İş başına ayrı
  araç da seçilebilir.
- **Saklama (`saklama`):** `yok` (yalnız kayıt tutulur), `yerel` (her geçen iş için yalnız bu bilgisayarda commit; varsayılan),
  `yerel_gonder` (commit ve uzak depoya gönderme). Gönderim ayardan gelir; her çalıştırmada ayrıca sorulmaz. Gönderim
  yalnız liste başındaki dalın uzak hedefine yapılır; hedef değiştiyse gönderilmez. Mihenk, işe başlamadan önce sizin değiştirdiğiniz dosyaları otomatik commit'e almaz; bir iş onlara dokunduysa adlarını yazar. Önceki bir işin bırakıp sizin dokunmadığınız dosyalar sonraki geçen işle girer. Hazırlama alanında değişiklik varsa commit kararını size bırakır.
- **Uyku:** bilgisayar uyursa liste durur. Uyku açıksa sürücü başlarken uyarır. Listede `"uyanik_tut": true` yazarsanız liste bitene dek
  bilgisayarı uyanık tutar (yalnız Windows; yönetici izni istemez; kapağı kapatmak ya da güç düğmesi yine uyutur).
- **Yönetici izni gerekmez.** Sürücü yalnız proje klasörüne yazar. Ajan proje dışında bir şey değiştirirse o iş geçersiz sayılır ve
  size bildirilir.
- Sınır: sürücü Antigravity'yi yalnız agy komut satırı aracı kuruluysa kullanır; bu yol belgeye göre yazıldı, denenmedi. Ajan araçlarını kurmak ve onlarda oturum açmak sizin
  işinizdir.

## Kendi açtığınız oturumda kapı (Claude Code, Codex, OpenCode, Antigravity)

`mihenk kur` Claude Code (`.claude/settings.json`) ve Codex (`.codex/hooks.json`) için kanca yazar. Ajan bir oturumda proje dosyası
değiştirdiyse, son değişiklikten sonra defterde `hukum_ver` ile kapanmış bir kayıt olmadan **işi bitiremez ve commit atamaz**; kapı ona ne
yapması gerektiğini söyler. Hükmün "kaldı" olması da yeter: istenen başarı değil, kanıtlı ve dürüst kapanıştır. Değişiklik yapmayan
(yalnız soru yanıtlayan) oturuma kapı karışmaz. Yalnız belge (`.md`, LICENSE) değiştiyse kanıt istenmez. Değişiklik dosyanın
içeriğinden anlaşılır: tarihi yenilenip içeriği aynı kalan dosya (`git checkout`, biçimlendirici) değişiklik sayılmaz. Her geçiş ve engel
`.mihenk/kapi.jsonl` dosyasına yazılır.

- **Codex'te bir kez onay gerekir:** Codex'i proje klasöründe açın, `/hooks` ekranında mihenk kancalarını onaylayın. Onaylanmamış kanca
  çalışmaz (mihenk kurulumu değişirse yeniden onay ister).
- **Kapıyı kapatmak:** proje kökündeki `mihenk.json` dosyasına `"kapi": false` yazın. Kapalıyken her geçiş yine kaydedilir.
- **Sonsuz döngü olmaz:** ajan üst üste üç kez engellenip yine uymazsa kapı geçit verir ve bunu `kapi_atlandi` diye kaydeder.
- **İş listesi bitmeden oturum durmaz** (varsayılan açık; Claude Code, Codex, Antigravity): projede `mihenk-isler.json` varsa ve
  orada kapanmamış iş kalmışsa ajan turu bitiremez, sıradaki iş ona söylenir. Ajan işi `is_ac`'a listedeki kimliği (`etiket`)
  vererek açar; iş "geçti" kapanınca bir sonrakine geçer ("kaldı" ya da "belirsiz" bırakılan iş listede bekler). Sizi gerektiren işi (gönderim, yayımlama, ödeme) listede `"insan": true` yapın:
  ne oturum ne sürücü onu bekler. Başka bir işin bitmesini bekleyen işe `"bekler": "<kimlik>"` yazın: o iş bitmeden (insan işi
  için: listeden çıkarılana ya da "geçti" kaydı olana kadar) sıraya girmez. Kuyruğu görmek için `mihenk kuyruk`; doğrulama
  komutu olarak `mihenk kuyruk --denetle` sırada iş varsa 1 ile çıkar. Üst üste üç engelde hiç iş kapanmazsa oturum durabilir. Kapatmak: `mihenk.json` içinde
  `"kuyruk_durmaz": false` ya da pencerede Ayarlar.
- **Yardımcı ajanlarda defteri kapatmak:** projedeki defter bağlantısı, o projede açılan her OpenCode / Kilo oturumuna verilir.
  Projenizin kendi betiği yardımcı bir ajan başlatıyorsa (belge yazan, simülasyon) ona `MIHENK_DEFTER=kapali` ortam değişkenini
  verin: o oturum defteri okuyabilir ama iş kaydı açamaz ve kapatamaz.
- Sürücü (`mihenk sur`) kendi işlerinde kapıyı kullanmaz: orada işi sürücünün kendisi doğrular ve kapatır.

## Hangi işe hangi ajan (öneri)

```
node <mihenk yolu>/dist/src/cli.js oneri --hedef <proje>
```

Defterdeki kapanmış işlerden, iş türü başına hangi aracın daha az harcayarak doğrulanmış başarı getirdiğini gösterir. Başarı yalnız
doğrulama komutunun geçmesidir; ajanın "bitti" demesi sayılmaz. Bir seçenek için en az 5 iş ve başarı oranının %95 güven aralığının alt
ucunun %50'yi geçmesi gerekir; yoksa "veri yetersiz" yazar ve öneri vermez. Uyum testi raporu varsa (`mihenk-uyum/uyum-raporu.json`)
uyumu %80'in altındaki araç önerilmez.
Öneri yalnız gösterir; aracı her zaman siz seçersiniz. Eşikler `--esik` ve `--en-az` ile değişir.

**Keşif.** Hep aynı araç kullanılırsa öteki araçlar hakkında veri birikmez ve öneri onları hiç seçemez. Öneri bu yüzden, kurulu olup
bu iş türünde az denenen araçları "Keşif önerisi" olarak yazar. İş listesinde (ya da pencerede) ajan olarak `"oneri"` ("Öneriye göre")
seçilirse sürücü her iş için aracı kendisi seçer:

- Öneri varsa önerilen araç kullanılır. Öneri yoksa (henüz yeterli veri yoksa) kurulu araçlardan biri kullanılır.
- Her beş işten biri, o türde verisi en az olan kurulu araca gider. Oran **Ayarlar** sekmesindeki "Keşif oranı (yüzde)" ile değişir;
  varsayılan 20'dir, 0 keşfi kapatır.
- Seçim tekrarlanabilir: aynı defter ve aynı sıra, aynı seçimi verir.
- Her işin neden o araca gittiği sürücünün çıktısında yazılır ve deftere işin notu olarak düşer (defterdeki `rapor` aracı, işin
  ayrıntısında bunu gösterir).

**Zorluk.** Kolay işleri alan bir araç, zor işte zayıf olsa bile iyi görünebilir. Bunu önlemek için işe isteğe bağlı `"zorluk"`
(`kolay`, `orta`, `zor`) yazılır. Yazılabileceği yerler: iş listesi, pencerede işin "Zorluk" alanı, ya da ajanın `is_ac` çağrısı
(iş listesindeki değer önceliklidir). Bir iş türünde en az bir işin zorluğu yazılmışsa öneri her aracın başarısını, maliyetini ve
süresini o türün ortak zorluk karışımına göre hesaplar. Aracın hiç ya da az işi olmayan zorluk katmanında, türün genel oranı kullanılır.
Çıktıda her aracın zorluk karışımı, ham başarısı ve düzeltilmiş başarısı yan yana yazar. Zorluk hiç yazılmamışsa hesap değişmez.

**Abonelikle çalışan araçlarda maliyet kota payıdır.** Abonelikte (ör. Claude Pro/Max, ChatGPT ile Codex) dolar ödemezsiniz. Ödediğiniz
şey, birkaç saatlik kullanım penceresinin ne kadarını harcadığınızdır. mihenk bunu şöyle ölçer:

- **Kota birimi:** her oturumun token'ları ağırlıklandırılıp toplanır. Ağırlıklar: girdi 1, çıktı 5, önbellekten okuma 0,1, önbelleğe
  yazma 1,25.
- **Kota payı:** işin kota birimi, pencerenin kapasitesine bölünür. Sonuç, işin pencerenin yüzde kaçını yediğidir.

`mihenk.json` dosyasında `kota` bölümünde adı geçen araç abonelikli sayılır. Dolar maliyeti bilinmeyen ama token'ı ölçülen araç da
abonelikli sayılır. Abonelikli aracın bildirdiği dolar (ör. Claude Code'un API karşılığı) öneride kullanılmaz.

```json
{ "kota": { "claude": { "pencere_saat": 5, "kapasite": 2000000, "pencere_usd": 1.5 } } }
```

- `pencere_saat`: pencerenin süresi. Verilmezse 5 saattir.
- `kapasite`: bir pencerede kullanılabilen kota birimi. Verilmezse mihenk bunu sürücünün gördüğü kota hatalarından tahmin eder: hata
  anında pencere içinde ölçülen tüketim. Bu bir alt sınırdır, çünkü aynı hesaptan başka yerde harcanan kota görünmez. Bu yüzden
  gösterilen kota payı gerçekte en fazla bu kadardır; öneri bunu ayrıca yazar.
- `pencere_usd`: bir pencerenin size dolar değeri. Örneğin aylık ücreti ayda gerçekten kullandığınız pencere sayısına bölebilirsiniz.
  Verilirse kota payı dolara çevrilir ve abonelikli araç dolarla çalışanlarla karşılaştırılır. Verilmezse dolar ve kota karşılaştırılmaz:
  öneri başarıya göre seçer ve bu değeri yazmanızı söyler.

Veri proje içinde `.mihenk/` altında durur (git dışı): `defter.db` (SQLite), `defter.jsonl` (okunur döküm), `log.jsonl` (her işlemin başla /
bitti satırı), `surucu.jsonl` (sürücünün olay kaydı), `ciktilar/` (doğrulama ve ajan çıktılarının tamamı).

**Doğrulama komutu nasıl koşar:** kabuk kullanılmaz; `&&`, boru, yönlendirme reddedilir. Program izin listesinden olmalıdır (`node`, `npm`,
`pytest`, `cargo`, `go`, `git` gibi test ve derleme araçları). Liste, proje kökündeki `mihenk.json` dosyasında `izinli_programlar` ile
değiştirilir. Bu bir kum havuzu değildir: komut sizin kullanıcı haklarınızla koşar. Projede `.venv` (ya da `venv`) varsa komut o
sanal ortamda koşar; Python çıktısı UTF-8'e zorlanır. Bir doğrulama en çok 30 dakika sürebilir; daha uzun koşular için tavan
`mihenk.json` içinde `en_fazla_zaman_asimi_sn` ile (pencerede Gelişmiş) yükseltilir. Saatler süren doğrulamada ajan `hukum_ver`'i
`arka_plan: true` ile çağırır: komut ayrı süreçte koşar, sonuç bitince deftere yazılır, iş o zamana kadar açık kalır. Vazgeçmek için uzun komutu yeniden koşturmadan
`hukum: "kaldi"` (ya da `"belirsiz"`), `gerekce` ve `kos: false` verilir; bu, en az bir koşudan sonra olur.

Yöntemin kaynağı metamorfik projesinde uygulanan çalışma biçimidir; buraya yalın hali taşınır.
