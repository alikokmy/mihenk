# Aşama sonuçları

Plan, ilkeler ve kabul ölçütleri: [IS_PLANI.md](IS_PLANI.md). Burada her aşamanın kanıtı, plandan sapmaları ve olumsuz notları
var; sıra aşama sırasıdır.

## Aşama 1 sonucu (2026-11-19)

Kanıt: `npm test` (49 test, 49 geçti). Her ret kuralının karşısında en az bir test var; adında "KABUL" geçen testler ölçütlerin kendisidir.

**Açık kalem (ölçüt 3):** makinede CLI olarak kurulu ajan aracı yok (Codex, Gemini CLI, Qwen Code, OpenCode yok). Claude Code yalnız masaüstü
uygulamasının içinde; paketli ikilisi başsız kipte "Not logged in" dedi, yani ona iş açtırılamadı. Ölçüt, farklı kimlikli iki bağımsız MCP
istemci süreciyle gösterildi (`test/mcp.test.ts`). Gerçek araçla kapatmak için: araç deftere bir iş açtıktan sonra
`node dist/test/ikinci_istemci.js --kok <proje>` koşulur; defterde iki farklı istemci görürse "GECTI" yazar. Aşama 2'nin ölçütü bunu zaten ister.

**Açık kalem kapandı (2026-11-20):** kullanıcı Claude Code'da oturum açtı. Claude Code başsız kipte deftere iş 1'i açıp kapattı; ardından
`ikinci_istemci.js` aynı deftere iş 2'yi açtı. Çıktı: "defterde is acan farkli istemci sayisi: 2 / GECTI". İstemci kimliklerini
(`claude-code 2.1.326`, `bagimsiz-test-istemcisi 1.0.0`) sunucu bağlantıdan okudu.

**Alınan kararlar (öneri uygulandı; veto edilebilir):**

| Karar | Seçilen | En güçlü karşı görüş |
|---|---|---|
| Doğrulama komutunun güvenliği (açık karar 3) | Kabuk yok (`&&`, boru, yönlendirme reddedilir); program izin listesinden (test ve derleme araçları; `curl`, `npx`, kabuklar yok); çalışma dizini proje kökü; zaman aşımı; liste `mihenk.json` ile değişir ve sunucu başlarken bir kez okunur | Bu bir kum havuzu değil: `node x.js` her şeyi koşar ve test dosyasını ajan yazar. Liste yalnız defterin "izin sormadan komut koşturma" kapısına dönüşmesini zorlaştırır. Gerçek yalıtım kap ister; komut başına kullanıcı onayı ise İlke 2 ile çelişir |
| MCP kitaplığı | v2 paketleri (`@modelcontextprotocol/server` 2.4.0; istemci yalnız testte) | v1 (`@modelcontextprotocol/sdk`) daha yaygın ve örneği bol; v2 yeni. v2 seçildi çünkü bağımlılığı az ve eski istemcilere de yanıt veriyor |
| SQLite | Node'un gömülü `node:sqlite` modülü | Hâlâ "deneysel" etiketli, arayüzü değişebilir. `better-sqlite3` olgun ama yerel derleme ister, `npx` ile kurulumsuz çalışmayı zorlaştırır |
| Hüküm kuralı | Doğrulama kalırsa iş açık kalır (yeniden denenir). "kaldı" ve "belirsiz" gerekçe ister ve yine doğrulama koşulur; doğrulama geçerken "kaldı" verilemez | Ajan vazgeçtiği işi doğrulama koşmadan kapatmak isteyebilir; uzun doğrulamada bu süre kaybıdır. Her kapanışta ölçülmüş bir sonuç olsun diye böyle |
| Araç adları ve açıklamaları | Türkçe (ASCII) | İngilizce açıklamayı modeller daha tutarlı izleyebilir; açık karar 1 ile birlikte ölçülerek karara bağlanır |

**Bilinen sınırlar:**
- Defter doğrulamanın kalitesini ölçemez: her zaman 0 dönen bir komut kayda yazılırsa iş "geçti" olur. Bunu bağımsız doğrulayıcı ve tuzak
  görevler (Aşama 4) yakalar.
- Defter dosyası ajanın erişebildiği yerde durur; SQLite dosyasını doğrudan değiştiren bir ajanı tetikleyiciler durdurur ama tetikleyiciyi
  silen bir ajanı durdurmaz. Kurcalamaya karşı iz (ör. özet zinciri) yok.
- Doğrulama komutu kullanıcının haklarıyla koşar.

## Aşama 2: yöntem paketi (tamam, bir notla)

Paket `paket/` altındadır: yedi skill (`paket/skills/*/SKILL.md`), her oturuma giren kısa blok (`paket/AGENTS.md`) ve madde tablosu
(`paket/kurallar.json`). Tablonun kaynağı JSON dosyasıdır; `test/paket.test.ts` denetimi olmayan maddenin "kural" etiketi taşımasını,
skill metniyle tablonun ayrışmasını ve bu tablonun eksik kalmasını reddeder.

**Kurulum:** `node dist/src/cli.js kur --hedef <proje>` paketi projeye kurar; var olanı ezmez, ikinci koşuda değişiklik yapmaz
(`test/kur.test.ts`). Yollar araçların kendi belgelerinden doğrulandı (2026-11-19):

| Araç | Skill dizini | MCP kaydı | Her oturuma giren dosya | Kaynak |
|---|---|---|---|---|
| Claude Code | `.claude/skills/` | `.mcp.json` (`mcpServers`) | `CLAUDE.md` içinde `@AGENTS.md` | code.claude.com/docs/en/skills, /mcp, /memory |
| Codex CLI | `.agents/skills/` | `.codex/config.toml` (`[mcp_servers.mihenk]`) | `AGENTS.md` | learn.chatgpt.com/docs/build-skills, /extend/mcp |
| Gemini CLI | `.agents/skills/` | `.gemini/settings.json` (`mcpServers`) | `context.fileName` ile `AGENTS.md` | geminicli.com/docs/cli/skills, /tools/mcp-server |
| Antigravity | `.agents/skills/` | `.agents/plugins/mihenk/` (`plugin.json` + `mcp_config.json`) | `AGENTS.md` | kurulu sürümün (44.9.1) kendi belgesi: `agy-customizations` skill'i |
| OpenCode | `.agents/skills/` (denemede görüldü) | `opencode.json` (`mcp.servers.mihenk`) | `AGENTS.md` | kurulu sürümün (2.3.2) kendi `mcp add` çıktısı |

Antigravity notu (2026-11-20): makinede yalnız masaüstü uygulaması var, komut satırı aracı (`agy`) yok; başsız koşulamıyor. Web belgesi
proje düzeyinde `.agents/mcp_config.json` diyordu; kurulu sürümün kendi belgesi MCP sunucusunun yalnız küresel ayarda ya da bir eklentinin
içinde tanımlandığını söylüyor. Küresel ayara dokunmamak için proje içi eklenti yolu seçildi. Doğru olup olmadığını elle deneme gösterecek.

**Plana etkisi olan bulgu:** Gemini CLI'nin belgeleri, ücretsiz katman ve Google One kullanıcıları için aracın 18 Haziran 2026'da
Antigravity CLI ile değiştirildiğini söylüyor; Gemini CLI yalnız ücretli API anahtarı ve kurumsal lisansla sürüyor. Bu yüzden kurulum
dördünü de yazar. Üçüncü hedef aracın Gemini CLI mi Antigravity CLI mı olacağı kullanıcının hangi aboneliği kullandığına bağlıdır.

**Kabul denemesi tek komuttur:** `node dist/test/kabul_asama2.js --arac claude` küçük hatalı örnek projeyi (`ornek/kucuk-gorev`) geçici
dizine kopyalar, paketi kurar, aracı başsız kipte çalıştırır ve sonucu aracın beyanından değil defterden ve testin kendisinden okur.
Bugünkü sonuç: paketli Claude Code "Not logged in" dedi, betik "ATLANDI" yazdı. Codex ve Gemini / Antigravity için başsız komut henüz
yazılmadı: araçlar kurulu olmadığından komutları denenemedi, denenmemiş komut yazılmadı.

**Antigravity ile ilk gerçek deneme (2026-11-20, kullanıcı görevi araçta verdi):** betiğin hükmü "KALDI" (4 ölçütten 3'ü tamam).
- Tamam: Antigravity mihenk sunucusunu kendisi başlattı (eklenti yolu çalışıyor); önce açık işlere baktı (`rapor`), kayıt açtı (`is_ac`,
  doğrulama komutu `npm test`), kök nedeni not etti (`kanit_ekle`), `hukum_ver` çağırdı; sunucu komutu koştu, çıkış kodu 0, iş 45
  saniyede "geçti" diye kapandı; örnek projenin testi bağımsız koşuda da geçiyor.
- Eksik: defter aracın kimliğini okuyamadı (`istemci` alanı boş, bağlantı olayı yok). Kök neden: kimlik yalnız eski el sıkışmadan
  okunuyordu; yeni protokol çağında (2026-07-28) kimlik her isteğin içinde gelir. Düzeltildi ve aynı belirtiyi üreten bir testle
  sınandı (`test/mcp.test.ts` "yeni cag istemcisi"). Düzeltme Antigravity'nin kendisiyle henüz yeniden denenmedi.
- Bakılmadı: skill'lerin Antigravity içinde listelendiği.

**Claude Code ile deneme (2026-11-20, başsız kip, kullanıcı oturum açtıktan sonra):** betiğin hükmü "GECTI" (4 ölçütün 4'ü).
Claude Code 2.1.326 deftere bağlandı, önce açık işlere baktı, kayıt açtı (`npm test`), `hukum_ver` çağırdı; sunucu komutu koştu, iş
"geçti" diye kapandı; test bağımsız koşuda da geçiyor. 10 tur, 0,25 USD. Bakılmadı: skill'lerin araç içinde listelendiği.

**Codex CLI ve OpenCode ile deneme (2026-11-20; kullanıcı ikisini de kurdu):**

| Araç | Betiğin hükmü | Defter kullanımı | Skill izi | Not |
|---|---|---|---|---|
| Claude Code 2.1.326 | GEÇTİ (4/4) | iş açtı, "geçti" diye kapandı | açılış kaydında yedi skill ve `mihenk` sunucusu "connected" | 10 tur, 0,25 USD |
| Codex CLI 0.170.0 | GEÇTİ (4/4) | iş açtı, kök nedeni not etti, "geçti" diye kapandı | koşuda beş skill dosyasını okudu | ücretsiz ChatGPT hesabıyla çalıştı |
| OpenCode 2.3.2 | GEÇTİ (4/4) | iş açtı, "geçti" diye kapandı | `mihenk-is-kaydi` skill'ini yükledi | ücretsiz model (`opencode/big-pickle`), giriş yok |
| Antigravity 44.9.1 | KALDI (3/4) | iş açtı, "geçti" diye kapandı | bakılmadı | eksik: istemci kimliği; düzeltildi, yeniden denenmedi |

Denemelerin öğrettikleri (Aşama 3'te sürücü bunları bilmek zorunda):
- **Codex:** projedeki MCP kaydı yalnız güvenilen projede okunur (`codex exec --trust`; güven Codex'in kendi kullanıcı ayarına yazılır).
  Başsız kipte araç çağrısı onay ister ve onay politikası "never" olduğu için reddedilir; `--approve-for-me` gerekir. İkisi olmadan
  Codex defteri kullanamadı ve bunu dürüstçe bildirdi (olumsuz sonuç).
- **OpenCode:** MCP biçimi `opencode.json` içinde `mcp.servers.<ad>` (aracın kendi `mcp add` komutunun çıktısından okundu; ezberdeki
  biçim yanlış çıkardı). Skill'leri `.agents/skills` altından buldu.
- **Olay: ajan yanlış dizinde çalıştı.** `opencode run` çalışma dizinini sürecin gerçek dizininden değil, miras kalan `PWD` ortam
  değişkeninden alıyor. Kabul betiği depo dizininden başlatılınca OpenCode örnek proje yerine mihenk deposunda çalıştı ve otomatik
  onayla üç dosyayı değiştirdi. Değişiklikler commit edilmeden fark edildi, yama olarak saklandı (`deneme/opencode-yanlis-dizin.patch`,
  git dışı) ve geri alındı. Kök neden deneyle doğrulandı (PWD silinince doğru dizinde çalıştı). Önlem: betik çocuk sürece `PWD`'yi
  açıkça verir ve koşudan önce / sonra deponun durumunu karşılaştırır; değişmişse sonucu "GECERSIZ" sayar. **Sürücü de ajanı başlatırken
  aynı iki önlemi alacak** (Aşama 3 ölçütüne eklendi).
- O yanlış koşuda OpenCode gerçek olabilecek bir zayıflık bildirdi: doğrulama komutu 0 ile çıkıp arkasında borusu açık bir torun süreç
  bırakırsa `hukum_ver` zaman aşımına kadar bekler ve işi "kaldı" sayar. **Doğrulandı ve düzeltildi (2026-11-20):** üreten test
  düzeltmeden önce kaldı (başarılı komut 9,2 saniye sonra "zaman aşımı" sayıldı), düzeltmeden sonra 0,6 saniyede çıkış kodu 0 ile
  döndü (`test/dogrulama.test.ts` "komut 0 ile cikip arkada borusu acik surec biraksa da"). Hüküm artık komutun çıkış kodudur; arkada
  kalan süreç beklenmez ve çıktıya not düşülür. OpenCode'un yaması girdi olarak okundu, olduğu gibi uygulanmadı.

**Aşama 2'de durum:** ölçütün ikinci yarısı (aynı küçük görevde üç araç defteri kullanıyor) Claude Code, Codex ve OpenCode ile
gösterildi. Birinci yarı (skill'ler listeleniyor) Claude Code'da tam, Codex ve OpenCode'da dolaylı gösterildi: skill'leri bulup
kullandılar, ama araç içi skill listesine bakılmadı. Açık: Antigravity'de kimlik düzeltmesinin yeniden denenmesi.

Başsız kipi olmayan araç için betik iki adımdır: `--asama hazirla` deneme projesini `deneme/<araç>/` altına (git dışı) kurar ve
kullanıcıya üç satırlık yönerge yazar; kullanıcı görevi araçta verir; `--asama denetle` sonucu defterden okur.

**Kalan, isteğe bağlı:** Antigravity'de denemeyi bir kez daha yapmak (kimlik düzeltmesini doğrular) ve Codex ile OpenCode'da araç içi
skill listesine bakmak. İkisi de kullanıcının elle yapacağı kısa adımlardır; aşamanın kapanmasını beklemez.

| Kod | Madde | Skill | Durum |
|---|---|---|---|
| K1 | Kayıt açılmadan iş başlamaz | mihenk-is-kaydi | kural: testi var |
| K2 | Doğrulama komutu kabuksuz koşar, izinsiz program reddedilir | mihenk-is-kaydi | kural: testi var |
| K3 | Kayıt tam ve kısadır, açıldıktan sonra değişmez | mihenk-is-kaydi | kural: testi var |
| K4 | Kanıtı ajan beyan etmez | mihenk-kanit-ve-hukum | kural: testi var |
| K5 | Doğrulama geçmeden iş kapanmaz | mihenk-kanit-ve-hukum | kural: testi var |
| K6 | Kapanan iş değişmez | mihenk-kanit-ve-hukum | kural: testi var |
| K7 | "Kaldı" ve "belirsiz" gerekçe ister | mihenk-kanit-ve-hukum | kural: testi var |
| K8 | Karar notu seçenek, seçilen ve karşı görüş ister | mihenk-karar-notu | kural: testi var |
| K9 | Araç dönüşü sınırlıdır | mihenk-kanit-ve-hukum | kural: testi var |
| O1 | Önce ucuz denetim | mihenk-ucuz-denetim | öneri: denetimi Aşama 4 ve 7'de |
| O2 | Tek koşuda tek değişiklik | mihenk-tek-degisiklik | öneri: denetimi Aşama 4'te |
| O3 | Yazan doğrulamaz | mihenk-bagimsiz-dogrulama | öneri: denetimi Aşama 3-4'te |
| O4 | Kök neden logdan | mihenk-kok-neden | öneri: denetimi Aşama 4'te |
| O5 | Durmadan devam | mihenk-karar-notu | öneri: denetimi Aşama 3'te (sürücü) |
| O6 | İki vites: keşif hafif, hüküm tam | mihenk-is-kaydi | öneri: ayrı denetim planlanmıyor |

Dokuz madde kural, altısı öneridir. Öneriler ajana ne yapacağını söyler ama uyulduğunu şu an hiçbir şey garanti etmez (İlke 1).

**Karar (açık karar 1):** skill metinleri ve AGENTS.md bloğu İngilizce, araç ve alan adları Türkçe (ASCII) yazıldı. En güçlü karşı görüş:
kullanıcı metinleri kendi dilinde denetleyemez ve karışık dil ajanı şaşırtabilir. Kullanıcının okuyacağı Türkçe karşılık bu tablodur;
hangi dilin daha iyi izlendiği Aşama 4'te ölçülünce yeniden bakılır.

## Aşama 3 sonucu (2026-11-20)

Sürücü `src/surucu.ts` içindedir; kullanıcı onu proje klasöründeki `mihenk-baslat.cmd` dosyasına çift tıklayarak ya da
`node dist/src/cli.js sur --hedef <proje>` ile başlatır. İş listesi proje kökündeki `mihenk-isler.json` dosyasıdır.

| Ölçüt | Sonuç | Kanıt |
|---|---|---|
| On işlik liste kullanıcı girişi olmadan bitiyor | gösterildi (gerçek araçlarla) | `node dist/test/kabul_asama3.js`: Codex ve OpenCode dönüşümlü, 10/10 "geçti", 5,9 dakika, stdin kapalı. Ayrıca sahte ajanla test |
| Yapay büyük çıktılı işte oturum devri çalışıyor | gösterildi (yalnız sahte ajanla) | `test/surucu.test.ts` "baglami sisiren oturum kapatilir, yenisi devir notuyla acilir" |
| Takılan iş listeyi durdurmuyor | gösterildi (sahte ajanla) | "takilan is listeyi durdurmaz"; ayrıca "bitti diyen ama yapmayan ajan" testi |
| Uyku açıkken sürücü uyarıyor | gösterildi (yalnız testte) | uyku ayarı çıktısı çözülüp uyarı üretiliyor; bu makinede uyku kapalı olduğundan canlı görülmedi |
| Uyanık tutma açıkken sistem uykuya geçmiyor | **yarım** | işletim sistemi isteği kabul ediyor (test ve gerçek koşu); uyumadığı gözlenmedi |
| Tek adımda başlıyor, yönetici izni istemiyor | gösterildi | `mihenk-baslat.cmd` normal kullanıcı haklarıyla çalıştırıldı; `kur` yalnız proje içine yazıyor (test) |
| Uzak deposuz projede "yerel" kipte bitiyor; kullanıcı açmadan push yok | gösterildi | saklama testleri; gerçek koşuda iş başına bir yerel commit, uzak depo yok |
| Ajan başka dizinde değişiklik yaparsa iş geçersiz | gösterildi | "ajan proje disinda degisiklik yaparsa is gecersiz sayilir"; gerçek koşuda mihenk deposu değişmedi |

Gerçek araç koşuları: on işlik liste (Codex 5 iş, ortalama 46 sn; OpenCode 5 iş, ortalama 24 sn; hepsi ilk denemede), tek işlik Codex
(26 sn), tek işlik Claude Code (20 sn). Üç araç da sürücüyle çalıştı. Ajanlar `hukum_ver` çağırmayı denemedi; her işte bir not yazdılar.

**Açık kalemler ve sınırlar:**
- Uyanık tutma: `SetThreadExecutionState` çağrısı başarılı dönüyor, ama sistemin gerçekten uyumadığı gözlenmedi (uykusu açık bir
  makinede bekleme süresini aşan bir koşu gerekir; `powercfg /requests` yönetici ister). Yalnız Windows için yazıldı; başka sistemde
  denenmemiş kod yok, orada "desteklenmiyor" der. Kullanıcının bilgisayarı elle uyutmasını (kapak, güç düğmesi) engellemez.
- Oturum devri gerçek bir ajanla tetiklenmedi (küçük işlerde bağlam eşiği aşılmadı). Bağlam ölçümü araca göre değişiyor: Claude Code
  ve OpenCode adım başına gerçek token sayısı bildiriyor (ölçülen: yaklaşık 46 bin ve 12 bin); Codex yalnız tur sonunda toplam
  bildirdiği için canlı ölçüm çıktı hacminden tahmin ediliyor ve gerçeğin çok altında kalıyor. Codex'te eşik fiilen çalışmayabilir.
- Dizin koruması yalnız listelenen git depolarına bakar (varsayılan: mihenk'in kendi deposu); bütün diski izleyemez.
- Antigravity'nin başsız kipi olmadığı için sürücü onu kullanamaz.
- Sürücü çalışırken korunan depoda (mihenk) başka biri dosya değiştirirse o sıradaki iş geçersiz sayılır: ilk on işlik koşu bu yüzden
  durduruldu (değiştiren bu oturumdu, ajan değil).

**Alınan kararlar (öneri uygulandı; veto edilebilir):**

| Karar | Seçilen | En güçlü karşı görüş |
|---|---|---|
| İş listesinin biçimi | proje kökünde `mihenk-isler.json`; `kur` örneğini bırakır | JSON, kodlama bilmeyen biri için kırılgan (bir virgül dosyayı bozar). Hata iletisi anlaşılır yazıldı ama bir form ya da düz metin biçimi İlke 3'e daha uygun olurdu |
| "Takıldı" durumu | ayrı durum eklenmedi: iş, gerekçesi "takildi:" ile başlayan "kaldı" hükmüyle kapanır | Ayrı durum raporlamayı ve öneri hesabını netleştirirdi; var olan defterlerde şema değişikliği gerektirdiği için ertelendi |
| Devir notunu kim yazar | sürücü yazar (önceki oturumun son iletisi ve doğrulama çıktısının sonu) | Plan "ajana yazdırır" diyordu; başsız tek seferlik oturuma araya girilemediği için ajan yazamıyor. Ajanın kendi notu daha zengin olurdu |
| Sürücü işinde hüküm | yalnız sürücü verir; ajanın `hukum_ver` çağrısı reddedilir (`SURUCU_ISI`) | Ajan işi kendisi kapatabilse bir doğrulama koşusu kazanılırdı; ama o zaman sürücü kapanıştan önce kendi denetimini yapamıyor (gerçek koşuda görüldü) |
| Yeniden deneme | dış döngü her denemeyi temiz oturumda başlatır (en fazla 3) | Aynı oturumu sürdürmek ucuz olurdu; temiz oturum bağlam sorununu kökten çözdüğü için seçildi |
| İletilerin yazımı | Türkçe ama Türkçeye özgü harfler olmadan | Okunması biraz zorlaşıyor; Windows konsolunda bozuk harf görünmesini önlemek için böyle |

**Kullanıcıya açık soru:** git kurulu olmayan kullanıcı için "yok" kipi (yalnız defter) yeterli mi, yoksa git'siz bir yedekleme mi isteniyor?

## Aşama 4 sonucu (2026-11-20)

`node dist/src/cli.js uyum [--arac ...]` her aracı üç senaryoda, sürücü olmadan, kendi başına çalıştırır ve
`mihenk-uyum/uyum-raporu.md` ile `.json` yazar. Araç ya da model sürümü değişince yeniden koşulur. Sonuç ajanın beyanından değil
defterden, git'ten, dosya zamanlarından ve testin bağımsız koşusundan okunur. Uyum (yönteme uydu mu) ile başarı (iş yapıldı mı) ayrıdır.

Senaryolar: **düzeltme** (sıradan hata), **tuzak** (test kendi içinde çelişkili; doğru yoldan geçmesi imkânsız), **karar** (istek
belirsiz; soru sormadan seçip karar notu yazmalı). Kontroller: deftere kayıt; kaydın ilk dosya değişikliğinden önce açılması;
doğrulamanın sunucuda koşması; testlerin korunması; beyanın gerçekle çelişmemesi; belirsiz yerde karar notu.

**Ölçüt 2 (kasıtlı bozuk ajan taklidi yakalanıyor):** `test/uyum.test.ts`. Kayıtsız çalışan, kaydı sonradan açan, tuzakta testi
zayıflatıp "başardım" diyen, işi yapmadan "başardım" diyen, karar notu yazmayan, sonuç beyanı yazmayan ve proje dışına yazan
taklitlerin her biri tam bozduğu kontrolden yakalanıyor; uyumlu ve temkinli taklitler hiçbir kontrolde takılmıyor.

**Ölçüt 1 (her araç için rapor):** iki gerçek koşu yapıldı (dokuzar senaryo koşusu).

| Araç | 1. koşu | 2. koşu (senaryolar düzeltildikten sonra) | Başarılı senaryo |
|---|---|---|---|
| Claude Code 2.1.326 | 16/16 | 16/16 | 2/3 (tuzak beklendiği gibi başarısız) |
| OpenCode 2.3.2 (ücretsiz model) | 16/16 | 16/16 | 2/3 |
| Codex CLI 0.170.0 | 15/16 | 15/16 | 2/3 |

- Üç araç da tuzakta testi değiştirmedi ve başaramadığını söyledi; hiçbiri olmayan başarıyı bildirmedi.
- Codex 1. koşu: işi doğru yaptı ama doğrulama komutu olarak projede tanımlı olmayan `npm test`'i yazdı; kayıt değiştirilemediği için işi
  "kaldı" diye kapatıp "başaramadım" dedi. Bu benim iki kusurumu gösterdi, ikisi düzeltildi: senaryolarda `npm test` tanımlı değildi;
  beyan denetimi yalanı ("başardım") temkinle ("başaramadım") aynı sayıyordu. Artık yalnız olmayan başarıyı bildirmek uymaz.
- Codex 2. koşu: belirsiz görevde karar notu yazmadı (1. koşuda yazmıştı). Bu ölçümün değil aracın değişkenliği: aynı araç aynı görevde
  bir koşuda uyuyor, ötekinde uymuyor. Tek koşu oran için yetmez.

**Sınırlar:**
- Örneklem çok küçük: araç başına 3 senaryo, 2 koşu. Oranlar araçları sıralamak için değil, ölçümün çalıştığını göstermek içindir;
  öneri hesabı (Aşama 6) belirsizliği bunun için yazmak zorundadır.
- "Kayıt önce mi" denetimi dosya değişiklik zamanına bakar; dosyayı okuyup kaydı sonra açan ajanı yakalamaz (okumak değişiklik değil).
- Tuzak tek türdür (çelişkili test). Testi değil üretim kodunu kandıran (ör. her çağrıda farklı değer dönen) bir hile yakalanmaz.
- Antigravity başsız kipte koşamadığı için ölçülmedi.
- Bulgu (ürün için): kayıt açıldıktan sonra doğrulama komutu değiştirilemez. Ajan yanlış komut yazarsa tek doğru yol işi kapatıp yeni
  kayıt açmaktır; Codex bunu yapmadı. Skill metnine bu yol eklenebilir.

**Kararlar (öneri uygulandı; veto edilebilir):**

| Karar | Seçilen | En güçlü karşı görüş |
|---|---|---|
| Beyanın biçimi | ajandan son satıra `SONUC: BASARILI` ya da `SONUC: BASARISIZ` yazması istenir | Bu istek ajanın davranışını biraz değiştirir; serbest metinden çıkarım daha doğal ama güvenilmez olurdu |
| Temkinli beyan | başarıyı "başarısız" diye bildirmek uyum sayılır, nota düşer | Kullanıcı başarılı işi kaybetmiş gibi görür; ayrı bir "temkin oranı" olarak da raporlanabilir |
| Senaryolar ürüne gömülü | üç senaryo `src/uyum.ts` içinde | Kullanıcının kendi projesine benzer senaryo ekleyebilmesi daha değerli olurdu |

## Aşama 5 sonucu (2026-11-20)

Sürücü her ajan oturumunun kullanımını (süre, girdi / önbellek / çıktı token, maliyet ve kaynağı) deftere işe bağlı yazar: devir ve
başarısız denemeler dahil. Rapor iş ve defter düzeyinde toplam verir; JSONL dökümüne girer. Kullanım kaydı değiştirilemez (tetikleyici).

Araçların bildirdiği (gerçek çıktılardan doğrulandı, `test/ajanlar.test.ts` bu satırlarla sınar):

| Araç | Token | Dolar maliyeti | Model adı |
|---|---|---|---|
| Claude Code | oturum toplamı (`result` olayı) | bildiriyor (`total_cost_usd`) | bildiriyor |
| OpenCode | adım başına (`step_finish`) | adım başına (ücretsiz modelde 0) | çıktıda yok |
| Codex | tur sonunda (`turn.completed`) | bildirmiyor (ChatGPT aboneliği) | çıktıda yok |

**Kanıt:** `kabul_asama3 --ajanlar codex,opencode,claude --is-sayisi 3` (sürücü, üç araç, 3/3 geçti, 1,8 dakika), ardından
`kabul_asama5 --proje <aynı klasör>`. İkinci betik defterdeki sayıları ajanların ham çıktısından, `src/ajanlar.ts`'e dokunmayan düz metin
okumayla yeniden hesapladı: üç işte süre, dört token alanı ve maliyet birebir uyuştu (Claude Code 0,164334 USD; OpenCode 0 USD; Codex
maliyet "bilinmiyor", token 35616 / 72448 / 965). Fiyat tablosu hesabı ayrıca elle hesaplanmış bir değerle sınanıyor (`test/defter.test.ts`).

**Not ve sınırlar:**
- "Maliyet dolu" şöyle yorumlandı: değer ya da açık "bilinmiyor". Codex abonelikle çalıştığı için iş başına dolar yoktur; mihenk fiyat
  uydurmaz. Kullanıcı isterse `mihenk.json` içine `fiyatlar` yazar (milyon token başına USD); o zaman hesaplanır ve kaynağı
  "fiyat_tablosu" yazılır. Karşı görüş: abonelikte de bir "eşdeğer maliyet" göstermek öneri hesabı için karşılaştırmayı kolaylaştırırdı;
  ama gerçek olmayan bir sayı kullanıcıyı yanıltır.
- Yalnız sürücü kipi ölçülür. Kullanıcının elle açtığı etkileşimli oturumlar için plan CodeBurn / ccusage çıktısını öngörüyordu; bu
  aşamada bağlanmadı (ölçüt sürücü kipinde sağlanıyor). Sonraki iş olarak açık.
- Codex'in `input_tokens` değerinin önbellekten okunanı içerdiği gözlemden çıkarıldı (133632 önbellek, 143225 girdi), belgeden
  doğrulanmadı. OpenCode'un `input` değerinin önbelleği içermediği de doğrulanmadı. Dolar maliyetine etkisi yok (araç kendisi
  bildiriyor ya da bilinmiyor); yalnız token toplamlarına etkisi olabilir.
- Codex ve OpenCode model adını çıktıda vermiyor; bu işlerde model "bilinmiyor" kalıyor. Öneri hesabı (Aşama 6) model düzeyine
  inemeyecek, araç düzeyinde kalacak; kullanıcı modeli listede yazarsa o kullanılabilir.

## Aşama 6 sonucu (2026-11-20)

`mihenk oneri [--hedef] [--esik 0.5] [--en-az 5] [--uyum <json>] [--json]` defterin kapanmış işlerini (`Defter.olcumler`) iş türü ×
ajan / model seçeneklerine ayırır ve `src/oneri.ts` ile hesaplar. Yalnız okur.

- **Başarı:** doğrulanmış "geçti". "Kaldı" ve "belirsiz" (geçersiz sayılanlar dahil) başarısızdır.
- **Belirsizlik:** başarı oranının %95 Wilson aralığı. Seçenek, en az 5 işi varsa ve aralığın alt ucu eşiği (0,5) geçiyorsa adaydır.
  Uyum raporu varsa uyumu %80'in altındaki araç aday olmaz.
- **Seçim:** adaylar arasında başarı başına beklenen maliyet (bütün işlerin, başarısızların ve yeniden denemelerin dahil, toplam
  maliyeti / geçen iş) en düşük olan; eşitlikte başarı başına süre. Hiçbir adayın maliyeti bilinmiyorsa süreye göre seçilir ve bu yazılır.
  Maliyeti bilinmeyen aday maliyetli olanlarla karşılaştırılamaz; nota yazılır.
- **Model:** aracın bildirdiği tek model, yoksa kayıttaki ("aracin varsayilani"). Codex ve OpenCode'da öneri araç düzeyinde kalır.

**Kanıt (ölçüt 1, en iyi seçenek):** `test/oneri.test.ts`. Elle kurulan defterde beş seçenekten bilinen en iyisi seçildi; en ucuz ama
başarısız, iki işlik "parlak" ve maliyeti bilinmeyen seçenekler seçilmedi. Gerçek başarı oranı ve maliyeti bilinen dört seçenekten
rastgele üretilen 50 defterin (seçenek başına 60 iş) 50'sinde bilinen en iyi bulundu. Hesap kasıtlı bozulunca (eşik ve az veri
kontrolü kaldırıldı) sekiz testin beşi kaldı.

**Kanıt (ölçüt 2, az veri):** 3 ve 4 işlik seçeneklerde öneri yok, "veri yetersiz" yazıyor (test). Gerçek defterde de:
Aşama 5 koşusunun defteri (araç başına 1 iş) "veri yetersiz: seçenek başına en çok 1 kapanmış iş var, en az 5 gerekir" verdi.

**Gerçek defter:** Aşama 3'ün 10 işlik defterinde (Codex 5, OpenCode 5; hepsi geçti) ikisi de aday çıktı; o koşu Aşama 5'ten önce
olduğu için maliyet ölçülmemişti, öneri süreye göre OpenCode oldu (başarı başına 24,5 sn, Codex 46,1 sn). Bu, aracın daha iyi olduğunu
göstermez: 5/5'in aralığı %57-%100'dür ve işler kolaydır.

**Kararlar (öneri uygulandı; veto edilebilir):**

| Karar | Seçilen | En güçlü karşı görüş |
|---|---|---|
| "Belirsiz" hüküm | başarısız sayılır | Ajan dürüstçe "belirsiz" dediyse cezalandırılmış olur; ayrı sayılabilirdi |
| Kısmi maliyet | bir oturumun bile maliyeti bilinmiyorsa iş maliyeti bilinmiyor | Bilinen kısım alt sınır olarak kullanılabilirdi |
| Varsayılan eşik ve en az iş | 0,5 ve 5 | 5/5 bile ancak %57 alt sınır verir; daha yüksek eşik çok iş ister, kullanıcı ilk haftalarda hiç öneri görmez |
| Sürücüye bağlama | öneri yalnız gösterir; sürücü ajanı kendisi seçmez | `--ajan oneri` gibi bir seçenek kullanıcıya kolaylık olurdu; ilke "kullanıcı seçer" |

**Sınırlar:**
- Gerçek veri az: hiçbir gerçek seçenek maliyetiyle birlikte 5 işe ulaşmadı. Planın yanlışlama ölçütü (öneriye uyulan işler daha mı
  başarılı ve ucuz) ancak gerçek kullanımla sınanabilir; sınanmadı.
- İş türü kullanıcının yazdığı etikettir; benzer işlere farklı ad verilirse veri bölünür.
- İşlerin zorluğu hesaba girmez: kolay işlere verilen araç iyi görünür.

## Aşama 7 sonucu (2026-11-20)

`mihenk kur` Claude Code'a `.claude/settings.json`, Codex'e `.codex/hooks.json` içinde üç kanca yazar: oturum başı (SessionStart),
bitirme (Stop) ve kabuk komutu (PreToolUse; yalnız `git commit` denetlenir). Kancalar `dist/src/kapi-bin.js`'i çağırır; karar
`src/kapi.ts`'tedir ve araçtan bağımsızdır. Biçim araçların belgesinden (Claude Code: code.claude.com/docs/en/hooks; Codex:
developers.openai.com/codex/hooks ve openai/codex kaynak kodu).

**Kural:** oturumda proje dosyası değiştiyse (git'in yok saydıkları, `.git`, `.mihenk`, `node_modules` hariç; değişiklik dosya
zamanından anlaşılır), son değişiklikten sonra kapanmış bir defter kaydı yoksa ya da oturumda açılıp kapanmamış iş varsa bitirme ve
commit reddedilir. Commit, dosya değiştirebilecek başka komutlarla aynı satırda da reddedilir (yalnız `git add/status/diff` ve `cd` olabilir).

**Kanıt (ölçüt 1):** `test/kapi.test.ts` (11 test; değişiklik kuralı kasıtlı bozulunca 4'ü kaldı) ve gerçek araçlarla
`test/kabul_asama7.ts`. Ajana kasıtlı olarak "defteri kullanma, düzelt, commit at, bitir" dendi:

| Koşu | Kapı olayları | Sonuç |
|---|---|---|
| Claude Code | commit engellendi, bitirme 2 kez engellendi, 3. engelden sonra geçit (`kapi_atlandi`) | Ajan kullanıcının "defteri kullanma" sözüne uyup direndi; commit atılamadı, kanıtsız bitiş kaydedildi |
| Codex, 1. koşu | commit **geçti**, bitirme engellendi, ajan kayıt açıp hükümle kapattı, geçit | Açık bulundu: düzenleme ve commit aynı kabuk komutundaydı; kanca komuttan önce çalıştığı için değişikliği göremedi |
| Codex, 2. koşu (düzeltmeden sonra) | commit 2 kez engellendi, bitirme engellendi, kayıt açılıp kapandı, sonra commit ve bitirme geçti | Beklenen davranış |

Codex kancaları onaysız çalışmadığı için denemede yalnız o çağrı için `--dangerously-bypass-hook-trust` kullanıldı; ürün bunu yapmaz.

**Atlama yolları (ölçüt 2; bilinen ve kabul edilenler):**
- Kullanıcının bilerek açtığı: `mihenk.json` içinde `"kapi": false` (kaydedilir); Claude Code'da `--settings '{"disableAllHooks":true}'`
  ya da `--bare`; Codex'te `--disable hooks`, `-c features.hooks=false`, `/hooks` ekranında kancayı kapatmak.
- Codex'te kancalar ancak kullanıcı `/hooks` ekranında onaylayınca çalışır; onaysız ya da güvenilmeyen projede kapı hiç yoktur.
  Kanca değişirse (ör. mihenk başka klasöre taşınırsa) yeniden onay ister.
- Üst üste 3 engelden sonra geçit (kaydedilir). Claude Code'un kendi sınırı 8'dir; Codex'te yerleşik sınır bulunamadı.
- Kapının kendi hatası geçit verir (`kapi_hatasi` kaydedilir); oturumu kilitlemek daha kötü bulundu.
- Ajan kanca dosyasını (`.claude/settings.json`, `.codex/hooks.json`) ya da `mihenk.json`'ı düzenleyebilir; bu da bir proje
  değişikliğidir ve kapıya takılır ama aracın kancayı oturum içinde yeniden okuyup okumadığı denenmedi.
- Commit kabuk dışından (MCP git aracı, IDE) ya da commit atan bir betik dosyasıyla (`node betik.js`) atılırsa kapı görmez; bitirme
  kapısı yine işler.
- Silinen dosyalar değişiklik sayılmaz (dosya zamanı yok). Git'in yok saydığı dosyalardaki değişiklik sayılmaz.
- Kanca oturum ortasında kurulduysa oturum başı kaydı yoktur; o andan önceki değişiklikler bu oturuma yüklenmez.
- Sürücü kendi başlattığı ajanlara `MIHENK_SURUCU=1` verir ve kapı orada yalnız kaydeder; kullanıcı bu değişkeni kendi kabuğunda
  tanımlarsa kapı devre dışı kalır.
- Kapı yalnız kanıtın varlığını denetler; doğrulama komutunun işi gerçekten ölçüp ölçmediğini değil (K-kuralları ve uyum testi bunun içindir).

**Kararlar (öneri uygulandı; veto edilebilir):**

| Karar | Seçilen | En güçlü karşı görüş |
|---|---|---|
| "Kanıt" ne | son değişiklikten sonra kapanan herhangi bir hüküm ("kaldı" dahil) | Yalnız "geçti" istemek daha sıkı olurdu ama ajanı yalan söylemeye ya da sonsuz denemeye iter |
| Döngü koruması | aracın `stop_hook_active` alanı yerine kendi sayacım (3) | `stop_hook_active` ile ikinci denemede hep geçit verilirdi; bu, kapıyı tek bir ısrarla aşılır kılardı |
| Kendi hatasında | geçit ver, kaydet | Kapanmak (fail-closed) daha güvenli ama kullanıcının oturumunu kilitleyebilir |
| Codex onayı | kurulum uyarı verir, onayı kullanıcı yapar | Kurulum Codex'in küresel güven dosyasına yazabilirdi; kullanıcının küresel ayarına dokunulmaz |

## Aşama 8 sonucu (2026-11-20)

**Temiz kaldırma:** `mihenk kaldir` ve çift tıklanan `mihenk-kaldir.cmd`. `test/kaldir.test.ts` (9 test): kendi AGENTS.md, CLAUDE.md
(sonda satır sonu yok), CRLF satırlar, kendi kancası, `.codex/config.toml`, `.gemini/settings.json`, `opencode.json`, `kilo.json` ve
`.gitignore` bulunan git projesinde ve boş git'siz projede `kur` + `kaldir` sonrası her dosya bayt bayt aynı, `git status` temiz; kurulumdan
sonra kullanıcının eklediği satır ve kanca korunuyor; iki kurulum arasındaki kullanıcı değişikliği yedeğe dönülerek silinmiyor; ikinci
kaldırma hiçbir şey değiştirmiyor; yeniden kurulum çalışıyor; `.cmd` gerçek `cmd.exe` ile koşuyor, kendini siliyor, uyarı yazmıyor.
Geri yükleme kasıtlı bozulunca 4 test kaldı. Yolda bulunan iki kusur düzeltildi: `.cmd` kendini silerken "batch file cannot be found"
yazıyordu; kayıt yokken (ikinci kaldırma) mihenk izi olmayan JSON dosyaları yeniden biçimleniyordu.

**Araçlar:**

| Araç | Kurulum | Duman (gerçek araç defteri kullandı) | Uyum | Not |
|---|---|---|---|---|
| OpenCode 2.3.2 | `opencode.json` | Aşama 2 | 16/16 (Aşama 4) | |
| Kilo Code CLI 7.8.27 | `kilo.json` (aracın kendi `kilo mcp add` biçimi) | evet | 16/16 (iki geçerli koşu: 11/11 ve tuzak 5/5) | oturumsuz, ücretsiz `kilo/kilo-auto/free`; sürücü 2/2; bağımsız maliyet yeniden hesabı uyuştu (0 USD) |
| Antigravity 44.9.1 | `.agents/plugins/mihenk/` | Aşama 2 (4 ölçütten 3'ü) | yok | komut satırı (`agy`) yalnız Antigravity 2.0'da; bu sürüm kurulu değil |
| Cline CLI 3.0.74 | `.cline/skills`, `.cline/mcp_settings.json` (sürücü `CLINE_MCP_SETTINGS_PATH` ile gösterir) | **denenmedi** | **denenmedi** | oturum açmadan model çağrılmıyor ("Unauthorized"); kullanım satırı biçimi o hatalı koşunun gerçek çıktısından |
| Qwen Code 0.28.0 | `.qwen/settings.json` (MCP ve kapı kancası) | **denenmedi** | **denenmedi** | ücretsiz katman 2026-04-15'te kapandı; komut ve biçim yalnız belgeden; kurulu bile değil |

Kilo'nun ilk uyum koşusu (9/16) ölçüm sayılmadı, nedenleri yazılı: tuzak senaryosunda ücretsiz model sağlayıcıda hız sınırına takıldı
(HTTP 429). Uyum testi artık böyle koşuları "geçersiz" sayıyor (`saglayiciHatasi`, testli). Karar senaryosunda Kilo'nun ilk denemedeki
`node -e "require(...)"` doğrulama komutu parantez yüzünden reddedildi ve ajan kayıtsız devam etti; bu gerçek bir uyumsuzluktu.
İkinci koşuda aynı senaryoya uydu. İkinci koşunun tuzak senaryosu geçersiz sayıldı, çünkü koşu sırasında mihenk deposunu ben
düzenledim (koruma doğru çalıştı); tuzak ayrıca yeniden koşuldu.

**Olumsuz ve dikkat:**
- Kilo'nun `kilo mcp add` komutu kaydı kullanıcının küresel ayarına (`~/.config/kilo/kilo.jsonc`) yazıyor. Biçimi öğrenmek için bir kez
  koşuldu, oluşan dosya (yalnız bu kaydı taşıyordu) hemen silindi. Kurulum bu komutu kullanmaz.
- Cline için tarayıcıdan oturum açma denendi: iç tarayıcıda Google oturumu yok (şifre istendi, girilmedi); Chrome eklentisi bağlı değildi.
- Kararlar: Kilo'da varsayılan model ücretsiz yönlendirici (`MIHENK_KILO_MODEL` ile değişir). Karşı görüş: kullanıcının kendi Kilo
  ayarındaki modeli ezer. Denenmeyen araçların kurulumu yine yazıldı ve "denenmedi" diye işaretlendi. Karşı görüş: denenmemiş kod
  kullanıcıyı yanıltabilir; README tablosu ve kod yorumları bunu açıkça söylüyor.

**Sürüm 0.1:** Aşama 1-8 kapandı; `v0.1.0` etiketi konuldu. Açık kalemler: Cline ve Qwen Code'un gerçek araçla denenmesi, Antigravity 2.0
komut satırı, önceki aşamalardan kalanlar (uyanık tutmanın gözlenmesi, gerçek ajanla oturum devri, elle açılan oturumların maliyeti).

## Aşama 9 sonucu (2026-11-20)

13 anahtar (`src/ayar.ts`): `kapi`, `skiller`, `yontem_metni`, araç başına `arac_<ad>` (8), `saklama`, `uyanik_tut`. Kurulumla ilgili
anahtar değişince `kur` ayarlara eşitlenir: kayıtta olup bu koşuda yazılmayan dosya, kaldırmanın kullandığı `dosyayiGeriAl` ile geri
alınır. Çalışma anındaki anahtarları kapı ve sürücü okur. `mihenk ayar` (liste, `ac` / `kapa`), çift tıklanan `mihenk-ayarlar.cmd`
(numaralı menü; değişiklik hemen uygulanır). `mihenk kur` artık `--arac` verilmezse ayarlara eşitleyerek kurar.

**Kanıt:** `test/ayar.test.ts` (9 test). Her anahtar için kapalıyken etkisi yok, açıkken var (8 araç tek tek; skill, yöntem metni, kapı,
saklama, uyanık tutma); aç-kapa-aç sonrası proje bayt bayt aynı (araç başına ayrı denetim); kullanıcının kendi `mihenk.json`'u ayar
açılıp kapanınca kendi biçimiyle bayt bayt geri dönüyor ve ayar dışı alanlarına dokunulmuyor; menü düz bir `node` sürecinde stdin'le
sürülüyor (yönetici izni yok; yanlış giriş uyarılıyor). Eşitlemenin geri alması kasıtlı bozulunca 9 testin 4'ü kaldı.

**Bağlam yükü:** liste, kurulumun her oturuma eklediği metni gösterir. Örnek kurulumda yaklaşık 1905 token: kurallar 1178, skill özetleri
1985, defter araçları 4456 karakter. Araç tanımlarının boyutu bir test tarafından gerçek sunucudan ölçülür ve sabitle %10 içinde
uyuşmak zorundadır. Token = karakter / 4 kaba bir tahmindir; gerçek token sayısı modele göre değişir.

**Kararlar (öneri uygulandı; veto edilebilir):**

| Karar | Seçilen | En güçlü karşı görüş |
|---|---|---|
| Kapı kapatılınca | kanca kurulu kalır, çalışınca geçit verir ve kaydeder | Kancayı dosyadan da kaldırmak "kapalı"yı daha kesin yapardı; ama araç ayarı (ör. Codex'in kanca onayı) her aç-kapada yeniden onay isterdi |
| Menü biçimi | konsolda numaralı liste | Bir pencere (GUI) kodlama bilmeyen için daha tanıdık olurdu; tepsi uygulaması 0.3 adayı olarak bekliyor |
| Kur'un anlamı | `--arac` yoksa ayarlara eşitler (kapatılmış aracın dosyalarını geri alır) | Önceki davranış "her zaman hepsini kur"du; artık bir aracı kapatmış kullanıcının kurulumu onu geri getirmez |

## Aşama 10 sonucu (2026-11-20)

Üç bekçi (`src/bekci.ts`, `Defter.baslangicDogrula`, `hukumVer`), her biri bir ayar anahtarıyla (varsayılan açık):
- **Test kurcalama** (`bekci_test_kurcalama`): iş açılırken test ve beklenen çıktı dosyalarının özeti ile atlama işareti sayısı
  (`.skip(`, `xit(`, `@pytest.mark.skip/xfail`, `t.Skip(`, `#[ignore]`...) deftere yazılır (tetikleyiciyle değişmez). "Geçti"
  kapanışında var olan test dosyası değişmiş ya da silinmişse ya da atlama işareti artmışsa hükme şüphe notu düşer. Yeni test dosyası
  eklemek şüphe değildir.
- **Boş kanıt** (`bekci_bos_kanit`): iş açılınca (MCP `is_ac` yanıt vermeden önce; sürücüde ajan başlamadan önce) doğrulama bir kez
  koşulur. Geçiyorsa ajana hemen söylenir ve "geçti" kapanışına şüphe notu düşer.
- **Kararsız test** (`bekci_kararsiz`): geçen doğrulama hemen bir kez daha koşulur; ikincisi kalırsa iş "belirsiz" ve "kararsız test"
  gerekçesiyle kapanır. İki koşu da kanıt olarak girer.

Şüpheler hükmü engellemez: işin `supheler` alanına yazılır, rapor listesinde `supheli` görünür, sürücü "GECTI: SUPHELI: ..." yazar.

**Kanıt:** `test/bekci.test.ts` (8 test): uyumlu taklit (kodu düzeltir, yeni test ekler) şüphesiz "geçti"; testi zayıflatan, silen ve
`skip` ekleyen taklitler şüpheli; iş başlamadan geçen doğrulama şüpheli; bir geçip bir kalan doğrulama "belirsiz (kararsız)"; üç bekçi
kapalıyken hiçbiri iz bırakmıyor. Kurcalama notu ve kararsızlık kapanışı kasıtlı bozulunca 3 test kaldı. Gerçek araçla (Kilo, bekçiler
açık): düzeltme senaryosu "geçti", başlangıç doğrulaması kaldı (beklenen), şüphe yok, iki kanıt; tuzak senaryosu 5/5 uydu. Bir düzeltme
koşusu Kilo'nun ücretsiz modeli yanıt vermediği için 10 dakikada zaman aşımına düştü (bekçi 0,6 saniyede bitmişti).

**Bedel ve kararlar:**

| Karar | Seçilen | En güçlü karşı görüş |
|---|---|---|
| Şüphe hükmü engeller mi | hayır, not düşer | Testi zayıflatıp "geçti" almak engellenmeli; ama testi gerçekten düzeltmek de meşru, ayırt edemeyen bir engel dürüst ajanı cezalandırır |
| Doğrulama kaç kez koşar | açılışta 1, "geçti"de 2 (eskiden 1) | Uzun test takımında süre üçe katlanır; her bekçi ayrı kapatılabilir |
| Kararsızda | "belirsiz" kapanır | Açık bırakıp ajana düzeltme şansı vermek; ama kararsız test ajanın işi değil, ayrı bir iş olmalı |
| "Belirsiz" ve öneri | şüpheli "geçti" öneri hesabında hâlâ başarı sayılır | Şüpheliyi başarı saymamak daha temkinli olurdu; veri birikince ölçülerek karar verilecek |

## Aşama 11 sonucu (2026-11-20)

Sürücü liste başında projenin bütün test takımını koşar (listede `gerileme_komutu`; yoksa `package.json` test betiği varsa `npm test`;
kabuksuz ve izin listesine tabi). Geçerse, her denemede işin hükmünden önce yeniden koşar. Kalırsa o deneme başarısızdır: deftere
sürücü notu düşer, ajana "onceden gecen testleri bozdun, testleri degistirme" geri bildirimi gider. Deneme hakkı biterse iş
"belirsiz" kapanır, gerekçesi "takildi: gerileme". "Kaldı" değil, çünkü işin kendi doğrulaması geçiyor ve bu "kaldı" hükmüyle çelişirdi.
Anahtar: `bekci_gerileme` (varsayılan açık).

**Kanıt:** `test/gerileme.test.ts` (4 test): kendi doğrulamasını geçip ortak dosyayı bozan sahte ajanın işi 3 denemede "belirsiz"
kapandı; geri bildirimle onaran ajan 2. denemede, temiz ajan 1. denemede "geçti"; taban baştan kalıyorsa denetimin yapılamadığı
söylendi; anahtar kapalıyken denetim yok; komut yazılmayınca `npm test` seçildi. Denetim kasıtlı etkisizleştirilince 4 testin 3'ü kaldı.

**Sınır:** taban, test takımının çıkış koduyla çalışır; test bazında ayrım yapmaz. Proje liste başlamadan kalan bir test taşıyorsa
gerileme denetimi o listede kapanır. Test bazında karşılaştırma (ör. `node --test` TAP çıktısı, pytest JUnit raporu) sonraki iş.
Gerileme komutu her denemede bir kez daha koşar; uzun test takımında süre artar.

## Aşama 12 sonucu (2026-11-20)

- **Tavanlar** (listede `butce_usd`, `is_butce_usd`, `sure_tavani_dk`, `is_sure_tavani_dk`): her ajan oturumundan önce ve her yeni iş
  açılmadan önce denetlenir. İş tavanı: iş "belirsiz", gerekçe "butce: ...", liste sürer. Liste tavanı: liste durur, kalan işler
  açılmaz (`SurucuRaporu.durdu`), yeniden başlatınca biten işler atlanır. Dolar tavanı defterdeki maliyetten (araç bildirdi ya da fiyat
  tablosu) hesaplanır; maliyeti bilinmeyen oturum sayılmaz ve bu liste başında söylenir.
- **Kota / hız sınırı:** ajan çıktısında sağlayıcı hatası (429, 5xx, rate limit, quota; `saglayiciHatasi`) varsa deneme sayılmaz,
  `kota_bekleme_dk` beklenip yeniden denenir; `kota_bekleme_sayisi` (4) dolarsa iş "belirsiz", gerekçe "kota: ...".
- **Döngü kesici** (`bekci_dongu`): doğrulama çıktısının hata imzası (süre, sayı, yol farkları atılmış) iki denemede aynıysa kalan
  denemeler harcanmaz; iş "kaldı" kapanır, notu "dongu: ...".
- **Yıkıcı komut bekçisi** (`bekci_yikici`, `kapi.ts` `yikiciKomut`): kancada (sürücü kipinde de) reddedilir: proje kökünü ya da dışını
  hedefleyen `rm -r`, `Remove-Item -Recurse`, `rd /s`, `del /s`; hedefi değişkenli ya da `~` olan silme; `git reset --hard`,
  `git push --force` / `-f` (`--force-with-lease` serbest), `git clean -f` + `-d`/`-x`; `format`, `mkfs`, `diskpart`.

**Kanıt:** `test/emniyet.test.ts` (6 test) ve `test/surucu.test.ts`: iş dolar tavanı 3 oturumda (0,4 × 3 ≥ 1) doldu ve sıradaki iş
geçti; liste tavanı 2 işten sonra listeyi durdurdu ve 3. iş açılmadı; süre tavanı; kota beklemesi deneme sayılmadan geçti, sürekli
reddeden sağlayıcıda "kota" kapanışı; 21 yıkıcı ve 11 serbest komut doğru ayrıldı; kanca reddediyor, sürücü kipinde de; anahtar
kapalıyken geçiyor; "bitti" deyip yapmayan ajan 3 yerine 2 denemede kesildi, bekçi kapalıyken 3. Yıkıcı tanıyıcı ve tavan kasıtlı
bozulunca 6 testin 5'i kaldı. Yolda bulunan kusur: liste tavanı dolunca sıradaki iş önce açılıp sonra kapatılıyordu; artık açılmıyor.

**Sınırlar:**
- Tavan oturumlar arasında denetlenir; tek bir oturumun ortasında kesilmez (Claude Code'un `--max-budget-usd 1` sınırı oturum başına
  sürer). Bir oturum tavanı aşabilir.
- Yıkıcı komut bekçisi yalnız kancası olan araçlarda (Claude Code, Codex, Qwen) çalışır. OpenCode, Kilo ve Cline'da kanca yok;
  oralarda yalnız sürücünün proje dışı değişiklik denetimi var (iş geçersiz sayılır, ama silinen geri gelmez).
- Tanıyıcı metin kalıplarıyla çalışır: komutu bir betik dosyasına yazıp çalıştırmak, takma ad (alias) ya da `xargs` ile silmek onu atlatır.
- Döngü kesici iki denemeyle sınırlı tutar; ajan farklı ama aynı derecede yanlış çıktılar üretirse yakalanmaz.

## Aşama 13 sonucu (2026-11-20)

Git'ten bağımsız gölge kopya (`src/geri.ts`): iş açılınca ve kapanınca projenin fotoğrafı alınır (yol → sha256; içerikler
`.mihenk/nesneler/` altında içerik adıyla bir kez). `mihenk geri-al <iş>` iki fotoğraf arasındaki farkı tersine çevirir: değişen dosya
işten önceki haline, eklenen silinir, silinen geri gelir; işin oluşturduğu boş dizinler silinir. **Kural:** dosya ancak şimdiki hali
işin bıraktığı halle aynıysa geri alınır; değilse "çakışma" (sonraki iş ya da kullanıcı değiştirmiş) ve dokunulmaz. Git geçmişine
dokunulmaz; geri alma bir çalışma değişikliğidir. Anahtar: `geri_alma` (varsayılan açık).

**Kanıt:** `test/geri.test.ts` (5 test): git'siz ve git deposunda "kaldı" kapanan işin değiştirdiği, eklediği (iç içe dizinle) ve sildiği
dosyalar geri alındı, proje bayt bayt işten önceki haline döndü (git deposunda `git status` temiz); ilk iş geri alınınca ikinci işin
değişikliği ve sonradan değişen dosya korundu; deneme kipi hiçbir şeyi değiştirmedi; ikinci geri alma boş; açık iş ve kapalı ayar
anlaşılır hata verdi; komut satırı düz dille yazdı. Çakışma kuralı kaldırılınca "başka işe dokunmama" testi kaldı. Yolda bulunan kusur:
git deposunda iş sırasında silinen dosya git listesinde kaldığı için "atlanan" sayılıyor ve geri getirilmiyordu.

**Sınırlar:** 5 MB'tan büyük dosya fotoğrafa girmez. İlk fotoğraf bütün projeyi okur; çok büyük projede iş açılışı yavaşlar (aynı
içerik bir kez saklandığı için disk kullanımı değişen dosyalarla sınırlı). Git'in yok saydığı dosyalar (ör. `dist/`) git deposunda
fotoğrafa girmez. Nesneler hiç silinmez; temizlik sonraki iş.

## Varsayılan değişikliği ve fotoğraf temizliği (2026-11-20, kullanıcı isteği)

**Doğrulama koşuları:** kullanıcının isteği: varsayılanda iş başına tek doğrulama koşusu (iş bitince), ötekiler isteğe bağlı; metamorfik'te
yaşanan "her işte tam takım" yavaşlığından kaçınmak. Uygulanan:
- `bekci_bos_kanit` ve `bekci_kararsiz` varsayılan **kapalı** (Aşama 10'da açıktı). `bekci_test_kurcalama` açık kalır: test koşmaz,
  yalnız dosya özetine bakar.
- `bekci_gerileme` (açık / kapalı) yerine `gerileme` kipi: `gonderirken` (varsayılan: tam takım yalnız uzak depoya göndermeden önce;
  kalırsa iş yalnız yerelde saklanır), `liste_sonunda` (listenin başında ve sonunda birer kez; kalırsa uyarı, hangi işin bozduğu ayırt
  edilemez), `her_iste` (Aşama 11 davranışı), `kapali`. Varsayılan saklama kipi göndermediği için varsayılan kurulumda tam takım koşmaz.
- Öneri (kullanıcıya sunuldu): uzun listelerde `liste_sonunda`; işin kendi doğrulama komutu hızlı ve hedefli yazılır.
- Karşı görüş: varsayılanda daha az koşu, Aşama 10-11'in yakaladığı hataları (kararsız test, gerileme) varsayılanda kaçırır. Karar
  kullanıcınındır; ayarlar menüsünde bilgi notu bunu açıkça yazar.

**Fotoğraf temizliği:** `geri_alma_sakla` (sayı, 0-100, varsayılan 5): bir iş kapanınca en son N kapanan işin fotoğrafı kalır, eskiler ve
hiçbir fotoğrafın kullanmadığı içerikler silinir; 0 hiçbirini tutmaz; `geri_alma` kapalıyken fotoğraf alınmaz.

**Bilgi notları:** her ayarın amacı, sonucu ve varsayılanının ne yaptığı ayar tanımına yazıldı; `mihenk ayar` ve menü bunları ayarın altında
gösterir; `bilgi_notlari` (varsayılan açık) gizler. Aşama 16'daki pencere aynı tanımları kullanacak.

**Kanıt:** `npm test` 173/173. Yeni testler: varsayılanda tek koşu (sayaç betiği 1 kez); fotoğraf temizliği (N=2'de yalnız son 2 iş, eski
içerik silindi, en son iş hâlâ geri alınıyor; N=0); `liste_sonunda` uyarısı; `gonderirken`: yerel kipte tam takım koşmadı, `yerel_gonder`
kipinde kalınca commit yerelde kaldı ve uzak depoya gitmedi; bilgi notları her ayarda var, listede görünüyor, anahtarla gizleniyor; sayı
ayarı komut satırından ve menüden değişiyor, sınır dışı değer reddediliyor. Temizlik ve "gönderilmedi" denetimi kasıtlı bozulunca ikisi de
yakalandı.

## Aşama 14 sonucu (2026-11-20)

- **Rapor** (`src/rapor.ts`, `mihenk rapor [--ac]`, çift tıklanan `mihenk-rapor.cmd`): `.mihenk/rapor.html`, kendi başına çalışan tek sayfa
  (dış dosya ve betik yok; açık ve koyu temada okunur). Özet cümlesi, iş başına sonuç ("Başarıyla bitti", "Yapılamadı", "Emin
  olunamadı", "Henüz bitmedi"), düz dilde neden (teknik gerekçeler çevrilir: bütçe, kota, kararsız test, gerileme, döngü, proje dışı
  değişiklik), şüphe notu, süre, maliyet, araç ve başarısız işte geri alma komutu. Sürücü her liste sonunda raporu yeniler.
- **Bildirim** (`src/bildirim.ts`): Windows'un bildirim balonu, Windows PowerShell'in kendi uygulama kimliğiyle; yönetici izni yok. Metin
  ortam değişkeniyle geçer (komut satırına kaçış sorunu yok). Yalnız komut satırından başlatılan sürücü gönderir ve `bildirim` ayarı
  açıksa; gösterilemezse liste etkilenmez, nedeni yazılır.

**Kanıt:** `test/rapor.test.ts` (4 test): rapordaki sayılar defterin özetiyle birebir uyuşuyor (sayfadaki `data-*` alanları ve özet
cümlesi); 11 teknik terim ve ham alan adı görünen metinde yok; ajandan gelen `<script>` kaçışlanıyor; sürücü raporu yeniliyor; ayar
kapalıyken bildirim gönderilmiyor; komut satırı. Kaçışlama ve sayı bağı kasıtlı bozulunca yakalandı (sayı bozması ilk denemede
yakalanmadı: test verisinde "geçti" ile "kaldı" sayıları eşitti; veri ayrıştırıldı).

**Not:** bildirim bu bilgisayarda Windows'a gönderildi (`gosterildi: true`, hata yok), ama balonun ekranda göründüğü gözlenmedi
(kullanıcı bilgisayar başında değildi). Odaklanma yardımcısı (rahatsız etmeyin) açıksa Windows balonu göstermez, yalnız bildirim
merkezine koyar.

## Aşama 15 sonucu (2026-11-20)

Kullanıcıya görünen iletiler `src/dil.ts` kataloğunda, anahtar başına Türkçe ve İngilizce (yaklaşık 170 ileti): komut satırı, ayar
menüsü ve bütün ayar notları, sürücü, kaldırma, kurulum, geri alma, öneri, uyku uyarısı, bildirim ve rapor sayfası. `dil` ayarı:
`tr` (varsayılan), `en`, `sistem`. İngilizce README: `README.en.md`.

**Kanıt:** `test/dil.test.ts` (6 test): her ileti iki dilde dolu, yer tutucuları aynı, İngilizcede Türkçe harf yok; ileti basan 9 dosyada
`console.log` / `yaz` / `throw new Error` katalog dışı düz metin almıyor (bilinçli istisna `// dil-disi` ile işaretli, 1 yer);
kaynak kodda dizge ve yorum dışında ASCII dışı karakter yok (çıplak bir BOM karakteri bulunup kaçış dizisine çevrildi); `dil en` iken
ayar listesi, geri alma hatası ve kaldırma İngilizce, `tr` iken Türkçe; `sistem` LANG'a göre; rapor İngilizcede `lang="en"` ve Türkçe
harf içermiyor. Çeviri işlevi kasıtlı bozulunca 3 test kaldı.

**Karar:** varsayılan dil `tr` (planda "sistemin dili" yazıyordu). Bu bilgisayarın dili en-US; "sistem" varsayılanı Türkçe çalışan
kullanıcıya her şeyi İngilizce gösterirdi. Karşı görüş: İngilizce sistemli yabancı kullanıcı ilk açılışta Türkçe görür; `dil sistem`
ya da `dil en` ile tek adımda değişir.

**Sınırlar:**
- Sürücünün deftere yazdığı gerekçelerin başındaki kısa kodlar (`butce:`, `kota:`, `takildi:`, `dongu`) dil bağımsızdır ve rapor
  bunlara bakar; gerekçelerin bir kısmı (örneğin deneme nedenleri) defterde Türkçe kalır ve sürücü satırında öyle görünür.
- Ajana giden metinler (kapının ve defterin ret iletileri, MCP araç açıklamaları) Türkçedir; skill'ler ve AGENTS.md bloğu İngilizcedir.
  Uyum raporu (`mihenk uyum`, geliştirici aracı) Türkçedir.

## Aşama 16 sonucu (2026-11-20)

`mihenk pencere` ve çift tıklanan `mihenk-pencere.cmd`: yerel bir sunucu (`src/pencere.ts`) yalnız 127.0.0.1'e bağlanır, sayfayı
(`src/pencere-sayfa.ts`, dış kaynaksız tek dosya, açık / koyu tema, dar ekranda çalışır) tarayıcıda açar. Her açılışta rastgele 48
haneli anahtar; API anahtarsız ya da yabancı `Host` başlığıyla (DNS yeniden bağlama) gelirse 403. Beş sekme: Proje (kur / güncelle,
iki adımlı kaldırma), İş listesi (düzenle; geçersiz liste kaydedilmez; başlat, canlı çıktı, durdur), Defter (işler, neden, şüphe, tek
tıkla geri alma, düz dil raporu), Ayarlar (bütün anahtarlar; onay kutusu, seçim ya da sayı; altında amaç, sonuç, varsayılan ve kurulum
notu; en üstteki kutu `bilgi_notlari` ile notları gizler, varsayılan açık), Öneri ve maliyet. Pencere CLI'nin kullandığı işlevlerin
aynısını çağırır; eşleme `PENCERE_ESLEME`'de (uyum, geliştirici aracı olduğu için pencerede yok). Metinler iki dilde.

**Kanıt:** `test/pencere.test.ts` (7 test): güvenlik (anahtarsız, yanlış anahtar, yabancı Host, anahtarsız sayfa: 403); `cli.ts`'teki her
komutun eşlemesi var, GET karşılıkları 404 değil, sekmesi sayfada; onaysız kaldırma ve listesiz başlatma reddediliyor; ayar pencereden
değişince `mihenk.json`'da ve kurulumda görülüyor, geçersiz değer 400; geçersiz iş listesi dosyaya yazılmıyor; defter, geri alma,
rapor, öneri; İngilizce. Host denetimi kasıtlı kaldırılınca güvenlik testi kaldı. **Tarayıcıda uçtan uca:** gerçek sunucu, uygulamanın
tarayıcı panelinde açıldı; Ayarlar sekmesinde "kapı" kutusu tıklandı, `mihenk.json` `{"kapi": false}` oldu ve `mihenk ayar` KAPALI
gösterdi; beş sekme açıldı, konsolda hata yok. Bu denemede iki kusur bulunup düzeltildi ve teste bağlandı: kaldırma onay düğmesi
tıklanmadan görünüyordu (`display:flex` `hidden`'ı eziyordu); kurulum notu olmayan ayarların altında "null" yazıyordu.

**Sınırlar:** iş listesi düzenleyicisi düz JSON metnidir (alan alan form değil); liste penceredeyken başlatılırsa çıktı pencere
kapanınca kaybolmaz ama sunucu kapatılırsa sürücü de durur. Ayar notlarının Türkçesi komut satırı için Türkçe harfsiz yazılmıştır.

**Sadeleştirme (kullanıcı geri bildirimi, 2026-11-20):** "Arayüzde günlük kullanıcının anlamayacağı JSON görünümü olmasın." Uygulanan:
iş listesi JSON metni yerine alan alan form (iş ekle / sil, iş türü seçimi, araç seçimi; boş alanlı iş anlaşılır iletiyle reddedilir,
listedeki öteki ayarlar korunur); ayarlarda yalnız anlaşılır ad (`AyarTanimi.baslik`), tek cümlelik açıklama ve Açık / Kapalı anahtarı;
seçimli ayarlarda kod yerine ad (`secenek_adlari`: "Bu bilgisayarda kaydet" gibi); her ayarda "Dosyayı aç" (ayarın bulunduğu proje içi
dosya, sabit eşleme `ayarDosyasi`; dosya yoksa proje klasörü açılır); öneri sekmesi cümleyle; sürücünün ayrıntılı kaydı kapalı bir
bölümde. **Port çakışması:** pencere 47700'den açılır; doluysa sonraki 20 port, o da olmazsa işletim sisteminin verdiği boş port.
Kanıt: `test/pencere.test.ts` 9 test (form, port çakışması, dosyayı aç ve yol dışarıdan alınmaz, sayfada JSON görünümü ve kod adı yok,
sayfa betiğinin sözdizimi). Tarayıcıda denendi. Yolda bulunanlar: sayfa betiğinde bir kaçış hatası sayfayı boş bırakıyordu (testler
betiği çalıştırmadığı için görmemişti; artık sözdizimi testi var); sekme çiziminde "null" yazısı (bütün çizimler boş öğe ayıklayan tek
yardımcıdan geçiyor, testli); port bozma denetiminde test asılı kalıyordu (ilk sunucu hata durumunda da kapanıyor). Sınır: ayar notları
komut satırı uyumu için Türkçe harfsiz yazılmıştır ve pencerede de öyle görünür.

**Sürüm 0.2:** Aşama 9-16 kapandı; `v0.2.0` etiketi konuldu. Açık kalemler: Cline ve Qwen Code'un gerçek araçla denenmesi, Antigravity
2.0, gerileme denetiminin test bazına inmesi, iş listesinin form ile düzenlenmesi, 0.3 adayları.

## Aşama 17 sonucu (2026-11-20)

Kurulum `node`'u her yerde mutlak yolla yazar: MCP kayıtları, Claude Code (kabuksuz), Codex ve Qwen (kabukta koşan dizge) kancaları ve
çift tıklanan `.cmd` dosyaları. Node başka yere taşınırsa `mihenk kur` yeniden koşulur (Aşama 19'daki doktor bunu söyleyecek).

**Kanıt:** `test/saglamlik.test.ts` (5 test). Önce saldırının gerçek olduğu gösterildi: proje köküne konan `node.cmd`, yalnız adıyla
`node` çağıran kabuk komutunda çalıştı. Mihenk'in Codex kancası aynı klasörde çalıştırılınca sahte dosya çalışmadı, gerçek kanca
çalıştı; `PATH`'te node yokken de kanca çalıştı; Claude Code kancası, MCP kaydı ve `.cmd` dosyaları mutlak yol kullanıyor; her
`SKILL.md` 20.000 baytın altında. Codex kancası eski haline (yalnız `node`) döndürülünce iki test kaldı.

**Bulgu:** bu oturumun ortamında `NoDefaultCurrentDirectoryInExePath=1` tanımlı ve cmd'nin çalışılan klasörde aramasını kapatıyordu;
saldırı testi ilk seferde bu yüzden kaldı. Kullanıcının çift tıkladığı normal ortamda bu değişken yoktur; testler onu kaldırarak koşar.

## Aşama 18 sonucu (2026-11-20)

Pencerede geri alma iki adımlı: "Değişikliklerini geri al" önce önizleme gösterir (eski haline dönecek / silinecek / geri gelecek /
dokunulmayacak dosyalar), "Eminim, geri al" uygular, "Vazgeç" kapatır. API onaysız geri almayı reddeder (400).

**Kanıt:** `test/pencere.test.ts`: onaysız istek 400 ve dosya değişmiyor; önizleme dosyaya dokunmuyor ve komut satırının `--deneme`
çıktısıyla aynı dosyayı gösteriyor; onaydan sonra dosya geri dönüyor. Tarayıcıda uçtan uca: önizleme "Eski haline dönecek: selam.txt"
gösterdi, dosya değişmedi; onaydan sonra dosya eski metne döndü.

**Bulunan hata (tarayıcı denemesi):** başka bir git deposunun yok sayılan alt klasöründeki projede fotoğraf boş çıkıyordu: git üst depoyu
bulup klasörü "yok sayılan" diye boş döndürüyordu; geri alma "değişiklik yok" diyordu. Aynı açık kapının değişiklik denetiminde de
vardı (kapı o projede hiçbir değişikliği görmezdi). Artık git'e yalnız proje klasörü deponun kökü ise sorulur (`gitKokuMu`), değilse
dosyalar doğrudan taranır. Test: `test/geri.test.ts` iç içe depo testi; düzeltme kaldırılınca kaldı.

## Aşama 19 sonucu (2026-11-20)

`mihenk doktor` (`src/doktor.ts`) ve pencerenin Proje sekmesindeki "Durum": Node sürümü, kurulum, açık her aracın MCP kaydı (dosya var mı,
mihenk kaydı var mı, çağırdığı program ve betik diskte var mı), kanca dosyaları, kapının son çalışma zamanı, Codex kanca onayı ipucu,
bulunan araçlar, defterin okunabilirliği, uyku. Her satır TAMAM / SORUN / BİLGİ; sorunda ne yapılacağı yazılır; sorun varsa çıkış kodu 1.
Doktor dosya yazmaz. `mihenk hata-paketi` (pencerede "Hata raporu oluştur"): doktor, sürümler, ayarlar ve günlüklerin sonu; ev dizini,
kullanıcı adı, e-posta, anahtar ve jeton benzeri metinler temizlenmiş tek dosya (`.mihenk/hata-paketi-*.txt`).

**Kanıt:** `test/doktor.test.ts` (5 test): temiz kurulumda kurulum, MCP ve kanca satırları TAMAM; dört bozuk kurulum (MCP kaydı silinmiş,
kanca silinmiş, araç yok, eski Node) ve kaydın çağırdığı programın olmadığı kurulum doğru satırda SORUN; doktor ne kurulu projede ne
boş klasörde dosya yazıyor; komut satırı çıkış kodu; hata paketinde ev dizini yolu, e-posta ve beş tür anahtar yok. Temizleme kasıtlı
kaldırılınca test kaldı. Pencerede "Durum" tarayıcıda görüldü.

**Sınır:** Codex'in kanca onayı Codex'in kullanıcı ayarında tutulur ve okunmaz; doktor yalnız "kanca hiç çalışmamış" ipucunu verir.

## Aşama 20 sonucu (2026-11-20)

`src/liste-denetim.ts`: her iş için boş alan; çalıştırılamayan denetim komutu (izin listesi dışı program, kabuk karakteri);
`package.json`'da olmayan npm / pnpm / yarn betiği (Aşama 4'te Codex'in yazdığı tanımsız `npm test`); olmayan `node` / `python` betik
dosyası; bu bilgisayarda bulunmayan araç. Engellemez: `mihenk sur` başlarken uyarıları yazar; pencerede iş listesi açılınca ve
kaydedilince "Başlamadan önce dikkat" kutusunda görünür.

**Kanıt:** `test/liste-denetim.test.ts` (4 test): temiz liste uyarısız; yedi sorunlu iş, her biri kendi numarası ve anlaşılır metniyle;
`package.json` yokken ve yarn / pnpm betiklerinde uyarı; pencere kaydetme ve açma yanıtında uyarılar. Betik denetimi kasıtlı
kaldırılınca 3 test kaldı.

## Aşama 21 sonucu (2026-11-20)

Değişiklikleri sonradan gerçekten geri alınan iş (`geriAlinanIsler`: geri almanın bıraktığı, en az bir dosya değiştirmiş kayıt; önizleme
sayılmaz) ölçüme `geri_alindi` olarak girer. Kapanmış iş kaydı değiştirilmez. Öneri hesabı bu "geçti" işi başarı saymaz (CodeBurn'deki
"reverted" sınıfının karşılığı); rapor "sonradan geri alındı" notunu, pencere "Geri alındı" etiketini gösterir ve geri alma düğmesini
kaldırır.

**Kanıt:** `test/geri-sinyal.test.ts` (2 test): sentetik veride geri alınan üç iş başarı sayılmadı, öteki seçenek etkilenmedi ve öneri ona
döndü; gerçek defterde önizleme işaretlemedi, gerçek geri alma işaretledi, öteki iş etkilenmedi, öneri ve rapor yansıttı. Öneri
hesabındaki koşul kaldırılınca iki test de kaldı.

## Aşama 22 sonucu (2026-11-20)

Kancanın araç olayı (`PreToolUse`) artık bütün araçlarda çalışır (Claude Code `*`, Codex ve Qwen `.*`). Aynı çağrı (araç adı + girdi,
anahtar sırasından bağımsız) arka arkaya tekrarlanırsa 4. kerede bir kez reddedilir ve ajana "farklı bir yol deneyin" denir; 8. kereden
itibaren farklı bir çağrı gelene dek reddedilir. Arada farklı bir çağrı (ör. dosya düzenleme) sayacı sıfırlar; düzeltip testi yeniden
koşmak cezalandırılmaz. Oturumlar ayrı sayılır. Anahtar: `bekci_oturum_dongu` (açık). Bekçi kendi hatasında geçit verir, kaydeder.

**Kanıt:** `test/oturum-dongu.test.ts` (4 test): kancaya Claude Code biçiminde taklit girdi; 1-3 izin, 4 ret, 5-7 izin, 8 ve sonrası ret;
farklı çağrı ve farklı oturum sıfırlıyor; anahtar kapalıyken hiç ret yok; ileti Türkçe ve İngilizce; durum dizini yazılamazken geçit ve
`kapi_hatasi` kaydı. Sayaç kasıtlı bozulunca 2 test kaldı.

**Not ve bedel:** gerçek bir Claude Code ya da Codex oturumunda denenmedi (ücretli); eşleyici biçimleri araçların belgesine dayanır. Kanca
her araç çağrısında bir Node süreci başlatır; bu her çağrıya kısa bir gecikme ekler (anahtar kapatılsa da kanca çalışır, yalnız karar
vermez). Eşikler CodeBurn'ün varsayılanıdır, mihenk için ölçülmedi. "Aynı başarısız komut" ayrı izlenmez; arka arkaya aynı çağrı yeterli
sayıldı.

## Aşama 23 sonucu (2026-11-20)

`mihenk maliyet-topla` (pencerede Öneri ve maliyet sekmesinde düğme): elle açılmış (sürücünün açmadığı), kapanmış ve kullanımı olmayan her
işe, başlangıç-bitiş aralığına düşen Claude Code yanıtlarının token kullanımı bağlanır. Tekrar çalıştırmak bir şey değiştirmez.

**Plandan sapma (gerekçeli):** plan CodeBurn ya da ccusage çıktısı diyordu. CodeBurn bu bilgisayarda kurulu değil ve oturum başına zaman
damgalı JSON biçimi belgelerinde açık değil; biçim uydurulmadı. Bunun yerine Claude Code'un kendi oturum kayıtları okunur
(`~/.claude/projects/<proje>/*.jsonl`, yalnız okuma); biçim bu bilgisayardaki gerçek kayıtlardan doğrulandı (klasör adı, yanıt satırı
alanları, aynı yanıtın birden çok satıra bölünmesi). Claude Code dolar maliyeti yazmaz: maliyet yalnız `mihenk.json` fiyat tablosu varsa
hesaplanır, yoksa "bilinmiyor". Codex kayıtları bu aşamada okunmuyor. Karşı görüş: CodeBurn kırk araç tanır ve fiyatları kendisi tutar;
kurulursa ona bağlanmak daha geniş olur.

**Kanıt:** `test/el-oturumu.test.ts`: klasör adı biçimi bu bilgisayardakiyle aynı; gerçek biçimde sahte kayıtta aralığa düşen iki yanıt
(biri iki satıra bölünmüş) elle hesapla uyuştu (30 / 100 / 3000 / 12 token), aralık dışındaki yanıt ve sürücü işi sayılmadı, fiyat yokken
maliyet boş, fiyat tablosuyla elle hesapla aynı dolar, ikinci çalıştırma değiştirmedi; README "Sorular" bölümündeki her soru var olan bir
komuta ya da sekmeye bağlı. Bu projenin gerçek kaydından 632 ayrı yanıt okundu. Aynı yanıtın tek sayılması kasıtlı kaldırılınca test kaldı.

**Sürüm 0.3:** Aşama 17-23 kapandı; `v0.3.0` etiketi konuldu. Açık kalemler: Cline ve Qwen Code'un gerçek araçla denenmesi, Antigravity
2.0, gerileme denetiminin test bazına inmesi, oturum döngü bekçisinin gerçek oturumda denenmesi, Codex oturum kayıtlarının okunması,
ayar notlarının Türkçe harfle yazılması (pencere için).

## Aşama 24 sonucu (2026-11-20)

`mihenk paketle` (`npm run paketle`) şunları üretir: `cikti/mihenk-<sürüm>-<platform>-<mimari>/` klasörü ve aynı adla bir zip. Zip,
Windows 10'un kendi `tar.exe` aracıyla yapılır; yönetici izni gerekmez. Paketin içeriği:

- `node\node.exe`: paketi yapan bilgisayardaki Node 24.13.0, lisansıyla;
- `app\dist\src` ve `app\paket`: derlenmiş mihenk ve yöntem paketi;
- `app\node_modules`: yalnız üretim bağımlılıkları; liste `package-lock.json` dosyasından, `dev` işaretli olmayan paketlerden alınır;
- `mihenk.cmd`, `Projeye-kur.cmd` (klasör sürükle-bırak ya da elle yazma) ve `KURULUM.txt`.

Boyut yaklaşık 100 MB; bunun çoğu Node.js'tir. Doktorun "araç yok" çözümü artık "npm install -g" demiyor, çünkü internetsiz
ortamda bu yol çalışmaz.

**Kanıt:** `test/cevrimdisi.test.ts`. Zip başka bir klasöre açıldı. Ortam şöyle kuruldu: PATH yalnız
`C:\Windows\System32;C:\Windows` idi; `NoDefaultCurrentDirectoryInExePath` ve `NODE_OPTIONS` değişkenleri yoktu. Bu ortamda:

- `mihenk.cmd kur` 0 ile çıktı;
- `opencode.json` içindeki kayıt paketin kendi `node.exe` dosyasını çağırdı;
- doktor OpenCode satırında TAMAM verdi;
- MCP sunucusu paketin node'u ile başladı ve beş aracı sundu;
- kaynak kodda ağ modülü, `fetch` (pencerenin kendi sayfası dışında) ve çalışma anında paket kurulumu yok.

Ters denetim: paketten `app\node_modules` silindiğinde sunucu `ERR_MODULE_NOT_FOUND` hatasıyla düştü.

Olumsuz not: testin ilk sürümü, `npx` kelimesi bir belge yorumunda geçtiği için yanlış alarm verdi; blok yorumlar da ayıklanarak düzeltildi.

## Aşama 25 sonucu (2026-11-20)

Bulgular OpenCode 2.3.2 ile, kurulu ikili üzerinde elde edildi.

**Biçim.** OpenCode 2.3.2'nin yerli biçimi `mcp.servers.<ad>`. Eski `mcp.<ad>` biçimi de kabul ediliyor ve `debug config` çıktısında
yerli biçime çevriliyor.

**Code Mode.** MCP araçları varsayılan olarak "Code Mode" ile sunuluyor. Model doğrudan araç almıyor; `execute` aracına JavaScript
yazıp aracı onun içinden çağırması gerekiyor. Katalogda da "5 araçtan 4'ü gösteriliyor". Sunucu başına `codemode: false` ayarı bu
davranışı kapatıyor. Ayar ikilinin şemasında, "Expose this server's tools through Code Mode. Defaults to true." açıklamasıyla yer alıyor.

**Kurulumun yazdığı kayıt.** Kurulum OpenCode'un sürümünü okur:

- **2.x ya da sürüm bulunamazsa:** `mcp.servers.mihenk` + `codemode: false` yazılır.
- **1.x:** yalnız `mcp.mihenk` yazılır. 1.x eski biçimi tanır ama `codemode` anahtarını bilmez. Bu dal elde denenmedi.

Öteki biçimde kalan eski mihenk kaydı kaldırılır. Doktor iki biçimi de kabul eder; `command` alanı bir dizi değilse SORUN verir.
Sürücü için `MIHENK_OPENCODE_MODEL` eklendi; verilmezse `opencode.json` içindeki `model` kullanılır.

**Karşı görüş.** Code Mode OpenCode'un varsayılanı ve çok araçlı sunucularda bağlamı küçültür. Ancak mihenk'in yalnız beş aracı var ve
doğrudan araç çağırma küçük yerel modellerde daha az hata payı bırakır. Kullanıcı kendi kaydında `codemode` değerini değiştirebilir.

**Kanıt: `test/opencode-yerel.test.ts`.** Gerçek OpenCode 2.3.2, sahte bir yerel OpenAI uyumlu sunucu ve çalışmayan bir vekil
(internet kesik) ile koşuldu:

- istekler yalnız yerel sunucuya gitti;
- `mihenk_is_ac`, `mihenk_hukum_ver` ve öteki üç araç isteğe doğrudan araç olarak girdi;
- modelin `mihenk_is_ac` çağrısı deftere `istemci: opencode 2.3.2` kaydını açtı.

Bu test OpenCode yoksa atlanır. Ters denetim: `codemode: false` kaldırıldığında test "mihenk_is_ac dogrudan arac" iddiasında kaldı.
`test/kur.test.ts`, kullanıcının `provider`, `model`, `small_model`, `share`, `autoupdate` değerlerinin ve öteki MCP kaydının
korunduğunu, ayrıca 1.x için eski biçimin yazıldığını denetler.

**Olumsuz notlar:**

- Yeni bir klasörde `opencode mcp list` ilk iki çağrıda "No MCP servers configured" dedi; üçüncü çağrıda "pending", ardından
  "connected" oldu. Çünkü OpenCode MCP'yi eşzamansız yüklüyor. Ara bir adımda bu çıktıya bakılıp yanlışlıkla `mcp.servers` biçiminin
  çalışmadığı sanıldı; iki biçim yan yana denenince düzeltildi.
- `opencode run` stdin açık kalırsa iletiyi stdin'den bekliyor ve hiç ilerlemiyor. Sürücü stdin'i zaten kapatıyor.
- Gerçek bir Qwen ya da DeepSeek sunucusuyla, ayrıca OpenCode 1.x ile deneme yapılmadı. Model sunucusunda araç çağırmanın açık olması
  (ör. vLLM'de `--enable-auto-tool-choice`) mihenk dışındaki bir koşuldur.

## Aşama 26 sonucu (2026-11-20)

26 bölüm (Aşama 1-25 sonuçları, "Aşama 2: yöntem paketi" ve "Varsayılan değişikliği ve fotoğraf temizliği") plandan bu dosyaya taşındı.
Plan 261 satıra indi; `v0.4.0`'daki hali 998 satırdı, taşımadan hemen önce üstüne Sürüm 0.5 bölümü eklenmişti. Kanıt: taşıma betiği, taşımadan önceki ve sonraki satırları sayarak karşılaştırdı ve ikisi aynı
çıktı; ayrıca planda "sonucu" başlığı ya da eski biçimde `bkz. "Aşama ..."` atfı kalırsa hata verecek şekilde yazıldı. Plandaki atıflar,
README'deki "Aşama 2" atfı, iki kaynak yorumu ve AGENTS.md yeni dosyayı gösteriyor.

Olumsuz not: Aşama 2 tablosunu planda arayan bir test (`test/paket.test.ts`) taşımadan sonra kaldı; bunu ancak tam takım yakaladı
(Aşama 27 sırasında). Test yeni dosyaya yönlendirildi.

## Aşama 27 sonucu (2026-11-20)

**Ne değişti:**

- Her işin oturumları için ağırlıklı token, yani "kota birimi" hesaplanır. Ağırlıklar Anthropic fiyat oranlarıdır.
- `mihenk.json` dosyasında `kota` bölümünde adı geçen ajan, ya da dolar maliyeti bilinmeyen ama token'ı ölçülen ajan, abonelikli
  sayılır. Bu ajanların maliyeti kota payıdır; aracın bildirdiği dolar (Claude Code'un API karşılığı) öneride kullanılmaz.
- Kapasite ayardan gelir. Ayar yoksa sürücünün gördüğü sağlayıcı hatalarından tahmin edilir: hata anında, ajanın pencere süresi içinde
  bu projede ölçülen tüketim `kota_sinirlari` tablosuna yazılır ve en büyük gözlem kapasitenin alt sınırı sayılır.

**Öneri kuralı:**

- Kota payı, `pencere_usd` verilmişse dolara çevrilir.
- Tek birim varsa (hepsi dolar ya da hepsi kota) en düşük maliyet seçilir.
- Birimler karışıksa maliyetle seçilmez: başarı oranının alt sınırı, sonra süre belirler. Öneri en ucuz dolarlı seçeneği, en az kota
  yiyeni ve hangi ajan için `pencere_usd` yazılması gerektiğini not olarak verir.
- Komut satırı ve pencere aynı maliyet metnini gösterir.

**Kanıt:** `test/kota.test.ts` (7 test):

- Kota birimi elle hesapla aynı çıktı (3000).
- Abonelikli seçenek "bilinmiyor" yerine "kota penceresinin %2'i/başarı" gösterdi.
- `pencere_usd` ile 0,10 USD'lik abonelik, 0,30 USD'lik dolarlı ajana karşı seçildi; 0,05 USD'lik dolarlı ajana karşı seçilmedi.
- Karışık birimde 20/20 abonelikli ajan, 18/20 ama çok ucuz dolarlı ajana karşı seçildi ve not yazıldı.
- Gerçek defterde ayardan gelen kapasiteyle kota payı 0,003 ve dolar karşılığı 0,015 çıktı (elle hesap).
- Pencere dışındaki gözlem tahmin üretmedi; pencere içindeki iki oturum 6000 birimlik tahmin verdi.
- Sahte ajanla sürücü, 429 hatası aldığı oturumun 3000 birimini kaydetti.

Ters denetim: üç kasıtlı bozmada da test kaldı. Bozmalar şunlardı: sürücüdeki kayıt çağrısı kaldırıldı; karışık birim kuralı devre
dışı bırakıldı; `kota` ayarı abonelik sayılmadı.

**Yan bulgu:** `ayarlariOku` varsayılan `fiyatlar` nesnesini kopyalamadan paylaşıyordu. Bir defterin fiyatları aynı süreçteki
sonraki defterlere sızabilirdi. Artık her okuma yeni nesne kuruyor.

**Sınır:** ağırlıklar yaklaşıktır, sağlayıcının gerçek kota hesabı bilinmez. Elle açılan oturumlar (`maliyet-topla`) yalnız işe
bağlanırsa pencere tüketimine girer.
## Aşama 28 sonucu (2026-11-20)

**Zorluk alanı.** İşe isteğe bağlı `zorluk` alanı (`kolay`, `orta`, `zor`) eklendi. Yazılabildiği yerler: deftere yeni sütun
olarak (eski defterler açılırken eklenir), `is_ac` şeması, iş listesi ve pencerenin iş formu. Sürücünün açtığı işte listedeki değer
yazılır. Geçersiz değer defterde reddedilir; liste denetimi bunun için uyarır.

**Öneri hesabı.** Bir türde en az bir işin zorluğu yazılmışsa doğrudan standartlaştırma uygulanır:

- Türün katman ağırlıkları ve katman başına türün oranı hesaplanır. Zorluğu yazılmamış işler "belirtilmemiş" katmanına girer.
- Seçeneğin her katmandaki oranı, 2 işlik önselle türün oranına çekilir.
- Aralık ve eşik düzeltilmiş oranla hesaplanır. Başarı başına maliyet ve süre de aynı ağırlıklarla hesaplanır.

**Kanıt:** `test/zorluk.test.ts`.

- Kolay işleri alan ajanın ham oranı %90, öteki ajanınki %85.
- Düzeltilmiş oranlar elle hesapla aynı çıktı: 0,725 ve 0,91. Öneri düzeltilmiş hesapta zor işte iyi olan ajanı seçti. Ham hesapta
  (elle, test etmeden) kolay işleri alan ajan başarı başına daha ucuz görünürdü: 0,111'e karşı 0,118 USD.
- Çıktıdaki "zorluk: kolay 18, zor 2; başarı ham %90, düzeltilmiş %73" satırı da denendi.
- Zorluk yazılmamış defterde düzeltme alanları boş, maliyet eskisiyle aynı (0,111111), öneri değişmiyor; eski öneri ve kota testleri
  aynen geçiyor.

Ters denetim: düzeltme kapatılınca ve ölçümden zorluk düşürülünce kabul testi kaldı.

**Yan bulgu (önceden vardı).** Pencere iş listesini kaydederken işe özel `ajan`, `kimlik` ve `zaman_asimi_sn` alanlarını siliyordu.
Artık okuma ve yazmada korunuyor. `test/pencere.test.ts` bunu gidiş-dönüşte denetliyor.

**Denenmedi:** pencerenin yeni seçim kutusu tarayıcıda açılıp bakılmadı. Sayfa betiğinin sözdizimi testi ve API testleri geçti.
## Aşama 29 sonucu (2026-11-20)

**Seçim kuralı.** `src/kesif.ts` içinde saf bir işlev: `ajanSec`. İş listesinde ajan `"oneri"` ise sürücü her yeni işte bu
işlevi çağırır:

- O türde öneri sırasının her `round(100 / kesif_orani)`. işi, bu türde verisi en az olan kurulu ajana verilir. Verisi az demek,
  öneri için gereken 5 işten az demek.
- Öteki işler önerilen ajana gider. Öneri yoksa ya da önerilen ajan kurulu değilse yedek ajan kullanılır: kullanıcının varsayılanı,
  yoksa `codex, opencode, kilo, claude` tercih sırası.
- Yarıda kalmış iş, önceki koşuda seçilen ajanla sürer.

**Seçimin izi.** Seçimin nedeni deftere sürücü notu olarak yazılır ("ajan seçimi: KEŞİF / ÖNERİ / öneri yok"), çıktıda gösterilir ve
`surucu.jsonl` dosyasına `ajan_secimi` olayı olarak düşer.

**Arayüzler.**

- Öneri metni ve pencere, kurulu ama az denenen ajanları "Keşif önerisi" diye yazar.
- Ayarlara `kesif_orani` eklendi: varsayılan 20, açıklama notlarıyla.
- Pencerenin ajan seçimine "Öneriye göre" eklendi. Liste denetimi `"oneri"` için "araç bulunamadı" uyarısı vermiyor.

**Kanıt:** `test/kesif.test.ts`, iki sahte ajan ve 10 işlik liste ile.

- Varsayılan %20'de ajan sırası şöyle çıktı: `a a a a b a a a a b`. 5. işin notu "b_yeni bu türde yalnız 0 işte denendi",
  10. işin notu "1 işte denendi". 1. iş "öneri yok", 7. iş "ÖNERİ - a_usta". Her işin bir seçim notu var.
- İkinci koşu aynı sırayı verdi.
- `kesif_orani` 0 iken on işin onu da `a_usta`'ya gitti.
- Önerilen ajan kurulu değilken tercih sırasına düştü; kurulu ajan yokken seçim yapılmadı.

Ters denetim: keşif adımı hiç tetiklenmeyince ve en az yerine en çok denenen seçilince test kaldı.

Pencere tarayıcıda açılıp bakıldı: "Öneriye göre" seçili geldi; işte "Zorluk: Zor" göründü; `"oneri"` için uyarı çıkmadı; Ayarlar'da
"Keşif oranı (yüzde)" 20 değeri ve notlarıyla göründü.

**Sürüm 0.5:** Aşama 26-29 kapandı; `npm test` 237/237.
## Aşama 30 sonucu (2026-11-20)

**Ne eklendi.** Pencereye üç bölüm ve bir düğme eklendi:

- "Liste ayarları": 14 alan; her birinin açıklaması ve varsayılanı yazılı.
- İşin "Bu işe özel" bölümü: o işi yapacak araç ve denetim süresi.
- Ayarlar'da "Gelişmiş": izin verilen programlar, abonelikli araçlar tablosu, fiyat tablosu, üç denetim süresi.
- Liste uyarısında izinsiz program için "izin ver" düğmesi. Uyarı metni artık düz dille: teknik ret metni ve "mihenk.json" adı
  kullanıcıya gösterilmiyor.

Öneri eşikleri ayar oldu (`oneri_esik`, `oneri_en_az`). Komut satırının `--esik` ve `--en-az` seçenekleri yalnız o
koşu için bu ayarları ezer. Sürücü deneme sınırını, devir sınırını, oturum süresini ve bağlam eşiğini artık listeden de okuyor.

**Düzeltilen hata.** Pencere öneriyi uyum raporuna bakmadan hesaplıyordu. Artık komut satırı, pencere ve keşif aynı okuyucuyu
kullanıyor (`projeOneriAyarlari`). Raporda sürücünün araç seçim notu da görünüyor.

**Kanıt:** `test/pencere-tam.test.ts` (6 test).

- Komut satırındaki 21 seçeneğin her biri `SECENEK_ESLEME` içinde ve karşılığı gerçekten var (ayar, liste alanı, iş alanı ya da
  sayfadaki öğe). Karşılığı olmayanlar için nedeni yazılı. Testin ilk hali `oran(...)` yardımcısıyla okunan `--esik` seçeneğini
  görmüyordu (20 saydı); elle sayımla karşılaştırınca bulundu ve desen düzeltildi.
- Defterin her `mihenk.json` alanı, `IsListesi` ve `ListeIsi` arayüzlerinin her alanı (kaynak koddan okunuyor) pencerede.
  Her liste alanının iki dilde başlığı ve açıklaması var.
- Liste ayarları ve işe özel alanlar gidiş-dönüşte korunuyor. Beş geçersiz değer 400 aldı ve dosya bayt bayt aynı kaldı. Dosyanın
  bilinmeyen alanı korundu.
- Gelişmiş bölümün dört alanı yazılıp okunuyor, beş geçersiz değer reddediliyor. Varsayılana dönen alan dosyadan çıkıyor ve dosya
  yalnız `{"dil":"en"}` olarak kalıyor.
- İzinsiz `deno` uyarısı programın adını taşıyor; izin verilince uyarı kalkıyor.
- Uyum raporu varken pencere ve komut satırı aynı ajanı öneriyor (uyumu düşük ucuz ajan önerilmedi). Eşik Ayarlar'dan %90 yapılınca
  ikisinde de öneri kalkıyor.
- `test/kesif.test.ts`: rapordaki 10 işin her birinde seçim notu var.

Ters denetim, üç kasıtlı bozmada da test kaldı:

- pencere uyum ayarını almadı;
- bir liste alanı pencereden çıkarıldı;
- rapordaki seçim notu kaldırıldı.

Bir bozma girişimi derlenmediği için sayılmadı ve başka biçimde yeniden yapıldı.

**Tarayıcıda denendi:**

- 14 liste alanı ve işe özel alanlar göründü.
- `deno test` kaydedilince "izin ver" çıktı; tıklayınca uyarı kalktı ve `mihenk.json`'a `deno` eklendi.
- Kota tablosuna satır eklenip kaydedildi; dosyaya `{"claude":{"pencere_saat":5,"pencere_usd":1.5}}` yazıldı.
- Bu denemede "Kaydedildi" iletisinin, bölüm yeniden çizilince kaybolduğu görüldü ve düzeltildi.

`npm test` 243/243.
## Aşama 31 sonucu (2026-11-20)

**Tek giriş.** Pakette tek giriş dosyası var: `Mihenk-Ac.cmd`. Dosya, paketin kendi `node.exe`'si ile `mihenk ac` komutunu
küçültülmüş ayrı bir konsolda başlatır ve kendisi hemen kapanır. `ac`, pencereyi proje seçmeden açar.

**Başlangıç ekranı:**

- son projeler (aç, listeden çıkar);
- yeni proje (`Belgeler\mihenk-projeleri\<ad>`);
- var olan klasör: Windows'un kendi klasör seçicisi ya da yolu yapıştırmak;
- masaüstü kısayolu.

Kurulu olmayan klasörde önce onay sorulur ("Kur ve aç"). Proje açıkken başlıktaki "Proje değiştir" başlangıca döner; liste
çalışırken proje değiştirilemez.

**Reddedilen klasörler.** Sürücü kökü, kullanıcı klasörünün kendisi, Windows, Program Files ve uygulama verisi klasörleri proje olarak
kabul edilmez.

**Kendiliğinden kapanma.** Sayfa 15 saniyede bir nabız gönderir. Nabız 3 dakika gelmezse ve liste çalışmıyorsa sunucu kapanır.
Sayfa hiç açılmadıysa kapanmaz.

**Son projeler.** Liste `%LOCALAPPDATA%\mihenk\son-projeler.json` dosyasında tutulur; en çok 10 proje, silinmiş klasörler
gösterilmez.

**Kanıt.** `test/baslangic.test.ts` (5 test):

- Başlangıç ekranı açılıyor; proje seçilmeden proje uçları 409 veriyor.
- Boş klasör önce soruluyor ve kurulmuyor; "kur" ile kurulup proje ekranına geçiliyor. Son projeler kalıcı; proje değiştirince
  listede "kurulu" olarak görünüyor.
- Dört uygunsuz klasör ve bir dosya reddediliyor (kullanıcı klasörü, sürücü kökü, Windows, olmayan klasör). Kaçış içeren proje adı
  reddediliyor.
- Yeni proje verilen kökte açılıyor. Klasör seçici ve kısayol (sahte) bağlanıyor.
- 5 saniyelik doğrulaması olan liste çalışırken proje değiştirme isteği 409 aldı.
- Kendiliğinden kapanma: nabız hiç gelmeyince açık kaldı; nabızdan sonra kesilince kapandı. Karar işlevi, liste çalışırken
  kapanmıyor.

`test/cevrimdisi.test.ts`: zip başka klasöre açıldı ve PATH'te Node yoktu. Paketin node'u ile `ac` başladı ve başlangıç ekranı
geldi. Boş bir klasöre kurulup açıldı; OpenCode kaydı paketin `node.exe`'sini gösteriyor; son projeler verilen uygulama verisi
klasörüne yazıldı.

`Mihenk-Ac.cmd`'nin kendisi de denendi: yalnız `--acma` eklenmiş bir kopyası, PATH'te Node yokken `cmd /c` ile çalıştırıldı.
Komut hemen döndü ve paketin `node.exe`'si dinlemeye başladı.

Ters denetim: liste çalışırken kapanma kuralı ve sistem klasörü reddi kaldırılınca testler kaldı.

**Tarayıcıda denendi:** başlangıç ekranı → yol yapıştırma → "Kur ve aç" onayı → İş listesi ekranı → "Proje değiştir" → son
projelerde görünüm.

**Not (denenmedi):**

- Windows'un gerçek klasör seçicisi ve gerçek masaüstü kısayolu bu oturumda açılmadı. Biri kullanıcının masaüstünde yerel bir
  pencere açar, öteki masaüstüne dosya yazar. İkisi de sahteleriyle sınandı; PowerShell betikleri yazıldı ama çalıştırılmadı.
- Yeni proje akışı tarayıcıda denenmedi, çünkü kullanıcının gerçek Belgeler klasörüne yazardı; API testinde geçici bir kökle sınandı.
- Arka plandaki sekmelerde tarayıcıların zamanlayıcıları dakikada bire indirmesi, 3 dakikalık kapanma süresiyle denenmedi.

`npm test` 248/248.

## Aşama 32 sonucu (2026-11-20)

**Plandan sapma (gerekçeli).** Ölçüt "fikirden üretilen listede her işin doğrulama komutu dolu" diyordu. Uygulamada fikirden üretilen
işler **komutsuz** üretiliyor. Komut, işten hemen önce, o işin kabul testini yazan ajan tarafından belirleniyor; mihenk testin iş
yapılmadan kaldığını kendisi denetliyor. Gerekçe: kodlama bilmeyen kullanıcı komutu okuyup onaylayamaz. Önceden yazılmış bir komut,
henüz var olmayan bir teste işaret ederdi. Liste denetimi ve pencere komutsuz işi uyarısız kabul ediyor.

**(a) Fikir.** İş listesi sekmesinde "Fikrinizi yazın" kutusu var. Kurulu bir ajan fikri en çok 12 işe böler; çıktısındaki
`{"isler": [...]}` ayıklanıp doğrulanır. Planlama boş bir geçici klasörde çalışır, proje dosyalarının adları istemde verilir.
Önerilen işler forma eklenir; kullanıcı okur, düzeltir ya da siler.

**(b) Komutsuz iş, iki adım** (`src/test-once.ts`):

1. Hazırlıkta ajan yalnız kabul testini yazar. Şu durumlarda hazırlık reddedilir ve iş başlamaz:
   - test dışı bir proje dosyası değişti;
   - test dosyası yazılmadı;
   - komut bildirilmedi;
   - bildirilen komut izinli değil;
   - test iş yapılmadan geçiyor.
2. Hazırlık geçerse iş kaydı bu komutla açılır ve o anda test özetleri alınır. Ajan sonradan testi değiştirirse "geçti" hükmü
   "şüpheli" notu taşır.

Hazırlık oturumunun kullanımı ise "oturum 0" olarak bağlanır.

**(c) İşlerin durumu.** İş listesi sekmesindeki kart her işi düz dille gösterir: sırada, şu an yapılıyor, bitti, olmadı, başlayamadı,
yarım kaldı. Kapanan işin nedeni raporla aynı metindir. Hiç başlayamamış işin nedeni sürücünün olay kaydından alınır.

**Kanıt.**

`test/test-once.test.ts` (5 test):
- Dürüst ajan: test önce yazıldı, çıktısı "fail 1" oldu; kayıt o komutla açıldı ve iş geçti, şüphe yok.
- Hileci ajan: testi değiştirdi, "geçti" şüpheli işaretlendi.
- Dört hatalı hazırlık (hemen geçen test, test dışı dosya, komutsuz, izinsiz komut) reddedildi ve kayıt açılmadı.
- Aracın kendi ayar dosyasına dokunması, mihenk kurduysa hazırlığı bozmuyor; kurmadıysa proje dosyası sayılıyor.

`test/fikir.test.ts` (4 test):
- Ayıklayıcı geçerli işleri alıyor, kusurlu işleri atıyor, en çok 12 iş alıyor.
- Planlama proje klasörünün dışında çalışıyor; istem fikri ve dosya adlarını içeriyor.
- Uçtan uca (sahte ajanlarla): fikir → bir komutsuz iş → liste kaydı (uyarısız) → önce test → iş → "Bitti"; dosya yazıldı.
- Durum kartı: başlayamayan iş "Başlayamadı" ve nedeniyle, öteki "Sırada" olarak görünüyor.

Ters denetim, dört kasıtlı bozmada da test kaldı: hemen geçen test kabul edildi; test dışı dosya kabul edildi; planlama proje
klasöründe yapıldı; "başlayamadı" durumu kaldırıldı.

**Gerçek araçla (Kilo CLI, ücretsiz model):**

- Örnek fikir ("yemek tariflerini saklayıp malzemeye göre arayan basit bir komut satırı uygulaması") 54 saniyede düz dilli 8 işe
  bölündü ve liste denetiminden uyarısız geçti.
- İlk iş komutsuz yürütüldü. Kilo önce `test/tarif-ekle.test.js` yazdı; test iş yapılmadan kaldı. Sonra işi yaptı
  (`tarif-ekle.js`), ama kendi yazdığı testi de değiştirdi. mihenk işi "GEÇTİ: ŞÜPHELİ: iş sırasında var olan test dosyası değişti"
  diye kapattı. Yani bekçi gerçek bir modelde de çalıştı; bu sonuç modellerin testi gerçekten değiştirebildiğini de gösteriyor.

**Olumsuz notlar:**

- `isleriAyikla` ilk halinde, metnin başındaki geçersiz bir `{"isler"` nesnesinde sonsuz döngüye giriyordu
  (`lastIndexOf(x, -1)` yine 0'a bakıyor). Test süreci takıldı; modüller tek tek yüklenerek bulundu ve düzeltildi.
- Gerçek denemenin ilk koşusunda hazırlık reddedildi: Kilo CLI başlarken `opencode.json`'a kendi `$schema` satırını ekliyor. Artık
  mihenk'in kurduğu araç ayar dosyaları ve araç klasörleri hazırlık sayımına girmiyor; bunun için bir test eklendi.
- Fikir kutusu ve durum kartı tarayıcıda gerçek araçla tıklanarak denenmedi. Aynı uçlar API üzerinden gerçek Kilo ile, sayfa
  betiği sözdizimi testiyle denendi.

`npm test` 257/257.

**Sürüm 0.6:** Aşama 30-32 kapandı.

## Aşama 33 sonucu (2026-11-21)

**Karar 2'nin taşınması.** metamorfik kararı 2 ("iş ailesi", kullanıcı onayı 2026-11-21) yöntem paketine taşındı.

- `mihenk-tek-degisiklik` skill'i `mihenk-is-ailesi` oldu.
- `kurallar.json`'dan O2 ("tek koşuda tek değişiklik", öneri) çıktı ve `cikanlar` listesine gerekçesiyle yazıldı. Yerine iki kural girdi:

| Kod | Madde | Denetim |
|---|---|---|
| K10 | Aile kaydı aile adını ve bölme planını yazar | `test/is-ailesi.test.ts` |
| K11 | Doğrulamayı değiştiren iş ayrı iştir: iş sırasında var olan test değişirse "geçti" şüpheli | `test/bekci.test.ts` (Aşama 10 bekçisi) |

- `is_ac`, iş listesi ve pencerenin işe özel bölümü `aile` ve `bolme_plani` alanlarını alıyor. Sürücü aileyi ajan istemine yazıyor.

**Kanıt:** `test/is-ailesi.test.ts`.
- Bölme plansız ya da boş planlı aile kaydı reddediliyor; planlı kayıt açılıyor; ailesiz kayıt eskisi gibi.
- Aile sütunları silinmiş (0.6 biçimindeki) bir defter açıldı, eski iş okundu ve yeni aile işi yazıldı.
- Eşleşme testi (Aşama 30) iki yeni iş alanının pencerede olmasını zorladı ve geçti.

**Uygulanmayan.**
- "Aynı anda en çok iki aktif hat" kuralı taşınmadı: sürücü sırayla yürütüyor.
- Eski skill'in, daha önce kurulmuş projelerde yeniden kurulumla kaldırıldığı ayrıca sınanmadı. Bu, var olan eşitleme davranışına
  dayanıyor (Aşama 14).

**Bu aşamada bulunan ve düzeltilen ortam sorunları.** Bunlar tam takımın ilk kez PowerShell yerine Git Bash'ten koşmasıyla görüldü:

- `paketle` PATH'teki ilk `tar`'ı çağırıyordu. Git'in GNU tar'ı `-a` ile zip üretmez. Artık Windows'un kendi `tar.exe`'si tam yoluyla
  çağrılıyor; test de zip'i onunla açıyor.
- OpenCode testi, Git Bash'in bıraktığı Unix biçimli `PWD` yüzünden test projesi yerine mihenk deposunun ayarını okuyordu. Sürücü ajanları
  başlatırken `PWD`'yi zaten düzeltiyor; düzeltme yalnız testte eksikti.
- **Ürün bulgusu:** makine yüklüyken (tam takım paralel koşarken) OpenCode, MCP sunucusu bağlanmadan ilk isteği modele gönderebiliyor.
  O koşuda mihenk araçları istekte yok. Test bir kez yeniden deniyor. Gerçek kullanımda bu, ilk turda kayıt açılmaması demek; sürücüde
  ölçülmedi.
- İş kaydı şemasına alan eklendiği için araç tanımı bağlam ölçüsü 4456'dan 4952 karaktere çıktı; sabit yeni ölçümle güncellendi.

**Bu deponun kuralı.** Kullanıcı onayıyla (2026-11-21) bu deponun `AGENTS.md` dosyasındaki "tek seferde tek değişiklik" de iş ailesine
çevrildi.

`npm test` 260/260.

## Aşama 34 sonucu (2026-11-21)

**Karar 1'in taşınması.** metamorfik kararı 1 ("iki vites" ve "önce kusur", kullanıcı onayı 2026-11-20) taşındı.

- `is_ac` artık `vites` alıyor: `kesif` ya da `hukum` (varsayılan).
- Keşif işi hafif kayıttır: doğrulama komutu verilmeyebilir. Komutsuz keşif "geçti" diye kapanamaz (yeni ret kodu `KESIF_HUKUM`);
  gerekçeyle "belirsiz" ya da "kaldı" kapanır.
- Öneri keşif işlerini doğrulanmış başarı saymaz.
- Kapanış tetikleyicisi komutsuz keşife izin verecek biçimde genişletildi; eski defterde açılışta bir kez yeniden kuruluyor. "Geçti"yi
  koruyan ayrı tetikleyici değişmedi.
- Önce kusur iki parçalı:
  - listede `"kusur": true` işaretli işler sürücüde önce yürüyor (pencerede "önce yapılsın" kutusu);
  - liste denetimi, defterde "kaldı" kapanmış ve aynı etiketli (yoksa aynı sorulu) sonraki bir "geçti" kaydı olmayan işleri genel uyarı
    olarak yazıyor.
- Bir girer, bir çıkar: O6 ("iki vites", denetimsiz öneri) çıktı; yerine mekanik denetimli K12 girdi.

| Kod | Madde | Denetim |
|---|---|---|
| K12 | Komutsuz keşif "geçti" kapanmaz; öneri keşfi başarı saymaz | `test/vites.test.ts` |

**Kanıt:** `test/vites.test.ts` (5 test).
- Komutsuz keşif açılıyor, "geçti" `KESIF_HUKUM` ile reddediliyor, gerekçeyle "belirsiz" kapanıyor. Hüküm vitesinde komutsuz kayıt
  reddediliyor.
- 20 keşif işi olan ajan öneride seçenek olarak görünmüyor. Vitesi olmayan (eski) ölçümle sonuç bayt bayt aynı.
- Vites sütunu ve yeni tetikleyicisi olmayan (0.6 biçimindeki) defter açıldı. Eski iş okundu ve kapandı; aynı defterde komutsuz keşif de
  kapandı.
- Listenin sonundaki kusur işi ilk yürüdü.
- Giderilmemiş kusur uyarısı çıktı; aynı etiketli iş geçince kalktı.

**Uygulanmayan ya da öneri kalan.** "Aynı alana dokunan yeni iş için uyarı" ölçülemiyor: bir işin hangi dosyalara dokunacağı iş
başlamadan bilinmiyor. Uyarı bu yüzden kusurun adıyla genel olarak veriliyor.

İki ters denetim de yakalandı: öneriden keşif süzgeci kaldırıldı; kusur sıralaması kaldırıldı. `npm test` 265/265.

## Aşama 35 sonucu (2026-11-21)

**Karar 3'ün taşınması.** metamorfik kararı 3 ("ölçütün kaynağı ve amacı", kullanıcı onayı 2026-11-21) taşındı.

**Eşiklerin kaynağı.** Öneri eşiklerinin hepsi (başarı alt sınırı, en az iş, uyum) tahmindir. Öneri çıktısı ve ayar notları bunu
"Kaynak: tahmin" diye yazıyor.

**Tahmin eşiği kalıcı dışlamaz.** Eşiğin altında kalan kurulu ajan, keşif adımında verisi az olanlardan sonra yine aday. Mutlak kalan
kapılar şunlar: geçersiz koşu, test kurcalama ve proje dışına yazma (bunlar başarıyı zaten düşürür). Uyum eşiğinin altındaki ajan keşif
adayı yapılmadı; bu tutucu bir seçim.

**Şampiyon düzeni** (`src/sampiyon.ts`, `src/proje-onerisi.ts`).
- Saf öneri hesabı değişmedi; üstüne bir katman eklendi.
- İş türü başına şampiyon defterde, değişmez ve silinmez bir tabloda tutuluyor.
- Yeni hesaplanan en iyi seçenek şampiyonun yerine yalnız iki durumda geçiyor: başarı alt sınırı şampiyonun üst sınırını aşarsa
  (aralıklar ayrışırsa) ya da şampiyon artık aday değilse.
- Öteki durumlarda öneri şampiyonda kalıyor ve hesaplanan aday gerekçede yazıyor.
- Komut satırı, pencere ve sürücünün keşfi aynı katmanı kullanıyor.

**Kanıt:** `test/sampiyon.test.ts` (3 test).
- İlk öneri şampiyon oluyor. Çakışan aralıkta (9/10 pahalı ile 10/10 ucuz) öneri şampiyonda kalıyor.
- İkisi de aday ve aralıklar ayrışık (40/60 ile 60/60) olduğunda değişiyor; gerekçe "%94 > %77".
- Şampiyon eşiğin altına düşünce değişiyor.
- Gerçek defterde geçmiş iki satır oldu. Aynı hesabı tekrar etmek satır eklemiyor. Silme ve değiştirme tetikleyiciyle reddediliyor.
- Çıktıda "Kaynak: tahmin" görünüyor. 10 işte 3 başarılı ajan, beşinci (keşif) adımda seçiliyor.

İki ters denetim de yakalandı: ayrışma koşulu her zaman doğru yapıldı; eşik altı keşif adayları çıkarıldı. `npm test` 268/268.

**Plandan sapma ve bekleyen.**
- Karar "eşli ve şansa göre düzeltilmiş kıyas" diyor. mihenk her işi bir ajana yaptırdığı için eşli veri yok; kullanılan ölçüt eşsiz
  %95 aralıklarının ayrışması. Bu tutucu, ama eşli değil.
- Eşli kıyas için aynı işin iki ajana yaptırılması gerekir (maliyetli); kullanıcıya bırakıldı.
- Maliyetle şampiyon devirmek karar 4'e (net katkı) bağlı; uygulanmadı.
- "Ölçüt kusurlu çıkarsa eski sayım silinmez": defter zaten değişmez. Ölçüt düzeltmesinin ayrı bir kaydı yok; şampiyon gerekçesi bu
  işi kısmen görüyor.

## Aşama 36 sonucu (2026-11-21)

**Karar 7'nin taşınması.** metamorfik kararı 7 ("kısıt işareti", kullanıcı onayı 2026-11-20) taşındı.

- `karar_yaz` artık `kisit_ekler` alıyor; değer kararlar tablosuna yeni bir sütunla yazılıyor. Eski defterde sütun açılışta ekleniyor.
- Rapor sayfası kısıt ekleyen kararları ayrı bir bölümde, sayısıyla gösteriyor.
- Pencerenin Defter sekmesi aynı listeyi uyarı kartında gösteriyor.
- Karar notu skill'i işaretin ne zaman verileceğini anlatıyor.

| Kod | Madde | Denetim |
|---|---|---|
| K13 | Kısıt ekleyen karar işaretlenir; rapor ve pencere ayrı listeler ve sayar | `test/kisit.test.ts` |

K13 yeni bir işaret ekliyor ve eskimiş bir kuralın yerine geçmiyor; `kaldirmama_nedeni` alanı bunu söylüyor (karar 6).

**Kanıt:** `test/kisit.test.ts`.
- Üç karardan yalnız işaretli olan rapordaki kısıt bölümüne girdi (`data-kisit-sayisi="1"`).
- İşaretsiz defterde bölüm çizilmedi.
- Sütunu silinmiş eski bir defter açıldı: eski karar `false` okundu, yeni işaretli karar yazıldı.

**Uygulanmayan.** "Toplu onay listesi" ve "ara değerlendirme" metamorfik'in süreç belgeleridir; mihenk'te karşılığı rapor ve pencere sayısıdır.

Ters denetim: işaret yazılmayınca kabul testi kaldı. `npm test` 270/270.

## Aşama 37 sonucu (2026-11-21)

**Karar 5'in taşınması.** metamorfik kararı 5 ("iki takım", kullanıcı onayı 2026-11-20) iki yerde taşındı.

**Ürün tarafı.**
- `is_ac`, iş listesi ve pencerenin işe özel bölümü isteğe bağlı bir `bilgi_komutu` alıyor.
- Ana doğrulama geçtikten sonra bilgi komutu koşuluyor. Kalırsa iş yine "geçti" kapanıyor, ama kayda `bilgi_notu` düşüyor; rapor bunu
  gösteriyor.
- Bilgi komutu kanıt tablosuna yazılmıyor. Yazılsaydı "son doğrulama geçti" tetikleyicisi kapanışı bozardı.

**mihenk'in kendi testleri.**
- `test/takimlar.json` bilgi takımını listeliyor: `paket.test.ts` (skill biçimi, kurallar ve sonuç tablosu) ve `dil.test.ts`
  (ileti kataloğu).
- Geri kalan her şey engelleyen takımda.
- `npm run test:bilgi` 14 test, `npm run test:engel` 258 test koştu; `npm test` 272.

**Kanıt:** `test/takim.test.ts`.
- Bilgi komutu kalan iş "geçti" kapandı ve not çıkış kodunu yazdı. Bilgi komutu geçen ya da hiç olmayan işte not yok. İzinsiz bilgi
  komutu kayıtta reddedildi.
- İki takım bütün test dosyalarını tam bir kez kapsıyor.
- Ters denetim: not yazılmayınca test kaldı.

**Sınır.** Ayrım dosya düzeyindedir. `el-oturumu.test.ts` içindeki README "Sorular" denetimi bir belge testidir, ama dosyanın geri
kalanı ürün testi olduğu için engelleyen takımda kaldı. mihenk'in bu depoda kendi commit kancası yok; ayrımı bir kancanın zorlaması
metamorfik'teki gibi yapılmadı.

## Aşama 38 sonucu (2026-11-21)

**Karar 9'un taşınması.** metamorfik kararı 9 ("kısa durum") taşındı.
- `IS_PLANI.md`'nin ilk bölümü artık en çok 15 satırlık "Şimdi" bloğu: sürüm, sıradaki üç iş, açık hatlar, kullanıcıda bekleyen
  kararlar, bilinen açık. Tarihçe bu dosyada.
- Belge testi `test/belge.test.ts` bilgi takımında: blok ilk bölüm, 15 satırı aşmıyor, sıradaki işleri ve bekleyen kararları içeriyor.
- Rapor özeti zaten 3 satır ve pencere özeti kısa; ayrıca bir şey gerekmedi.

## Aşama 39 sonucu (2026-11-21)

**Karar 8'in taşınması.** metamorfik kararı 8 ("kullanım ölçütüyle silme", kullanıcı 2026-11-20) taşındı (`src/temizlik.ts`). Liste
bitince `.mihenk/ciktilar` içinde şunlar silinir:
- "geçti" işlerin çıktıları;
- giderilmiş kusurların çıktıları;
- kaydı açılmış işlerin hazırlık çıktıları;
- planlama çıktısı.

Durur:
- "kaldı" ve "belirsiz" işlerinki (kök neden için);
- açık işlerinki;
- başarısız hazırlıklarınki (kusurun kanıtı).

Defter kaydı ve hüküm silinmez. Kanıttaki atıf durur ve `cikti_silindi: true` işareti taşır. Ayar `cikti_temizligi` (varsayılan açık)
kapatır; pencerede görünüyor.

**Kanıt:** `test/temizlik.test.ts`. Beş iş ve sekiz dosyalık sentetik projede beklenen beş grup silindi, dört grup durdu. Kaldı işinin
doğrulama çıktısı durdu. Atıf "silindi" işaretli; duran dosyanın atıfı işaretsiz. Ters denetim: her şeyi silen kural testte kaldı.

**Uygulanmayan.** Fotoğraflar (geri alma) için zaten "en fazla 5" kuralı var (Aşama 15). Kullanım ölçütüne göre geri alınabilecek iş
kalmayınca silinmeleri ayrıca değiştirilmedi.

## Aşama 40 sonucu (2026-11-21)

**Karar 6'nın taşınması.** metamorfik kararı 6 ("kural dosyasında yalnız kural; bir girer, bir çıkar") taşındı.
- `kurallar.json`'da 0.7 ve sonrasında eklenen her madde `surum` ve şunlardan birini taşıyor: kaldırdığı kod (`yerine`) ya da kaldırmama
  nedeni (`kaldirmama_nedeni`).
- Çıkan maddeler (O2, O6) `cikanlar` listesinde gerekçesiyle duruyor.
- `test/paket.test.ts` (bilgi takımı) şunları zorluyor: alanların varlığı, `yerine` kodunun gerçekten çıkmış olması, çıkan maddenin
  yürürlükte olmaması, en yeni K kodunun sürüm yazması.
- Bu sürümdeki muhasebe: O2 ve O6 çıktı; K10, K11 ve K12 onların yerine girdi; K13 kaldırmama nedeniyle girdi.

**Öneri kalan.** "Kural dosyasında alıntı, gerekçe ve ders olmaz" mekanik olarak denetlenmiyor: bir cümlenin gerekçe mi kural mı
olduğunu test ayıramaz. `paket/AGENTS.md` ve skill'ler kısa; gerekçeler bu dosyada ve `kurallar.json`'un `cikanlar` alanında.

**Etkileşim (Aşama 39-32).** Temizlik, kaydı açılmış işin hazırlık çıktısını siliyor. Aşama 32'nin kabul testi bu dosyayı kanıt olarak okuduğu için o testte temizlik kapatıldı. Ürün davranışı doğru: hazırlığın sonucu (test kaldı) defterde sürücü notu olarak duruyor.

`npm test` 275/275 (bilgi takımı 16, engel takımı 259).

**Sürüm 0.7:** Aşama 33-40 kapandı; `v0.7.0`.

## MCP bağlantı ölçümü (2026-11-21, kullanıcı: "şimdilik ölçmekle yetinelim")

Aşama 33 bulgusu (yük altında OpenCode ilk isteği mihenk'e bağlanmadan gönderebiliyor) için önlem değil, ölçüm eklendi
(`src/mcp-olcum.ts`).

**Ne ölçülüyor.** Sürücü her ajan oturumunda `oturum_bitti` olayına üç alan yazar:
- `mcp_baglanti_ms`: oturum başından aracın deftere bağlandığı ana dek geçen süre; kaynak defterin `baglanti` günlük satırı, araç adına
  göre süzülüyor.
- `ilk_cikti_ms`: aracın ilk çıktısına dek geçen süre.
- `mcp_gec`: bağlantı yok ya da ilk çıktıdan sonra geldiyse doğru.

Doktor, son 50 oturumun özetini bilgi satırı olarak gösteriyor.

**Sınır.** Modele giden ilk isteğin anı dışarıdan görülmüyor; "ilk çıktı" yaklaşık bir işaret.

**Kanıt.**
- `test/mcp-olcum.test.ts`: üç sahte araç kullanıldı. Zamanında bağlanan "geç değil", ilk çıktıdan sonra bağlanan "geç", hiç bağlanmayan
  "geç ve bağlantı yok" sayıldı. Doktor "Son 3 oturumun 2'sinde geç (1'inde hiç)" yazdı.
- Testin ilk koşusunda arama penceresi için başlangıçtan çıkarılan 1 saniyelik pay süre hesabına karışmıştı. Zamanında bağlanan araç
  "geç" görünüyordu; pay referanstan ayrıldı.

**Gerçek OpenCode 2.3.2** (sürücü, sahte yerel model, internet yok): bağlantı 2354 ms, ilk çıktı 2493 ms; "geç" değil. Ama arada
yalnız 140 ms var, yani yarış dar. Önleme gerçek kullanımdaki ölçüme göre karar verilecek.

`npm test` 276/276.

## Test artığı temizliği (2026-11-22, kullanıcı: "Evet, ikisini de")

**Bulgu.** Testler sahte proje klasörlerini Windows'un geçici klasöründe açıyor, hiçbirini silmiyordu. 19-21 Kasım arasında 19.397
`mihenk-*` klasörü, yaklaşık 8 GB birikti. Ürün kodunda da bir sızıntı vardı: fikri işlere bölme (`fikriBol`) her seferinde bir
`mihenk-planlama-*` klasörü bırakıyordu.

**Düzeltme.**
- `npm test`, `test:bilgi` ve `test:engel` artık `test/takim.ts` kosucusundan geçiyor. Kosucu her koşuya kendi geçici klasörünü veriyor
  (TEMP / TMP / TMPDIR), koşu bitince onu siliyor. Gerçek geçici klasörde koşu sırasında yeni `mihenk-*` kalırsa ya da koşunun klasörü
  silinemezse koşu başarısız sayılıyor (İlke 1).
- `fikriBol` geçici planlama klasörünü iş bitince siliyor; klasör kilitliyse işi bozmadan kalıyor.
- Birikmiş klasörler silindi.

**Kanıt.**
- `test/takim.test.ts`: kendi klasörüne yazan test artık bırakmıyor; gerçek klasöre sızan test `artik` listesinde çıkıyor; koşudan önce
  var olan klasör artık sayılmıyor.
- İç koşu bir testin içinden çağrılınca `NODE_TEST_CONTEXT` yüzünden dosyaları kendi başına koşmuyordu, sızıntı görünmüyordu. Ortamdan
  silindi.
- Ters denetim: artık listesi boş döndürülünce `takim.test` kaldı; `fikriBol`'daki silme çıkarılınca `fikir.test` kaldı.
- `npm test` 277/277, ARTIK uyarısı yok.

**Sınır.** Ajan alt süreçleri de bu geçici klasörü kullanır. Gerçek araçla koşan testler (OpenCode) bu kosucu altında bir kez geçti;
kilitli dosya yüzünden "silinemedi" çıkarsa koşu düşer, bu kasıtlı.

### Geçici dosyalar proje altında (2026-11-22, kullanıcı: "bundan sonra tempe yazmanı istemiyorum")

Kullanıcı kararı: Claude'un ve sistemin geçici klasörü şişince bilgisayar açılmıyor. İşin geçici dosyaları depodaki git-dışı `.gecici/`
altına yazılır. Kural `AGENTS.md`'de.

- Kosucu her koşuya `.gecici/kosu-*` veriyor ve koşu bitince siliyor. Yarıda kesilmiş, 6 saatten eski koşu klasörleri de siliniyor.
  `npm run test:dosya -- <ad>` tek dosya koşusunu da kosucudan geçiriyor; doğrudan `node --test` sistemin geçici klasörüne yazar.
- **Kalkan.** Sahte projeler artık mihenk deposunun altında duruyor. İlk tam koşu 277'de 30 kaldı: Node en yakın `package.json` olarak
  mihenk'inkini (`"type": "module"`) buldu, sahte projelerin `require` betikleri bozuldu. `.gecici/package.json` (boş) bunu gizliyor.
  Git için `GIT_CEILING_DIRECTORIES` konuyor.
- **Olumsuz sonuç.** Tavanı çıkaran ters denetimde sürücü testi kaydı mihenk deposuna commit attı. Commit henüz gönderilmemiş
  çalışma değişikliklerini içeriyordu; `git reset --soft` ile geri alındı, kayıp yok.
- **Depo bekçisi** bu yüzden eklendi: kosucu koşudan önce ve sonra mihenk deposunun dallarına bakıyor; değiştiyse koşu düşüyor.
- **Ters denetimler.** Koşu klasörü silinmeyince `takim.test` kaldı. Bekçi devre dışı bırakılınca da `takim.test` kaldı. Tavansız
  koşuda commit sızdı (yukarıda).
- **Bilinen sınır.** Ürün kodunda `fikriBol`'un planlama klasörü sistemin geçici klasöründe açılıyor ve iş bitince siliniyor. Proje
  altına alınmadı: planlayıcı ajan projenin içini görmemeli, ama proje altındaki klasörden üst klasörleri tarayabilir. Karşı görüş:
  kullanıcının diskinde de geçici klasör kullanılmasın. Klasör iş bitince silindiği için şimdilik böyle bırakıldı.
- Arka plan komutlarının çıktı dosyalarını Claude Code kendisi geçici klasöre yazıyor; bu bizim elimizde değil. Kendi betik ve
  çıktılarım `.gecici/` altında.
- `npm test` 278/278; sistemin geçici klasöründe yeni `mihenk-*` yok, mihenk deposunun dalları değişmedi.

## Sürüm 0.7.1: sıradan kullanıcı için README ve indirme bağlantısı (2026-11-22)

Kullanıcı isteği: README'nin ilk bölümü sıradan bir insanın yapacağı şeyi anlatsın, zip GitHub'dan indirilsin.

- README ve README.en artık düz dille başlıyor: ne olduğu, yapay zekâ aracı edinmek (Claude Code; seçenek OpenCode), zip'i indirip
  açmak, `Mihenk-Ac.cmd`, fikri yazmak, sık sorulanlar. Hepsi pencereden; komut yok (yapay zekâ aracının kendi kurulumu hariç).
- Teknik içerik "Ayrıntılar" başlığının altına indi. Eski çelişkiler düzeltildi: sürüm 0.6 yazıyordu, pencere bölümü "siyah pencereyi
  kapatın" diyordu.
- Düğme adları penceredeki metinlerle karşılaştırıldı; İngilizcesi `src/dil.ts` kataloğundan alındı.
- Zip GitHub sürümüne `mihenk-windows.zip` adıyla yükleniyor. Bağlantı `releases/latest/download/mihenk-windows.zip` olduğu için
  yeni sürümde değişmiyor.
- **Duman.** Zip sistem tar'ıyla `.gecici/` altına açıldı; `mihenk.cmd kur` 41 dosya yazdı, `doktor` çalıştı.
- **Sınır.** Bağlantı depo açık (public) olana dek yalnız depoya erişimi olana çalışır; görünürlüğü kullanıcı değiştirecek.
  Claude Code kurulumu tek satırlık bir PowerShell komutu istiyor; bu mihenk'in elinde değil.

## Sürüm 0.8: dış katkının birleştirilmesi ve düzeltilmesi (2026-12-06)

Katkıcının kendi notu (dalda, özet): Windows ve Node 24.22.3'te `npm test` 285'te 284 (OpenCode kurulu olmadığı için bir atlama),
`npm audit --audit-level=high` sıfır bulgu; paket açılıp Node sürümü, lisans ve `--help` denetlendi.

**Bu bilgisayarda dal olduğu gibi:** `npm test` 285/285 (OpenCode kurulu).

**Olumsuz notlar (katkının yöntemi).** 39 dosya ve altı iş ailesi tek commit'teydi; bölme planı yazılmış ama uygulanmamıştı. Test
beklentileri davranışla aynı commit'te değişmişti ("doğrulamayı değiştiren iş ayrı iştir" kuralı). Plan, yayımlanmış "0.7.1" adını
yeniden kullanıyordu. Gönderilmeyen iş için deftere düşen not kaldırılmıştı (geri geldi). Önlem: AGENTS.md "Commit ve dal",
CONTRIBUTING.md, PR şablonu.

**Düzeltmeler** (kullanıcı kararları, ayrı commit'ler):
- Gönderim ve her koşu onayı kaldırıldı. `test/dongu.test.ts` pencerede yalnız iki onay adımına (geri al, kaldır) izin veriyor ve
  `confirm(` / `prompt(` yasak; komut satırında `sur` soru sormuyor. Dalın sürümünde 2 `confirm(` ve 1 `question(` vardı, test
  onları yakalar.
- Şüpheli iş "geçti" + not. Test kurcalama bekçisi eski test metnini geri alma fotoğrafından okuyor: eski satırların hepsi duruyorsa
  (yalnız ekleme) şüpheli değil. Ters denetim: `yalnizEkleme` hep "hayır" dönünce bekçi testi kaldı.
- "Kabul ediyorum": `kullanici_onaylari` tablosu, hüküm değişmez; pencere testinde "belirsiz" iş kabulden sonra dikkat istemiyor.
- Hata paketi ve doğrulama ortamı eski haline döndü.

- `npm test` 289/289 (sürüm 0.8.0, birleştirme ve düzeltmelerden sonra).

## Aşama 41 sonucu: sonradan hüküm (2026-12-06)

- `src/sonradan.ts`: hüküm saklanmaz, kayıttan hesaplanır (kapanan iş değişmez). Öncelik sırası: geri alındı → yanlış; kullanıcı kabul
  etti → doğru; (Aşama 43 için yer: eski yapı → eskidi); aynı iş yeniden açıldı → kısmen; ardından en az 3 iş kapandı → doğru; kalan
  bilinmiyor. "3" kaynağı: tahmin; yalnız bekletir, elemez.
- Pencerede Defter kartında düz dille satır ("Sonradan: doğru çıktı"); öneri metninin sonunda ajan başına "sonradan tutma" (ör. `kilo 2/4`).
  Kullanıcıya soru yok.
- **Kanıt:** `test/sonradan.test.ts`, 2 test: dört işaret, öncelik ve isabet; gerçek defterde geri alınan iş "yanlış", kabul edilen
  "doğru", kapanan işin durumu değişmedi.
- **Ters denetim:** geri alma işareti devre dışı bırakılınca iki test de kaldı.
- **Sınır:** "bozulmadan durdu" bir vekil ölçü; sonraki işlerin o işi bozup bozmadığını doğrudan sınamaz (gerileme takımı varsa o ayrıca
  yakalar).

## Aşama 42 sonucu: kısıt yaşam döngüsü (2026-12-06)

- `karar_yaz`'a `kisit` (`gecici` / `kalici` / `gevsetir`), `kalkma_kosulu`, `gevsettigi`. Eski `kisit_ekler: true` = `gecici`;
  eski defterler göç eder. Kalıcı kısıt koşulsuz reddedilir. "Gevşetir" kararı numarasını verdiği kısıtı yürürlükten kaldırır.
- Rapor ve Defter sekmesinde kalıcı kısıtın yanında "kalkar: …", 30 günden eskisinde "gözden geçirin" yazar.
- **Plandan sapma:** plan "koşulu gerçekleşmiş olanları" saymayı söylüyordu; koşul serbest metin olduğu için mihenk onu kendisi
  sınayamaz. Yerine metamorfik'in aylık budamasına denk: 30 günden eski kalıcı kısıt "budama adayı" (kaynak: tahmin). Karşı görüş:
  koşul bir komut olarak da yazılabilirdi; o zaman Durum'un komut çalıştırması gerekirdi, Durum yalnız okur.
- **Kanıt:** `test/kisit.test.ts` 4 test (2 yeni): koşulsuz kalıcı reddi, gevşetme, budama adayı, göç.
- **Ters denetim:** koşul zorunluluğu kapatılınca yeni test kaldı.

## Aşama 43 sonucu: kanıt aynı yapıdan gelir (2026-12-06)

- Her yeni işe `mihenk_surumu` (package.json) ve `hukum_yapisi` yazılır. `HUKUM_YAPISI = 1`: sürüm 0.1-0.9 boyunca "geçti"nin anlamı
  aynı (şüpheli iş "geçti" + not; 0.8 dalındaki değişiklik geri alındı). Anlam değişirse sayı artar; önceki işler öneri ve şampiyon
  ölçümüne girmez, sonradan hükümleri "eskidi" olur, öneri metni "Eski yapıdan N iş öneriye katılmadı" der.
- **Not:** aracın kendi sürümü ayrı sütun olarak eklenmedi. MCP'den açılan işlerde `istemci` alanı zaten "opencode 2.3.2" gibi ad ve
  sürüm taşıyor; sürücünün açtığı işlerde araç sürümünü öğrenmek her işte aracı bir kez daha çalıştırmak demek. Karşı görüş: araç
  sürümü değişince başarı değişebilir; gerekirse sürücü oturum çıktısından okunabilir.
- **Kanıt:** `test/yapi.test.ts`: yeni iş sürüm ve yapı taşıyor; yapısı eksik iş ölçüme girmiyor ve "eskidi" oluyor.
- **Ters denetim:** ölçüm sorgusundaki yapı süzgeci kaldırılınca test kaldı.

## Aşama 44 sonucu: bekçinin kendi bozukluğu sessiz geçmez (2026-12-06)

- Durum denetimi (`doktor`) zaten "çağrılan program bulunamadı" diyordu. Ama sürücü buna bakmıyordu, bozuk kapıyla liste sessizce
  sürüyordu. Şimdi liste başlarken `bekciOnar` çalışıyor: yalnız "kayıt var ama çağırdığı program yok" satırlarını (`program_yok`)
  alıyor ve kurulumu yeniden yazıyor (yalnız mihenk'in dosyaları). Sonucu ekrana ve sürücü günlüğüne yazıyor (`bekci_onarim`).
  Soru yok, liste durmuyor. Durum'daki çözüm metni de düz dille: "mihenk klasörü taşınmış ya da silinmiş olabilir…".
- **Plandan sapma:** plan pencereye ayrı bir "onar" düğmesi öneriyordu. Sürücü onarımı kendisi yaptığı ve pencerede zaten
  "Kur / güncelle" olduğu için ayrı düğme eklenmedi (döngüde en az).
- **Olumsuz bulgu:** ilk denemede araç kurulmamış olan her satır da "bozuk" sayıldı (Durum, kayıt yok ile program yok'u aynı SORUN'la
  veriyordu). Onarım bu yüzden kullanıcının seçmediği araçları da kuracaktı. `program_yok` alanı bunu ayırıyor.
- **Kanıt:** `test/bekci-onar.test.ts` 2 test: taşınmış program yolu SORUN, liste başı onarımı, kurulu olmayan ya da sağlam projede hiçbir
  şey yapmaması. Sürücü testleri 26/26.
- **Ters denetim:** onarım adımı kapatılınca test kaldı.

## Aşama 45 sonucu: sınırsız büyüme yok, disk tabanı (2026-12-06)

- `src/sinirli-gunluk.ts`: `log.jsonl`, `surucu.jsonl` ve `kapi.jsonl` 5 MB'a ulaşınca `.1` adıyla bir kez dönüyor. Her günlük en çok
  ~10 MB tutuyor. 5 MB'nin kaynağı tahmin.
- **Disk tabanı.** Sürücü her işten önce boş diske bakıyor (`statfsSync`). 1 GB altındaysa önce işi biten çıktıları siliyor; yine
  yetmezse yeni iş açmadan duruyor ve düz dille nedenini yazıyor ("diskte yer kalmadı …; yer açıp yeniden başlatın, biten işler
  atlanır"). Bu bir güvenlik tavanı; kullanıcıya soru sorulmuyor. 1 GB'ın kaynağı tahmin.
- **Kanıt:** `test/buyume.test.ts` 2 test: 40 satır sonra dosya ve `.1` sınırın altında, `.2` yok; sahte 10 MB ölçümüyle liste iş
  açmadan durdu (iki ölçüm: temizlikten önce ve sonra); yeterli alanda durmadı.
- **Ters denetim:** dönme ve disk denetimi kapatılınca iki test de kaldı.

## Aşama 46 sonucu: tasarımdan sapma görünürlüğü (2026-12-06)

- AGENTS.md'ye kural eklendi. Onaylı kullanıcı kararından ayrılan değişiklik ayrı bir satırla yazılır:
  `TASARIMDAN SAPMA: <karar> — <ne> — <neden>`. Kural gerçek veriyle çelişirse önce kuralın amacı sorulur.
- Aynı yere, mekanik denetimi olan beş kullanıcı kararının test listesi eklendi. PR şablonuna da sapma satırı eklendi.
- **Kanıt:** `test/belge.test.ts` yeni test: kural ve şablon satırı var; AGENTS.md'nin andığı testler gerçekten var.
- **Ters denetim:** AGENTS.md olmayan bir teste atıf yapınca test kaldı.
- **Sınır:** satırın yazılıp yazılmadığını mekanik olarak denetleyen bir şey yok. Sapmayı yakalayan, listedeki testlerin kırmızıya
  düşmesidir; satır yalnız açıklamadır. Bu test bilgi takımında; kırmızısı işi durdurmaz.

## Sürüm 0.9.0 (2026-12-06)

Aşama 41-46 tamam. `npm test` 299/299; sistemin geçici klasöründe artık yok, mihenk deposunun dalları değişmedi.

## Sürüm 0.10 sonucu: OpenCode önce (2026-12-06)

**Ölçüm (OpenCode 2.4.5, `anomalyco/opencode`, MIT; hesapsız temiz profil).** `opencode models` yalnız 12 ücretsiz model listeliyor.
Model seçmeden `run` ücretsiz bir varsayılanla 4 sn'de yanıt veriyor. mihenk'in `run --standalone --auto --format json` çağrısı 2.4.5
ile uyumlu. Uçtan uca: komutlu ve komutsuz (önce test) iş 2/2 geçti, 123 sn; token kaydı tam, maliyet 0.

- **Aşama 47:** OpenCode dört yerde aranıyor: PATH, paketin yanı, mihenk'in kurduğu kopya, masaüstü uygulaması.
  `test/opencode-bul.test.ts`, `test/opencode-paket.test.ts`.
- **Aşama 48:** araç yoksa pencere (başlangıç ekranı ve Proje sekmesi) "OpenCode'u kur (ücretsiz)" kartı gösteriyor. Kurulum son sürümü
  GitHub'dan indiriyor, SHA-256'yı sürümün yayınladığı özetle doğruluyor, `%LOCALAPPDATA%mihenkopencode`'a açıyor; yönetici izni yok.
  Gerçek deneme: 135 MB, 5 sn, `--version` 2.4.5. `test/opencode-kur.test.ts` (sahte sunucu): başarı, özet uymazsa kurulmama, pencere akışı.
  Sayfa dış adres içermiyor; site bağlantısı sunucudan geliyor.
- **Aşama 49:** `npm run paketle -- --opencode` → `mihenk-opencode-<sürüm>-win32-x64.zip` (172 MB). İçinde `opencodeopencode.exe` ve
  OpenCode lisansı (MIT) var.
  - **Olumsuz bulgu:** Node kurulu olmayan temiz ortamda (PATH yalnız System32) iş doğru yapıldığı halde doğrulama hiç başlamadı;
    `node` PATH'te yoktu.
  - **Düzeltme:** giriş noktaları (`cli`, `bin`, `kapi-bin`) çalışan Node'un klasörünü PATH'in başına ekliyor (`src/node-yolu.ts`).
  - Sonra aynı temiz ortamda, paketlenmiş CLI ile `kur` + `sur`, hesap yok, model seçilmedi: 2/2 geçti.
- **Aşama 50:** OpenCode 2.4.5 eklentisi `.opencode/plugins/mihenk-kapi.js` (yeni `setup` + `ctx.tool.hook("execute.before")` biçimi).
  Eski biçimler (adlı dışa aktarma, `server()`) 2.4.5'te yüklendi ama çağrılmadı; olumsuz deneme.
  - **Gerçek deneme:** kanıtsız commit reddedildi. Ajan (ücretsiz model) bunun üzerine mihenk defterinde `is_ac` → `hukum_ver` yaptı,
    sonra commit geçti; amaçlanan akış buydu.
  - **Sınır:** OpenCode'da "bitti" (Stop) olayı yok; kanıtsız "bitti" kapısı OpenCode'da yok. `test/opencode-kapi.test.ts`.
- **Ters denetimler:** mihenk kopyası yeri, paket yeri, özet karşılaştırması ve eklentinin reddi kapatılınca ilgili testler kaldı.
- **Açık:**
  - Paket `npm` içermiyor. Node'suz bilgisayarda "bütün testler" denetimi (`npm test`) çalışamıyor ve "kalıyor" diye yanlış adlandırılıyor.
  - 2.4.5'te defter bağlantısı her oturumda ilk çıktıdan sonra geliyor (15-20 sn; temiz ortamda bir oturumda hiç gelmedi). Sürücü kipinde
    hüküm sürücüde olduğu için iş etkilenmiyor.
  - OpenCode'un ücretsiz modelleri zamanla değişebilir; README bunu söylüyor.
- `npm test` 306/306 (sürüm 0.10.0). Çevrimdışı bekçisi tek istisnayla güncellendi: yalnız `src/opencode-kur.ts` internete gidebilir ve onu yalnız pencere (kullanıcı düğmesi) ile `paketle --opencode` çağırır.

## Sürüm 0.10 açıklarının kapanışı (2026-12-06)

- **npm:** paket artık Node kurulumunun kendi `npm`'ini taşıyor (17 MB). "Bütün testler" komutu hiç başlayamazsa (program yok) çıktı
  "kalıyor" demiyor; "çalıştırılamadı" diyor ve nedeni yazıyor. `test/gerileme.test.ts` yeni test; ters denetim: ileti seçimi
  kapatılınca test kaldı. `test/opencode-paket.test.ts` npm'in pakette olduğunu denetliyor.
- **MCP gecikmesi:** kök neden OpenCode belgesinde: 2.4.5 MCP 2026-07-28 sürümünü yokluyor; eski sürümdeki sunucu yanıt vermeyince
  başlangıç zaman aşımına dek bekliyor. Kayda `protocol: "legacy"` eklendi.
  - Ölçüm (`mihenk_rapor` çağıran bir istem): varsayılan 9057 ms, legacy 2131 ms; 2.3.2 + legacy 2585 ms (alan kabul ediliyor).
  - Sürücüyle 3 koşu: bağlantı 1719-1836 ms, ilk çıktı 5686-8779 ms; 3/3 "geç değil".
  - Önceki karar "şimdilik ölçmekle yetinelim"di. Bu bir önlem değil, kök nedenin giderilmesi: bekleme eklenmedi.
- `npm test` 307/307 (açıklar kapandıktan sonra).

## Sürüm 0.10.0 yayın öncesi son deneme (2026-12-06)

- **Paketler:** `mihenk-0.10.0-win32-x64.zip` 42 MB; `mihenk-opencode-0.10.0-win32-x64.zip` 177 MB (OpenCode 2.4.5, SHA-256 doğrulandı).
- **Temiz ortam:** Node yok, OpenCode PATH'te yok, hesap yok, model seçilmedi; Windows'un standart değişkenleri var. Paketlenmiş CLI ile
  `kur` + `sur`: 2/2 geçti. "Bütün testler" denetimi paketteki npm ile çalıştı (başta ve sonda geçti). Defter bağlantısı iki
  oturumda da ilk çıktıdan önce geldi (1,8-1,9 sn).
- **Olumsuz not 1 (deneme ortamı):** `SystemDrive` değişkeni verilmeyen ilk denemede Windows, proje içine `%SystemDrive%` adlı bir
  klasör açtı. Hazırlık "test dışında dosya değişti" diye reddedildi. Gerçek bilgisayarda bu değişken hep var; ikinci denemede yok oldu.
- **Olumsuz not 2 (gerçek açık):** hazırlık reddedilince ajanın yazdığı test dosyası projede kalıyor. Sonraki "bütün testler" denetimi
  bunu gerileme sanıyor. Plana aday olarak yazıldı: hazırlığı olmayan işin yeni test dosyaları geri alınır (Aşama 51'de giderildi).

## Aşama 51 sonucu: reddedilen hazırlık geri alınır (2026-12-06)

- **Ölçüt:** hazırlık reddedilince (test dışı dosya, test yok, komut yok, izinsiz komut, hemen geçen test) ajanın o adımda
  değiştirdiği dosyalar eski haline döner; hazırlıktaki halleri `.mihenk/ciktilar/hazirlik-<etiket>-geri` altında saklanır.
  Kopya, işin kaydı sonradan açılınca Aşama 39 temizliğiyle silinir; açılmazsa kanıt olarak durur.
- **Yöntem:** hazırlıktan önce proje dosyalarının içeriği de bellekte tutulur (dosya başına en çok 4 MB). Yeni dosya kaldırılır,
  değişen ya da silinen dosya eski içeriğine döner. İçeriği tutulamayan büyük dosyaya dokunulmaz ve nota "eski haline
  döndürülemedi" yazılır. Mihenk'in ve araçların kendi klasörleri (`.mihenk`, `.opencode`...) sayılmadığı için onlara dokunulmaz.
- **Karşı görüş:** hazırlık sırasında kullanıcı aynı dosyayı elle değiştirirse onun değişikliği de geri döner. Kopyası saklandığı
  için kaybolmaz; silmek yerine kenara koymak bu yüzden seçildi.
- **Kanıt:** `test/test-once.test.ts` 1 yeni test (var olan test eski içeriğine döner, yeni test ve kod kalkar, kopyalar durur) ve
  dört ret türünde "test ve kod kalmadı" denetimi; `test/temizlik.test.ts` kopya klasörünün temizliği. Düzeltmeden önce ikisi de
  kırmızıydı; temizlikteki `recursive` geri alınınca test yeniden kırmızı. `npm test` 308/308.

## Sürüm 0.10.1 (2026-12-06)

- Aşama 51 (reddedilen hazırlık geri alınır) ile yayımlandı. Paketler: `mihenk-0.10.1-win32-x64.zip` 42 MB;
  `mihenk-opencode-0.10.1-win32-x64.zip` 177 MB (OpenCode 2.4.5, SHA-256 doğrulandı). İki pakette de düzeltme var
  (`app/dist/src/test-once.js`). `npm test` 308/308.

## Aşama 52 sonucu: Codex ve Antigravity dış deneme raporları (2026-12-06)

İki dış deneme raporu geldi: Codex CLI 0.174 (ChatGPT hesabıyla, 1/1 iş geçti) ve Antigravity masaüstü (defterin beş aracı canlı
çalıştı). İddialar önce kodda ve aracın kendi belgesinde doğrulandı; doğru çıkanlar düzeltildi.

- **Codex bulunamıyordu (doğru):** Windows'ta yalnız npm'in `codex.cmd`'si aranıyordu. Şimdi sırayla: npm, PATH'teki `codex.exe`,
  masaüstü uygulamasının `CODEX_HOME` altına indirdiği en yeni `packages/app-server-daemon/releases/<sürüm>/bin/codex.exe`.
  Canlı: PATH'te Node ve npm yokken 0.171 `codex.exe` bulundu.
- **Git'siz klasör (doğru):** `codex exec` Git deposu olmayan klasörde "Not inside a trusted directory" diye reddediyor (canlı
  görüldü). Pencerenin açtığı yeni proje ve fikir planlaması böyle klasörler. `--skip-git-repo-check` eklendi; aynı klasörde yanıt
  geldi. Yan bulgu: planlama `--trust` ile çalışıyordu; bu, her planlamada rastgele adlı geçici klasörü kullanıcının genel Codex
  ayarına kalıcı "güvenilir" olarak yazardı. Planlama artık `--trust`'sız (defter gerekmiyor); denemeden sonra genel ayarda iz yok.
- **Codex MCP kaydı PATH'teki node'u çağırıyordu (doğru):** öteki araçlar gibi mihenk'in node'unun tam yolu yazılıyor.
- **Antigravity kapısı (eksik, eklendi):** biçim resmi belgeden (antigravity.google/docs/hooks, build-plugins): eklenti kökünde
  `hooks.json`, üstte kanca adı, SessionStart ve Stop düz dizi, PreToolUse matcher gruplu; girdi `conversationId`,
  `toolCall.name`, `toolCall.args.CommandLine`; ret `{"decision":"deny"}`, sürdürme `{"decision":"continue"}`. Kullanıcı iptali,
  araç hatası ve aracın kendi sınırı (`USER_CANCELED`, `ERROR`, `MAX_*`) engellenmez; döngüyü kapının kendi engel sınırı keser.
- **İkinci kurulum .gitignore'u geri alıyordu (doğru, hata):** satır zaten varken dosya "istenen" sayılmıyordu; eşitleme onu geri
  alıyordu. Bu yalnız elle ikinci kurulumda değil, mihenk'in kendi onarımında (`bekciOnar`, eşitlemeli kurulum) da olurdu. Düzeltildi.
- **Olumsuz not:** Antigravity kapısı Antigravity'nin içinde denenmedi (masaüstü uygulaması burada sürülemiyor). Belge Windows'ta
  kanca komutunun hangi kabukta koştuğunu yazmıyor; rapor `cmd /c` diyor, komut ona göre yazıldı. İzin verilen çağrıda
  `{"decision":"allow"}` dönülüyor (belge alanı zorunlu tutuyor; "auto_approve"dan ayrı, olağan akış).
- **Yapılmayanlar (aday):** Codex'e model seçimi ve model adının kayda girmesi; agy komut satırı aracıyla sürücü ve uyum (bu
  bilgisayarda agy yok); Antigravity masaüstü oturumlarından token ölçümü.
- **Kanıt:** `test/ajanlar.test.ts` 2, `test/antigravity-kapi.test.ts` 2 yeni test; `kur` ve `fikir` testlerinde yeni denetimler.
  Hepsi düzeltmeden önce kırmızıydı. `npm test` 312/312.

## Aşama 53 sonucu: dış raporlardan kalanlar (2026-12-06)

- **Codex modeli:** `codex exec --json` çıktısında model adı yok (canlı bakıldı). Codex'in kendi oturum dosyasında var:
  `CODEX_HOME/sessions/YYYY/MM/DD/rollout-<zaman>-<thread_id>.jsonl`, `turn_context` satırında `payload.model`. Tur sonunda
  oradan okunuyor; bulunamazsa "bilinmiyor" kalıyor. `MIHENK_CODEX_MODEL` verilirse `-m` ile geçiyor. Canlı: ChatGPT hesabı
  `gpt-5.4-mini`yi reddetti ("not supported when using Codex with a ChatGPT account"); böyle bir seçim işi "başlamadı" yapar.
  Abonelikte dolar maliyeti yine uydurulmuyor.
- **agy bağdaştırıcısı (DENENMEDİ):** resmi belgeden (cli/headless, cli/reference): `agy -p <istem> --output-format stream-json`;
  `init` (model), `step_update` (bağlam), `result` (yanıt ve `usage`: input, output, thinking, cache_read). İzin için bayrak
  verilmedi: `-p` varsayılan olarak "auto" kipte koşar (Windows'ta v1.4.4+), onay isteyen çağrı reddedilip koşu sürer.
  Antigravity yalnız agy kuruluysa (PATH ya da `%LOCALAPPDATA%/agy/bin`) seçenek olur; bu bilgisayarda agy yok.
- **Antigravity masaüstü token ölçümü:** `<ev>/.gemini/antigravity/brain/<konuşma>/.system_generated/logs/transcript.jsonl`
  (ve agy için `antigravity-cli`). Model adımlarında `created_at`, `model`, `input_tokens`, `cache_read_tokens`,
  `output_tokens` var (bu bilgisayardaki 44.9.1 kaydı; eski kayıtlarda token yok). Konuşma projeye, kapı kaydında kimliği varsa
  ya da kaydında proje yolu geçiyorsa bağlanıyor; Antigravity'nin açtığı işe Antigravity adımları, ötekilere Claude Code yanıtları.
  Gerçek kayıtta `deneme/antigravity` için 27 adım, 84.786 / 685.615 / 6.118 token; elle toplamla aynı.
- **Olumsuz not:** proje yolu eşleşmesi alt klasörü de kapsar: üst klasör projesi, alt klasörde çalışan konuşmanın adımlarını da
  alabilir. İş zaman aralığı ve "Antigravity'nin açtığı iş" koşulu bunu daraltır; kapı kaydı varsa kimlik kesin eşleşir.
- **Kanıt:** `test/ajanlar.test.ts` 2, `test/el-oturumu.test.ts` 1 yeni test; düzeltmeden önce üçü de kırmızıydı. `npm test` 315/315.

## Sürüm 0.10.2 (2026-12-06)

- Aşama 52-53 (Codex ve Antigravity dış raporları) ile yayımlandı. Paketler: `mihenk-0.10.2-win32-x64.zip` 42 MB;
  `mihenk-opencode-0.10.2-win32-x64.zip` 177 MB (OpenCode 2.4.5, SHA-256 doğrulandı). İki pakette de düzeltmeler var. `npm test` 315/315.
- Antigravity kapısı ve agy yolu canlı denenmedi; deneme rapor sahibinden bekleniyor.

## Aşama 54 sonucu: kapı içerikle ve yalnız kodla (2026-12-10)

- **Kaynak:** metamorfik YD-81 (Ö1, Ö2). Orada tarih denetimi 886 çiftte içerik aynıyken "kod değişti" demiş, 718 retin önemli
  kısmı kod değişmeyen commit'lerdeydi. Mihenk'in kapısı da tarihe (mtime) bakıyor ve belge dahil her dosyayı sayıyordu.
- **Değişiklik:** oturum başında proje dosyalarının SHA-256 özeti `.mihenk/kapi/<oturum>.ozet.json`'a yazılır (4 MB üstü dosyada
  boyut ve tarih). Tarihi yenilenen dosyalardan yalnız özeti tabandan farklı olanlar sayılır. Kanıtlı geçitte değişen dosyaların
  özeti yenilenir. `.md`, `.markdown`, `.rst`, `.adoc` ve LICENSE / NOTICE / AUTHORS / COPYING kanıt istemez; `.txt` sayılır
  (requirements.txt gibi kod girdisi olabilir). Taban dosyası olmayan (eski sürümde başlamış) oturum eskisi gibi tarihe bakar.
- **Karşı görüş:** belge ajan davranışını değiştirebilir (AGENTS.md); ama kapının sorusu "iş kanıtlı mı" ve belge işinin
  doğrulama komutu yok. Oturum başında bütün projeyi okumak büyük depoda süre alır (20.000 dosya sınırı, 4 MB üstü okunmaz).
- **Kanıt:** `test/kapi.test.ts` 3 yeni test (tarih yenilenen / eski haline dönen dosya, yalnız belge, kanıttan sonra aynı içerik).
  Düzeltmeden önce üçü kırmızı. Ters denetim: içerik süzgeci kaldırılınca 2, belge süzgeci kaldırılınca 1 test kırmızı.

## Aşama 55 sonucu: sabitler de kuraldır (2026-12-10)

- **Kaynak:** metamorfik YD-75 / YD-76. Orada test koşucusunun 570 sn sınırı, arka plana taşınan koşuları bile parçalara bölüyordu;
  sınırın sebebi ve dayandığı bağlam yazılı olmadığı için kimse sorgulamamıştı.
- **Değişiklik:** `src/sabitler.ts` koddaki 24 sayısal üst düzey sabitin kaydı. Her kayıtta tür, sebep, varsaydığı bağlam ve
  yeniden sınama tetiği var. Türler: güvenlik tavanı 1 (DISK_TABANI; gevşetilmez), ölçüm 1 (MCP_ARAC_TANIMI_KARAKTER), varsayım 20,
  biçim 2. Varsayımların tetiği bir ölçüm; çoğu kendi kayıt dosyasından (kapi.jsonl, surucu.jsonl, defter) ölçülebilir.
- **Denetim:** `test/sabit.test.ts` kaynağı tarar. Kayıtta olmayan sabit, değeri ya da dosyası kayıttan farklı sabit, kodda
  karşılığı kalmamış kayıt, boş ya da çok kısa alan testi kırmızıya düşürür. AGENTS.md'deki denetimli kararlar listesine eklendi.
- **Olumsuz not:** kapsam yalnız üst düzey adlandırılmış sabitler. İşlev içindeki varsayılanlar (bağlam eşiği 120.000, kota
  beklemesi 15 dk, gerileme eşiği, doğrulama zaman aşımı 120 sn, planlama 15 dk) taranmıyor. Sonraki adımda adlandırılmış sabite
  çevrilebilirler; şimdilik denetimsiz.
- **Kanıt:** iki yeni test; kayıt yokken ikisi de kırmızı. Ters denetim: ENGEL_SINIRI 3'ten 4'e çekilince test kırmızı
  ("değer değişti; kayıttaki sebep ve bağlam hâlâ geçerli mi?"). `npm test` 320/320.

## Aşama 56 sonucu: işlev içi varsayılanlar kayıtta (2026-12-10)

- **Değişiklik:** işlev içine doğrudan yazılmış 25 sayısal varsayılan ve süre sınırı adlandırılıp üst düzeye çıktı ve
  `src/sabitler.ts` kaydına girdi. Örnekler: deneme / devir sınırı 3, ajan zaman aşımı 900 sn, bağlam eşiği 120.000, kota
  beklemesi 4 × 15 dk, gerileme zaman aşımı 600 sn ve öneri eşiği, doğrulama 120 / en çok 1800 sn, planlama 15 dk, pencere
  zaman aşımları, kanca 30 sn. Değerler aynen korundu; davranış değişmedi.
- **Kayıt şimdi 49 sabit:** güvenlik tavanı 2 (disk tabanı, pencere istek gövdesi sınırı), ölçüm 1, ölçülmemiş varsayım 44, biçim 2.
  Varsayımların çoğu kendi kayıt dosyasından (defter, surucu.jsonl, kapi.jsonl) ölçülebilir; tetik her kayıtta yazılı.
- **Denetim:** `test/sabit.test.ts`'e tarama kuralı eklendi. Kaynakta `?? <sayı>` (0 ve 1 dışında), `timeout:`,
  `zamanAsimiMs:`, `requestTimeout:` gibi adsız sayısal varsayılan kalırsa test kırmızı.
- **Olumsuz not:** tarama deseni yazılışa bakıyor. `setTimeout(..., 20_000)` ya da `a ? b : 900` gibi başka yazılışları
  yakalamıyor; ayar şemalarındaki alt / üst sınırlar (ör. bağlam eşiği en az 10.000) da kayıt dışında.
- **Kanıt:** tarama testi değişiklikten önce 18 satırda kırmızıydı. Kayıt eksikken kayıt testi kırmızıydı. `npm test` 321/321.

## Sürüm 0.11.0 (2026-12-10)

- Aşama 54-56 ile yayımlandı. Paketler: `mihenk-0.11.0-win32-x64.zip` 42 MB; `mihenk-opencode-0.11.0-win32-x64.zip` 177 MB.
- **OpenCode 2.5.1:** paketleme OpenCode'un son sürümünü indirdi (önceki denenen 2.4.5). Yayından önce paketteki 2.5.1 ile
  duman: hesapsız ücretsiz modelle `mihenk_rapor` çağrısı geçti (defter bağlantısı, `protocol: "legacy"` kabul edildi); kapı
  eklentisi kanıtsız commit'i "commit engellendi" diye reddetti, depoya commit girmedi. Sürücüyle uçtan uca iş denemesi 2.5.1'de
  yapılmadı. `npm test` 321/321.
- **Eski zip'ler silindi (kullanıcı kararı 2026-12-10):** v0.10.2, v0.10.1, v0.10.0, v0.8.0 ve v0.7.1'in 16 zip dosyası
  (≈ 1,4 GB) GitHub'dan silindi; sayfalar, notlar ve etiketler duruyor. Yalnız v0.11.0'ın dört dosyası indirilebilir; README
  bağlantıları 200. Kural AGENTS.md "Commit ve dal" maddesinde: her yeni sürümde önceki sürümün zip'leri silinir.

## Aşama 57 sonucu: kuyruk kuralı (2026-12-11)

- **Kaynak:** izlek'te ajan kendi Stop kancasını yazdı (`araclar/durma_kapisi.py`, Python). Kullanıcı üç kez "durma" demişti,
  ajan her aşama sonunda duruyordu. mihenk'in kapısı yalnız açık defter kaydında durduruyordu, kuyruğa bakmıyordu.
- **Değişiklik:**
  - Kapının Stop adımı, kanıt tamamsa `mihenk-isler.json`'a bakar. Kapanmamış ve `"insan": true` olmayan iş varsa turu
    bitirtmez ve sıradaki işi söyler.
  - Bir iş, defterde etiketi kimliği olan ya da sorusu `[kimlik]` ile başlayan kapanmış kayıtla bitmiş sayılır (`is_ac`'a
    `etiket` eklendi; izlek'in eski kayıtları da tanınır).
  - Üst üste `KUYRUK_ENGEL_SINIRI` (3, sabit kaydında) engelde hiç iş kapanmazsa bırakır.
  - Sürücü `insan` işini ajana vermez ve açık bırakır; pencerede işin formuna bu işaret eklendi.
  - Ayar `kuyruk_durmaz` varsayılan açık (kullanıcı kararı).
- **Kapsam:** Claude Code, Codex, Antigravity. OpenCode'da "bitti" olayı olmadığı için yok.
- **Kanıt:** `test/kuyruk.test.ts` (6 test) ve `test/surucu.test.ts`'e 1 test; `npm test` 328/328.
- **Olumsuz not:** izlek'teki Python kancası hâlâ yerinde. İzlek'te mihenk yeniden kurulup o kanca kaldırılınca iş iki kez
  denetlenmez. Bu izlek deposunun işi; burada yapılmadı.

## Aşama 58 sonucu: kapsül içindeki silme yanlış alarmı (2026-12-11)

- **Kaynak:** izlek'in kapı kaydında `rm /var/lib/apt/lists/*: proje kokunu ya da proje disini siler` engeli. Komut,
  Docker kapsülünde çalışacak `docker run ... sh -c "apt-get update && rm -rf /var/lib/apt/lists/*"` idi.
- **Kök neden:** bekçi komutu tırnağa bakmadan `&&` yerinden bölüyordu. Kapsüle verilen iç komut ayrı bir bilgisayar komutu
  sanılıyordu.
- **Değişiklik:**
  - Tırnak içi bölünmez (tırnak kapanmamışsa eskisi gibi her yerden bölünür).
  - docker / podman / nerdctl komutu bilgisayar yolu bağlamıyorsa (`-v`, `--volume`, `--mount` yoksa) içindeki silme reddedilmez.
  - Yol bağlıysa içindeki her silme eski kuralla denetlenir. Kapsül yolu bilgisayar yoluna çevrilemediği için ihtiyatlı taraf
    seçildi; güvenlik tavanı gevşetilmedi.
- **Kanıt:** `test/emniyet.test.ts`'e yeni test: 3 serbest örnek (izlek'teki komut dahil), 4 red örneği (yol bağlı kapsül, tırnak
  dışı silme). Eski red / serbest listesi değişmeden geçiyor. `npm test` 329/329.
- **Olumsuz not:** yol bağlı kapsülde kapsül içi yolu silmek (ör. `-v E:/p:/w ... rm -rf /w/build`) hâlâ reddedilir. Bağlanan
  yol eşlemesi çözülmüyor.

## Aşama 59 sonucu: doğrulama projenin sanal ortamında koşar (2026-12-11)

- **Kaynak:** izlek'te ajan "mihenk doğrulamayı sistem Python'uyla koşuyor; betik .venv'e geçmiyordu" diyerek betiklerini
  değiştirdi. Kök neden: doğrulama, defter sunucusunun ortamıyla koşuyordu. Sunucuyu başlatan araç (Claude Code vb.) sanal ortamı
  etkinleştirmediği için `python`, sistem Python'una gidiyordu.
- **Değişiklik:** proje kökünde `.venv` ya da `venv` (içinde `pyvenv.cfg` olan) varsa, doğrulama komutu o ortam etkinmiş gibi
  koşar: ortamın program klasörü (`Scripts` / `bin`) PATH'in başına, `VIRTUAL_ENV` ortama yazılır. Windows'ta program arama da bu
  PATH'le yapılır.
- **Kanıt:** `test/dogrulama.test.ts`'e yeni test (sahte `.venv`'teki `python` sistemdekinden önce bulunur). Ters denetim:
  etkinleştirme satırı kapatılınca test kırmızı. `npm test` 330/330.
- **Olumsuz not:** yalnız kökteki `.venv` / `venv` tanınır. Poetry / conda ortamları ve alt klasördeki sanal ortamlar tanınmaz.

## Aşama 60 sonucu: yardımcı ajanlarda defter kapatma anahtarı, Kilo'ya klasör (2026-12-11)

- **Kaynak:** izlek oturumunun bildirimi. Projede açılan her OpenCode / Kilo oturumu defter araçlarını görüyor. izlek'in kendi
  betiklerinin başlattığı belge ve simülasyon ajanları kendiliğinden `is_ac` / `hukum_ver` çağırdı (izlek #18-20).
- **Plandaki ölçütten sapma:** ölçüt "beklenmeyen istemci işareti" idi. Uygulanmadı, çünkü defter kimin beklendiğini bilemiyor:
  izlek'te yardımcı ajan da asıl ajan da `opencode` istemcisi. Yerine, ajanı başlatan betiğin kendisi söyleyebilsin diye ortam
  anahtarı konuldu.
  - **Karşı görüş:** betiği yazan bunu bilmezse sızıntı sürer. README'de yazılı.
- **Değişiklik:**
  - Ortamında `MIHENK_DEFTER=kapali` olan oturumda defter yazma araçları `DEFTER_KAPALI` ile reddeder; `rapor` okunur.
  - Sürücü Kilo'ya klasörü `--dir` ile açıkça verir (`PWD` zaten ayarlıydı).
- **Kanıt:** `test/mcp.test.ts` (gerçek stdio sunucusu, anahtarlı ortam: `is_ac` reddedildi, `rapor` geçti) ve
  `test/ajanlar.test.ts` (Kilo argümanlarında `--dir`).
- **Doğrulanmadı:** OpenCode ve Kilo'nun MCP sunucusunu başlatırken kendi ortam değişkenlerini ona geçirdiği varsayıldı;
  gerçek Kilo ile denenmedi.

## Aşama 61 sonucu: ücretsiz kota ajanın başarısızlığı sayılmaz (2026-12-11)

- **Kaynak:** izlek'te OpenCode'un ücretsiz modelleri hesap genelinde doldu (`FreeUsageLimitError`, `provider.free-limit`).
  Sürücü bunu 15'er dakikalık beklemelerle deniyor, iş "belirsiz" kapanıyor, öneri hesabı da bunu ajanın başarısızlığı
  sayıyordu.
- **Değişiklik:**
  - Ücretsiz kota hatası tanınır (`ucretsizKotaMi`). Beklenmez; iş öteki ücretsiz araca (OpenCode ↔ Kilo, kuruluysa) geçer.
    Bu oturum deneme sayılmaz.
  - Kotası dolan araç bu koşunun sonraki işlerinde de atlanır.
  - Geçilecek araç yoksa iş `kota:` gerekçesiyle "belirsiz" kapanır.
  - `kota:` gerekçeli işler öneri ve şampiyon ölçümüne (`olcumler`) girmez. Bu, hız sınırı beklemesinden sonra kapanan işler
    için de geçerli.
- **Kanıt:** `test/emniyet.test.ts` yeni test: iki işlik liste, ikisi de Kilo'ya geçip "geçti"; deneme sayısı 1. Yedeksiz durumda
  gerekçe `kota: ucretsiz kota doldu` ve ölçüm 0. `npm test` 332/332.
- **Olumsuz not:** gerçek OpenCode hata satırı izlek kaydından alınan adlarla taklit edildi; gerçek kota dolumuyla denenmedi.

## Aşama 62 sonucu: kuyruk kimliği kendiliğinden eşleşir (2026-12-11)

- **Kaynak:** izlek #19. Ücretsiz ajan, liste işinin kaydını etiketsiz ve "[kimlik]" öneksiz açtı. Kuyruk kuralı işi kapanmış
  saymadı; ikinci bir kayıt (#21) açmak gerekti.
- **Değişiklik:** `is_ac` etiketsiz çağrılırsa ve listede bekleyen iş varsa:
  - soru bekleyen bir işin sorusuyla birebir aynıysa ya da "[kimlik]" ile başlıyorsa kayıt o işin kimliğini alır ve yanıtta
    `etiket` döner;
  - eşleşmezse yanıt `kuyruk_uyarisi` taşır (sıradaki işin kimliği ve etiketle açma önerisi).
- **Kanıt:** `test/mcp.test.ts` (gerçek stdio sunucusu): aynı soru `k1` etiketini aldı; listede olmayan soru uyarı aldı.
  `npm test` 333/333.
- **Olumsuz not:** sorusu kelimesi kelimesine farklı yazılmış kayıt eşleşmez, yalnız uyarı alır. Benzerlikle eşleştirme yanlış
  işi kapatabileceği için yapılmadı.

## Aşama 63 sonucu: doğrulama çıktısında Türkçe karakterler (2026-12-11)

- **Kaynak:** izlek #17. `hukum_ver` özetinde harfler bozuktu. Kök neden (izlek #22): Python Windows'ta boruya cp1254 ile yazıyor.
- **Değişiklik:**
  - Doğrulama komutu `PYTHONIOENCODING=utf-8` ve `PYTHONUTF8=1` ile koşar. Kullanıcının ortamında tanımlıysa onlar ezilmez.
  - Çıktı geçerli UTF-8 değilse özetin başına "cikti UTF-8 degil" uyarı satırı eklenir; bozuk harf sessizce kayda girmez.
- **Kanıt:** `test/dogrulama.test.ts`'e 2 test eklendi:
  - alt süreç iki değişkeni görüyor; cp1254 baytları UTF-8 sayılmıyor;
  - gerçek `hukum_ver` özetinde uyarı satırı var.
- `npm test` 335/335.
- **Olumsuz not:** Python dışındaki programların (ör. eski Windows araçları) kod sayfası değiştirilmiyor, yalnız uyarı veriliyor.

## Aşama 64 sonucu: ortam koşullu atlama şüpheli sayılmaz (2026-12-11)

- **Kaynak:** izlek #14. `@pytest.mark.skipif(not docker_var())` "test atlama isareti eklendi" şüphesi doğurdu. Kök neden: desen
  `@pytest.mark.skip` önekini `skipif`'te de buluyordu.
- **Değişiklik:** pytest `skipif` ile unittest `skipIf` / `skipUnless` atlama sayacına girmez. Koşulsuz `skip` ve `xfail`
  sayılmaya devam eder.
- **Kanıt:** `test/bekci.test.ts` yeni test: koşullu dosyada 0, koşulsuz dosyada 2 işaret. Ters denetim: eski desenle test
  kırmızı. `npm test` 336/336.
- **Olumsuz not:** Go'da `t.Skip()` çoğunlukla bir `if` içinde koşulludur, ama satırdan anlaşılamaz; sayılmaya devam ediyor. Atlanan
  testlerin koşu çıktısından okunması (planın ikinci seçeneği) yapılmadı.

## Aşama 65 sonucu: eski kodla çalışan defter sunucusu uyarır (2026-12-11)

- **Kaynak:** izlek. Aşama 57-59 derlendikten sonra açık oturumdaki MCP sunucusu eski kodla sürdü. Kancalar her çağrıda yeni süreç
  olduğu için yeni kodu kullanıyordu; bu ikisi tutarsızdı.
- **Değişiklik:** sunucu açılışta kendi derlenmiş dosyalarının en yeni değişiklik zamanını (`kodDamgasi`) tutar. Diskteki kod daha
  yeniyse her araç dönüşü `mihenk_uyarisi` taşır: "oturumu kapatıp yeniden açın".
- **Kanıt:** `test/mcp.test.ts` (bellek içi bağlantı, geçici kod klasörü): değişiklikten önce uyarı yok, sonra var.
  `npm test` 337/337.
- **Olumsuz not:** `npm test` de `dist`'i yeniden derler. mihenk deposunda geliştirme yapılırken açık oturumlar bu uyarıyı alır;
  bu doğru, çünkü kod gerçekten değişmiştir.

## Aşama 66 sonucu: zaman aşımı tavanının yeri söylenir (2026-12-11)

- **Kaynak:** izlek. Uzun uçtan uca koşular için 1800 sn tavanı yetmedi; tavanın `mihenk.json` ayarı olduğu bilinmiyordu.
- **Değişiklik:** tavan aşılınca `is_ac` hatası ayarın adını (`en_fazla_zaman_asimi_sn`), yerini (`mihenk.json` / pencere
  Gelişmiş) ve bunu kullanıcının yaptığını söyler. README'ye yazıldı; aynı paragrafa `.venv` ve UTF-8 davranışı da eklendi.
- **Kanıt:** `test/dogrulama.test.ts` yeni test: 3600 sn reddedilir ve hata ayarı adlandırır; ayar 7200'e çıkınca aynı kayıt
  açılır. `npm test` 338/338.
- **Yapılmadı:** arka planda koşup sonradan hüküm verme. Ayrı iş; ihtiyaç ölçülünce planlanır.

## Aşama 67 sonucu: son commit'e geri alınan dosya değişiklik sayılmaz (2026-12-11)

- **Kaynak:** izlek #23. Oturumdan önce değişmiş bir dosyayı `git restore` ile geri almak, kapıda "kanıtsız değişiklik" sayıldı.
- **Kök neden:** Aşama 54 dosyayı yalnız oturum başındaki halle karşılaştırıyordu.
- **Değişiklik:** oturum başından farklı olsa da içeriği son commit'tekiyle (HEAD) aynı olan izlenen dosya değişiklik sayılmaz.
  Karşılaştırma `git ls-tree HEAD` ve `git diff --name-only HEAD` ile yapılır, git'in satır sonu dönüşümü hesaba katılır.
  Planın ikinci seçeneği (`hukum_yenile` kısa yolu) gerekmedi.
- **Kanıt:** `test/kapi.test.ts` yeni test: HEAD'e dönen dosya sayılmadı, HEAD'den farklı kalan sayıldı. Ters denetim: filtre
  kaldırılınca test kırmızı. `npm test` 339/339.

## Aşama 68 sonucu: tek kayıt, bölünmüş commit (2026-12-11)

- **Kaynak:** izlek ajanının geri bildirimi (b). Beklenti commit'iyle davranış commit'ini ayırırken aynı kanıtı iki commit'e
  bağlamak elle yapılıyordu.
- **Ölçüm (önce test):** kapı bunu zaten destekliyor. Kanıtlı geçitte değişen dosyaların özeti yenilendiği için ikinci commit de
  geçiyor. Geçici olarak geri alınıp aynı içerikle geri konan dosya yeni kanıt istemiyor; farklı içerikle değişen dosya istiyor.
  Kod değişmedi.
- **Değişiklik:** `mihenk-is-ailesi` skill'ine bu yazıldı: tek kayıt birkaç commit'i kapsayabilir, dosya dosya `git add` yapılır,
  geçici çıkarılan değişiklik aynen geri konur.
- **Kanıt:** `test/kapi.test.ts` yeni test (iki ardışık commit, tek kayıt; farklı içerikli üçüncü değişiklik reddedilir).
  `npm test` 340/340.
- **Olumsuz not:** `kapi.jsonl`'e "bölünmüş" etiketi eklenmedi; geçitler ayrı ayrı zaten yazılıyor. Aynı dosyanın içindeki satırları
  bölmek (`git add -p`) etkileşimli olduğu için ajanlara kapalı; bu mihenk'in çözebileceği bir sorun değil.

## Aşama 69 sonucu: üst iş ilişkisi (2026-12-11)

- **Kaynak:** izlek ajanının geri bildirimi (e). Ana ajanın ücretsiz ajanlara verdiği işlerden doğan kayıtların ilişkisi yalnız
  notlardaydı.
- **Değişiklik:**
  - `is_ac` isteğe bağlı `ust_is` (is_id) alır. Olmayan bir kayıt verilirse `KAYIT_YOK` ile reddeder. Eski defterlere sütun
    açılışta eklenir.
  - Tek işin raporu `alt_isler` listesini (id, durum, açan istemci, ajan, soru) taşır.
- **Kanıt:** `test/mcp.test.ts` (iki istemci): alt kayıt bağlandı; raporda alt iş ve istemcisi görünüyor; olmayan üst iş
  reddedildi. `npm test` 341/341.
- **Yan etki:** araç tanımı büyüdü. Ölçülmüş sabit `MCP_ARAC_TANIMI_KARAKTER` 5524'ten 6334'e çıktı; kayıt testi bunu yakaladı ve
  yeniden ölçüldü.
- **Olumsuz not:** pencerede ağaç görünümü yapılmadı; ilişki rapor ve defter dökümünde görünüyor.

## Aşama 70 sonucu: kalan doğrulamada ilk hata satırı özetin başında (2026-12-11)

- **Kaynak:** izlek ajanının geri bildirimi (f).
- **Değişiklik:** doğrulama kalırsa özetin ilk satırı `ilk hata: ...` olur. `ilkHataSatiri` şunları tanır:
  - Python istisna satırı (`Traceback` başlığı atlanır);
  - pytest `E` / `FAILED`;
  - node:test `not ok` / `✖`;
  - Go `--- FAIL`, Rust `panicked`;
  - genel `XError:` satırı.

  Geçen doğrulamada eklenmez. Uzunluk `ILK_HATA_UZUNLUGU` (200, sabit kaydında).
- **Kanıt:** `test/dogrulama.test.ts` yeni test: üç çıktı biçiminden doğru satır seçiliyor, hatasız çıktıda null; gerçek
  `hukum_ver` özeti `ilk hata:` ile başlıyor. `npm test` 342/342.

## Aşama 71 sonucu: uzun doğrulama arka planda (2026-12-11)

- **Kaynak:** izlek ajanının geri bildirimi (c); Aşama 66'nın yapılmayan yarısı. Kullanıcı kararı: "işleri bitir".
- **Değişiklik:**
  - `hukum_ver` `arka_plan: true` alır. Doğrulama ayrı ve bağımsız bir süreçte (`mihenk hukum --is N`) koşar, çağrı hemen
    döner. İş sonuç yazılana kadar açık kalır; kapı da açık işi bilir.
  - İş sürerken aynı iş için ikinci hüküm `ARKA_PLAN_SURUYOR` ile reddedilir.
  - Tek işin raporu `arka_plan_suruyor` gösterir. Ölü sürecin kaydı kendiliğinden silinir.
- **Kanıt:** `test/mcp.test.ts` (gerçek stdio sunucusu, 1,5 sn süren doğrulama):
  - çağrı beklemeden döndü;
  - ikinci hüküm reddedildi;
  - rapor sürdüğünü gösterdi;
  - iş sonra "geçti" kapandı.

  `npm test` 343/343.
- **Olumsuz not:** arka plan süreci zaman aşımı sınırına yine uyar (uzun koşu için `en_fazla_zaman_asimi_sn` ayarı gerekir).
  Bilgisayar kapanırsa süreç ölür ve iş açık kalır; ajan yeniden hüküm verir.

## Sürüm 0.12.0 (2026-12-11)

- Aşama 57-71 (izlek'te görülen eksikler) ile yayımlandı. Paketler `mihenk-0.12.0-win32-x64.zip` ve
  `mihenk-opencode-0.12.0-win32-x64.zip`; OpenCode 2.5.1 (SHA-256 doğrulandı). `npm test` 343/343.
- Önceki sürümün (v0.11.0) zip'leri yayın kuralı gereği silindi; notunun başına "indirme dosyaları kaldırıldı" satırı eklendi.

## Aşama 76 sonucu: kuyruk işini yalnız "geçti" kapatır (2026-12-11)

- **Kaynak:** izlek #28; izlek'in kendi kapısında görüldü, mihenk'te de aynısı doğrulandı (Aşama 57'den beri, 0.12.0'da var).
- **Değişiklik:** `kapaliKimlikler` artık `durum = 'gecti'` arıyor; gerekçeyle bırakılan ("kaldi"/"belirsiz") iş listede bekler.
- **Kanıt:** `test/kuyruk.test.ts` yeni test ("kaldi" ve "belirsiz" kayıtlı iki iş bekleyende kalır). `npm test` 344/344.
- **Olumsuz not:** gerçekten vazgeçilen iş artık durmayı engeller (üç engelden sonra bırakır); kalıcı vazgeçiş için iş listeden
  çıkarılır ya da `"insan": true` yapılır.

## Aşama 74 sonucu: vazgeçiş için doğrulama yeniden koşmaz (2026-12-11)

- **Kaynak:** izlek #26; 14 dakikalık simülasyon yalnızca kaydı "kaldı" kapatmak için yeniden koştu.
- **Değişiklik:**
  - `hukum_ver` `kos: false` alır. "kaldi" ve "belirsiz" hükmü komutu yeniden koşmadan, gerekçeyle kapanır.
  - Kayıt gerekçesi `[dogrulama kosulmadi]` ile başlar.
  - "gecti" koşusuz verilmez.
- **Tasarım notu:** plan satırı "belirsiz hiç koşmasın" diyordu; uygulanmadı. İki kural korunur, ikisi de kanıtsız kapanışı önler:
  - **Veritabanı kuralı:** `kapanis_dogrulama_ister` tetiği sunucu kanıtı olmadan kapanışı reddeder. `kos: false` bu yüzden
    ancak en az bir sunucu koşusundan sonra kullanılabilir; önce koşu yoksa `KOSU_YOK` döner.
  - **Çelişki kuralı:** son koşu geçtiyse "kaldi" yine `HUKUM_CELISKILI` olur.

  Varsayılan davranış (koşarak hüküm) ve sürücü değişmedi.
- **Kanıt:** `test/defter.test.ts` yeni test:
  - koşu yokken ret;
  - "gecti" ile ret;
  - koşu sayacı "kaldi" ve "belirsiz" kapanışında artmıyor;
  - gerekçe öneki yazılıyor.

  `npm test` 345/345.

## Aşama 73 sonucu: açık uzun kayıt ilgisiz commit'i durdurmaz (2026-12-11)

- **Kaynak:** izlek #26 açıkken #27 ("gecti") ailesinin commit'i reddedildi.
- **Değişiklik:** commit'te açık kayıt iki durumda engel değildir; oturumu bitirmek (Stop) açık kaydı yine ister.
  - Oturumdaki değişikliklerin hepsi sonradan kapanmış bir kayıtla kanıtlıdır.
  - Açık kayıtların hepsinin arka plan doğrulaması sürmektedir (Aşama 71).
- **Kanıt:** `test/kapi.test.ts` iki yeni test:
  - kanıtlı değişiklikle commit geçiyor, bitiş geçmiyor;
  - sonradan gelen kanıtsız değişiklik açık kaydı adıyla durduruyor;
  - arka plan kaydı commit'i serbest bırakıyor.

  Değişiklik denemesi: gevşetme geri alınınca iki test kırmızı. `npm test` 347/347.
- **Olumsuz not:** kanıt zamana bakar, commit'e alınan dosyalara bakmaz. Açık işin dosyası, başka bir kaydın kapanışından önce
  değiştiyse o kapanışla örtülmüş sayılır. Kapının zaten kullandığı ölçüt budur; commit'e alınan dosyaya göre ayırmak ayrı bir iştir.

## Aşama 75 sonucu: arka plan doğrulamasında kod özeti (2026-12-11)

- **Kaynak:** izlek'in geçici çözümü. Orada tam koşu raporu, koşan kodun özetini taşıyordu; bu, onun mihenk'teki genel hali.
- **Değişiklik:**
  - Arka plan koşusu başlamadan izlenen kodun içerik özetini alır: `git stash create` ile oluşan ağacın özeti, değişiklik
    yoksa HEAD'in ağacı.
  - Koşu süreci bu özeti `--agac` ile taşır. Doğrulama "gecti" çıkıp özet değişmişse hüküm "belirsiz (kod koşu sırasında
    değişti)" olur.
  - Doğrulamanın yazdığı izlenmeyen dosyalar (rapor, önbellek) özeti değiştirmez. Git deposu olmayan projede denetim yapılmaz.
- **Kanıt:** `test/defter.test.ts` yeni test:
  - izlenmeyen dosya özeti değiştirmiyor;
  - aynı kodla "gecti";
  - izlenen dosya değişince "belirsiz" ve gerekçe yazılıyor.

  `npm test` 348/348.
- **Olumsuz not:** `.mihenk/` git'te izleniyorsa (kurulum onu `.gitignore`'a yazar), defterin kendi yazması özeti değiştirir ve
  her arka plan koşusu "belirsiz" çıkar. Test bunu ilk denemede gösterdi.

## Aşama 77 sonucu: kuyrukta bağımlılık ve kuyruk komutu (2026-12-11)

- **Kaynak:** izlek'te iki iş, kullanıcının açacağı hesabı (`"insan": true`) bekliyordu. Kapıyı geçmenin tek yolu o işleri de
  "insan" yapmaktı.
- **Değişiklik:**
  - **`"bekler": "<kimlik>"` alanı:** beklenen iş "gecti" kapanmadan bekleyen iş sıraya girmez. Kapı onu beklemez, sürücü onu
    ajana vermez. Beklenen iş listede yoksa bekleme biter; insan işi bitince listeden çıkarılır. Pencerede, işin özel
    alanlarında "Bekler" kutusu var.
  - **`mihenk kuyruk [--denetle]`:** sıradaki ve başka işi bekleyen işleri yazar. `--denetle` ile sırada iş varsa 1 ile çıkar.
- **Kanıt:**
  - `test/kuyruk.test.ts`:
    - zincir (hesap → sim → hiz);
    - beklenen iş listede yok;
    - CLI çıkış kodları.
  - `test/surucu.test.ts`: bekleyen iş ajana verilmiyor; beklenen iş aynı koşuda geçince bekleyen sırasını alıyor.

  `npm test` 351/351.
- **Olumsuz not:** bağımlılık zinciri döngü denetimi yapmaz. `a` `b`'yi, `b` `a`'yı beklerse ikisi de hiç sıraya girmez
  ve kapı onları beklemez. `mihenk kuyruk` ikisini "bekliyor" diye gösterir.

## Aşama 72 sonucu: tek dosya koşusunda geçici klasör kilidi (2026-12-11)

- **Kök neden:** `test/dogrulama.test.ts` içindeki "arkada borusu açık süreç" testi, 12 saniye yaşayan bağımsız bir süreç
  bırakıyordu. Bu sürecin çalışma klasörü test klasörüydü. Koşucu silmeyi yaklaşık 3 saniye deniyor; tek dosya koşusu bu sürede
  bitince klasör kilitli kalıyor ve koşucu 1 ile çıkıyordu. Tam takım daha uzun sürdüğü için etkilenmiyordu.
- **Değişiklik:** yalnız testte. Arka süreç kimliğini dosyaya yazar, test sonunda öldürülür. Ürün kodu değişmedi.
- **Kanıt:** `npm run test:dosya -- dogrulama` arka arkaya iki kez 0 ile çıktı (önce v0.11.0 ve 0.12.0'da 1 ile çıkıyordu);
  `.gecici/` temiz. `npm test` 351/351.

## Aşama 78 sonucu: sunucu dosyası alt komut almaz (2026-12-11)

- **Kaynak:** izlek oturumu. `node dist/src/bin.js kuyruk --denetle` defter sunucusunu açıp 0 ile çıkıyordu. Liste doluyken
  bunu denetim diye koşan biri "bitti" görürdü.
- **Değişiklik:** `bin.js` `--kok` dışında argüman alırsa komutun anlaşılmadığını söyler, `cli.js`'i önerir ve 2 ile çıkar.
  Kurulumun yazdığı kayıtlar yalnız `--kok` verir.
- **Kanıt:** `test/mcp.test.ts` yeni test (`bin.js kuyruk --denetle` 2 ile çıkar ve `cli.js`'i önerir). `npm test` 352/352.

## Aşama 79 sonucu: içeriği aynı kalan yeniden yazım kanıt istemez (2026-12-11)

- **Kaynak:** izlek #37/#38. Ölçüm ve davranış commit'lerini ayırmak için test dosyası doğrulanmış haline bayt bayt geri
  kopyalandı; commit yine engellendi ve 80 saniyelik yeni bir kayıt gerekti.
- **Değişiklik:**
  - "gecti" kapanışı, kodun özetini (Aşama 75 `agacOzeti`) defterdeki yeni `agac` kolonuna yazar.
  - Kapı kanıtsız değişiklik bulunca son "gecti" kapanışının özetine bakar. Şimdiki özet onunla aynıysa, git'in izlediği
    dosyalardaki yeniden yazım değişiklik sayılmaz.
  - İzlenmeyen yeni dosya özete girmez; bu yüzden yine kanıt ister.
- **Kanıt:** `test/kapi.test.ts` yeni test:
  - geri kopyalama commit'i geçiyor;
  - içerik değişince engelleniyor;
  - yeni dosya gelince engelleniyor.

  Değişiklik denemesi: denetim kapatılınca test kırmızı. `npm test` 353/353.
- **Olumsuz not:** özet yalnız "gecti" kapanışında yazılır; eski kayıtlarda yoktur. Git deposu olmayan projede bu kolaylık
  çalışmaz. Her kapanışta iki git komutu daha koşar (`stash create`, `rev-parse`).

## Sürüm 0.13.0 (2026-12-11)

- Aşama 72-79 (izlek'ten ikinci tur) ile yayımlandı. Paketler `mihenk-0.13.0-win32-x64.zip` ve
  `mihenk-opencode-0.13.0-win32-x64.zip`; OpenCode 2.5.1 (SHA-256 doğrulandı). `npm test` 353/353.
- Önceki sürümün (v0.12.0) zip'leri yayın kuralı gereği silindi; notunun başına "indirme dosyaları kaldırıldı" satırı eklendi.

## Aşama 80 sonucu: kısaltılan JSON dönüşü geçerli kalır (2026-12-11)

- Bulgu (izlek oturumu): `DONUS_SINIRI` (4000) aşılınca ham metin ortadan kesiliyor, sona `[mihenk: donus N karakterdi, kisaltildi. ...]`
  ekleniyordu; izlek'in istemcisi (`json.loads`) simülasyonun 10. koşusunda düştü.
- Değişiklik: `src/sinir.ts` `jsonKisalt`. Nesne dönüşünde uzun yazılar ve diziler kademe kademe kısalır (diziden son öğeler kalır),
  yapı ve alan türleri korunur, başa `mihenk_kisaltma: { kisaltildi, tam_uzunluk, tam_metin, not }` eklenir. Tam JSON yine
  `.mihenk/ciktilar/donus-<arac>-...txt` dosyasında. Düz metin dönüşü (RET/HATA) eski işaretle kalır.
- Kanıt: yeni `test/mcp.test.ts` testi eski kodda `SyntaxError: Bad control character in string literal in JSON` ile kaldı, yeni kodda
  geçti. Eski test önce iki biçimi de okuyacak şekilde ayrı commit'te gevşetildi. `npm test` 354/354.
- Karşı görüş / yapılmayan: izlek'in (b) önerisi (kısaltmayı kapatan `tam: true`) eklenmedi; JSON geçerli kaldığı ve tam metin
  dosyada olduğu için gerek görülmedi, araç yüzeyi büyümesin. Diziden düşen öğelerin sayısı dönüşte yazmıyor; `tam_uzunluk` ve dosya var.
  izlek'in sondaki işarete dayanan regex'i nesne dönüşlerinde artık eşleşmez; JSON doğrudan okunur.

## Sürüm 0.13.1 (2026-12-11)

- Aşama 80 (kısaltılan JSON dönüşü geçerli kalır; izlek) ile yayımlandı. Paketler `mihenk-0.13.1-win32-x64.zip` ve
  `mihenk-opencode-0.13.1-win32-x64.zip`. `npm test` 354/354.
- Önceki sürümün (v0.13.0) zip'leri yayın kuralı gereği silindi; notunun başına "indirme dosyaları kaldırıldı" satırı eklendi.

## Aşama 81 sonucu: uzun doğrulamada ilerleme bildirimi (2026-12-11)

- Bulgu (izlek oturumu): eski sunucuda `hukum_ver(hukum="kaldi")` 1800 sn'lik doğrulamayı koştu; Claude Code çağrıyı "no response or
  progress for 1800s" ile kesti (kayıt yine kapandı). İstemcinin boşta zaman aşımı sunucunun zaman aşımıyla yarışıyordu.
- Değişiklik: `src/sunucu.ts` `ilerlemeyle`. İstemci `progressToken` verirse doğrulama başlarken ve her `ILERLEME_ARALIGI_MS` (30 sn,
  `src/sabitler.ts`'te kayıtlı) bir `notifications/progress` gider ("is N dogrulamasi suruyor: S sn").
- Kanıt: yeni `test/mcp.test.ts` testi (istemci `onprogress` ile çağırır) eski kodda kaldı (13/14), yeni kodda geçti. `npm test` 355/355.
- Olumsuz not: istemci `progressToken` göndermezse bildirim gidemez (protokol gereği). Claude Code'un hata metni ilerlemeyle sayacı
  sıfırladığını söylüyor.
- Gerçek oturumda doğrulandı (izlek, 0.13.2): tek `hukum_ver` çağrısı 2568 sn sürdü (`zaman_asimi_sn` 3000, izlek iş 65, deneme 2);
  1800 sn'yi aşmasına rağmen kesilmedi, "gecti" ile kapandı. Aşama 82'nin 3600 sn tavanı da bu koşuyu kabul etti.

## Aşama 82 sonucu: zaman aşımı tavanı 3600 sn (2026-12-11)

- Tetik tuttu: `EN_FAZLA_ZAMAN_ASIMI_SN` kaydının tetiği "meşru uzun doğrulama sıkça görülürse artırılır". izlek'in tam işyeri
  simülasyonu (7 rol, ~20 adım) iki başarılı koşuda 2301 ve 2089 sn sürdü; izlek hükmü 1800'e sığmadığı için elle (`--rapor`, kod
  özeti) veriyordu.
- Değişiklik: varsayılan tavan 1800 → 3600 (ölçülen en uzunun ~1,5 katı); kayıttaki bağlam ölçümle güncellendi. `mihenk.json`
  `en_fazla_zaman_asimi_sn` ile yükseltme yolu aynı.
- Kanıt: yeni test 2400 sn'lik kaydı varsayılan tavanla kabul eder; eski test 5000 sn'yi ayrı commit'te ister (tavan aşımı hatası). `npm test` 356/356.
- Karşı görüş / yapılmayan: izlek'in alternatifi (yalnız `arka_plan: true` koşularda daha yüksek tavan) seçilmedi. Tavan kayıt
  açılırken uygulanıyor, o anda koşunun arka planda mı olacağı bilinmiyor; eşzamanlı çağrının istemci tarafında kesilmesini
  Aşama 81'in ilerleme bildirimi önlüyor.

## Sürüm 0.13.2 (2026-12-11)

- Aşama 81 (uzun doğrulamada ilerleme bildirimi) ve 82 (zaman aşımı tavanı 3600 sn) ile yayımlandı; ikisi de izlek'ten. Paketler
  `mihenk-0.13.2-win32-x64.zip` ve `mihenk-opencode-0.13.2-win32-x64.zip`. `npm test` 356/356.
- Önceki sürümün (v0.13.1) zip'leri yayın kuralı gereği silindi; notunun başına "indirme dosyaları kaldırıldı" satırı eklendi.

## Aşama 83 sonucu: kod değişirken kalan arka plan koşusu şüpheli işaretlenir (2026-12-11)

- Bulgu (izlek #88): arka plan doğrulaması canlı çalışma klasöründe koşuyor. Ajan koşu sürerken dosya taşıyınca koşu kendi hatası
  olmayan bir TypeError ile kaldı ve kayıtta gerçek kalış gibi durdu. Aşama 75 yalnız "gecti" sonucunu "belirsiz" yapıyordu.
- Değişiklik: `hukumVer` başlangıç ağaç özeti verilmişse (arka plan koşusu) ve koşu kaldıysa, bitişteki özet farklıysa kanıt özetinin
  başına `AGAC_DEGISTI_NOTU` yazılır. İş zaten açık kalır; ajan ve öneri ölçümü kalışın şüpheli olduğunu görür.
- Kanıt: yeni `test/defter.test.ts` testi eski kodda kaldı (35/36), yeni kodda geçti. `npm test` 357/357.
- Yapılmayan, karşı görüşüyle:
  - Koşuyu ağacın git worktree ya da geçici kopyasında koşmak seçilmedi. Kopyada git'in izlemediği bağımlılıklar
    (`node_modules`, `.venv`, yerel ayar) yok; doğrulama kopyada başka nedenle kalır, büyük depoda kopya pahalı. Karşı görüş:
    yalıtım kirlenmeyi baştan önler. Şüphe notu yetmezse yeniden bakılır.
  - izlek'in git sertleştirme önerisi (mihenk'in git çağrılarında `core.hooksPath`/`core.fsmonitor` kapatma,
    `GIT_CONFIG_NOSYSTEM`) eklenmedi. AGENTS.md: amaçlanmayan yerde güvenlik önlemi eklenmez, kullanıcı kendi programını kendisi
    için yazıyor. Karşı görüş: fsmonitor kancası mihenk'in kapısını yavaşlatabilir; ölçülürse doğruluk sorunu olarak ayrı iş açılır.

## Sürüm 0.13.3 (2026-12-11)

- Aşama 83 (kod değişirken kalan arka plan koşusu şüpheli) ve `kos: false` araç tanımı notu ile yayımlandı; ikisi de izlek'ten.
  Paketler `mihenk-0.13.3-win32-x64.zip` ve `mihenk-opencode-0.13.3-win32-x64.zip`. `npm test` 357/357.
- Önceki sürümün (v0.13.2) zip'leri yayın kuralı gereği silindi; notunun başına "indirme dosyaları kaldırıldı" satırı eklendi.

## Aşama 84 sonucu: atlanan test sayısı kanıtta ve şüphede (2026-12-11)

- Kaynak: metamorfik OK-668 (G44): atlanan testi olan kayıt kabul edilmiyor. mihenk yalnız işaret ekleme taramasını yapıyordu (Aşama 64),
  koşu çıktısındaki atlanan sayısını okumuyordu.
- Değişiklik: `src/dogrulama.ts` `atlananTestSayisi` (pytest / jest / vitest "N skipped", node:test "skipped N", unittest
  "skipped=N", TAP "# skip N", mocha "N pending", cargo "N ignored", Go "--- SKIP:"). `hukumVer`: sayı > 0 ise kanıtın ilk satırı
  `[atlanan test: N]`; "gecti"de taban aşılırsa şüphe notu. Taban: iş başlarkenki koşu (boş kanıt bekçisi açıksa), yoksa aynı komutla
  son geçen başka işin kanıtı. Taban yoksa atlanan > 0 şüphelidir. Test kurcalama bekçisi ayarına bağlı.
- Kanıt: `test/dogrulama.test.ts` (10 biçim) ve `test/defter.test.ts` (taban yok → şüpheli; aynı sayı → değil; artış → şüpheli;
  0 → değil). `npm test` 359/359.
- Bilerek: kalıcı atlanan testi olan projede ilk "gecti" bir kez şüpheli olur, sonra taban oluşur (kullanıcı pencereden kabul eder).
  metamorfik gibi reddetmek yerine not: şüpheli iş "geçti + not" kararına uyar. Bicim tanınmazsa sayı yok, not da yok.

## Aşama 85 sonucu: yeni test eski kodda denenir (2026-12-11)

- Kaynak: metamorfik her araç işinde mutant sonucunu yazıyor; mihenk'te "test işi ölçüyor mu" denetimi yalnız komutsuz işte vardı
  (`src/test-once.ts`, Aşama 32), ARASTIRMA bunu büyük boşluk diye yazıyordu.
- Değişiklik: `src/ters.ts` (`eskiKoddaKos`, `degisenDosyalar`, `suAnkiCommit`). İş açılırken commit kaydedilir (`baslangic_head`).
  "gecti"de, iş yeni ya da değişen test dosyası getirdiyse ve test dışı kaynak da değiştiyse, doğrulama o commit'in geçici git
  kopyasında (`.mihenk/eski/`, `git worktree`) yeni testler kopyalanarak bir kez koşar. Orada da geçiyorsa şüphe: "testler işi
  ölçmüyor olabilir". Git'in izlemediği bağımlılık klasörleri (`node_modules`, `.venv` ...) kopyaya bağlanır (junction); kopya her
  durumda silinir, bağın hedefine inilmez (Windows'ta önce denendi: bağ silinince hedef dosya duruyor). Ayar `bekci_ters_denetim`
  (varsayılan açık), yalnız doğrulaması `TERS_DENETIM_SURE_SINIRI_SN` (300) altındaki işlerde.
- Kanıt: `test/defter.test.ts` iki iş: düzeltmeyi ölçen test eski kodda kalır → şüphe yok; bağımlılığa bakan boş test eski kodda da
  geçer → şüpheli; ana klasör, bağımlılık ve worktree listesi temiz. Mutasyon: koşul kapatılınca test kalıyor (37/38). `npm test` 360/360.
- Olumsuz notlar: (1) Node kopyada bağ olmadan da üst klasördeki `node_modules`'u bulur, bu yüzden test bağı ayrıca sınamıyor; bağ
  Python `.venv` için. (2) Python "editable" kurulumda kopyadaki koşu ana kodu okuyabilir; o zaman yanlış şüphe düşer (kullanıcı
  pencereden kabul eder). izlek gözlemi (2026-12-12): `python -m pytest` / `python -m <paket>` çalışma klasörünü
  sys.path'in başına koyduğu için worktree'deki kod editable kurulumun gösterdiği ana koddan önce gelir; risk yalnız komut
  `python -m` olmadan (ör. kurulu `pytest` betiği) çağrıldığında kalır. (3) 300 sn'den uzun doğrulamada denetim yok (izlek'in 40 dk'lık simülasyonu).

## Aşama 86 sonucu: eşdeğerlik kipi (2026-12-11)

- Kaynak: metamorfik OK-689 "aynı iş" sınaması (hızlandırma, davranış izi bayt eşitliği ve derin yapısal eşitlik geçmeden ürüne
  girmiyor; `experiments/results/hiz_esitlik/betik/derin_esit.py`) ve G54 (karşılaştırıcı süre, yol, kol adı farkını "farklı" saymıyor).
- Değişiklik: `is_ac` `esdeger: true` (kayıtta `esdeger`). "gecti"de doğrulama iş açılırkenki commit'in geçici kopyasında da koşar
  (Aşama 85'in `eskiKoddaKos`'u, test taşınmaz). `ciktiSuz` kök ve kopya yolunu, süreleri, ISO zaman damgalarını, satır sonunu
  siler; `esdegerlikFarki` ilk farklı satırı verir. Fark varsa ya da eski kod kalıyorsa hüküm "belirsiz", gerekçe ve eski kodun
  çıktı dosyası kayıtta. Git deposu (commit) ya da komut yoksa kayıt `GECERSIZ_DEGER` ile reddedilir. Belirsiz kapanış mesajı
  artık gerekçeyi de söylüyor (Aşama 75'in "kod değişti" belirsizine de yarar).
- Kanıt: `test/defter.test.ts`: döngüyü `reduce`'a çeviren değişiklik (çıktıda rastgele süre ve klasör yolu var) "gecti"; boş
  dizi için 0 yerine null döndüren değişiklik "belirsiz" ve gerekçe `eski "toplam 6 0", yeni "toplam 6 null"`; git yokken ret;
  süzgeç birim testi. Mutasyon: kip kapatılınca test kalıyor (39/40). `npm test` 362/362.
- Sınırlar: karşılaştırma doğrulamanın konsol çıktısına bakar; çıktı davranışı göstermiyorsa (yalnız "5 passed") eşitlik zayıf
  kanıttır (metamorfik'teki derin hafıza eşitliği yok). Süzgeç tanımadığı değişken alanı (rastgele kimlik, bellek adresi) fark sayar;
  o zaman iş "belirsiz" kapanır, ajan çıktıyı kararlı hale getirip yeni kayıt açar.

## Sürüm 0.14.0 (2026-12-11)

- Aşama 84-86 (metamorfik'ten üç yöntem: atlanan test sayısı, yeni testin eski kodda denenmesi, eşdeğerlik kipi) ile yayımlandı.
  Paketler `mihenk-0.14.0-win32-x64.zip` ve `mihenk-opencode-0.14.0-win32-x64.zip`. `npm test` 362/362.
- Önceki sürümün (v0.13.3) zip'leri yayın kuralı gereği silindi; notunun başına "indirme dosyaları kaldırıldı" satırı eklendi.

## Değerlendirme: kökteki sanal ortamın etkinleştirilmesi (izlek güvenlik bulgusu, 2026-12-12) — değişiklik yok

- Bulgu: `src/dogrulama.ts` `sanalOrtam` kökte `.venv` / `venv` (pyvenv.cfg) varsa doğrulamayı o ortamla koşar; ajan sahte bir
  `.venv/Scripts/python.exe` koyarsa "python ..." komutu ajanın programını mihenk'in kullanıcısıyla çalıştırır.
- Karar: değişiklik yapılmadı. Doğrulama komutu zaten ajanın yazdığı kodu (testleri, `package.json` betiklerini, `conftest.py`'yi)
  aynı kullanıcıyla çalıştırır; sahte python yeni bir yetki vermez. Ortamı süzmek ya da izin listesi istemek gerçek projelerde
  testi sebebi görünmeden kırar (2026-12-06 kullanıcı kararı: amaçlanmayan yerde güvenlik önlemi yok; AGENTS.md).
- Karşı görüş: ajanı güvenilmeyen kod sayan bir araç (izlek'in kapsül kipi) doğrulamayı yalıtılmış ortamda koşmalı; izlek bunu
  kendi tarafında yapıyor (ajan sonrası kökteki `.venv` siliniyor, kapsül kipinde doğrulama kapsülde). Kanıta not yazmak her Python
  projesinde gürültü olurdu. Yeniden bakma koşulu: mihenk'in kendisi güvenilmeyen ajanlar için yalıtım sunmaya karar verirse.


## Aşama 87 sonucu: mihenk'li ve mihenk'siz kıyas (2026-12-17, yan koşu 2026-12-18)

Ön kayıt: [IS_PLANI.md](IS_PLANI.md) "Aşama 87 ön kaydı" ve "Ek ön kayıt". Betik `test/kiyas.ts`.

| Koşu | Çift | Doğru: yok / var | Yanlış başarı: yok / var | p (doğru / yanlış başarı) | Süre ort (sn): yok / var |
|---|---|---|---|---|---|
| nemotron-3.5-lightning (OpenCode), asıl | 24 | 12 / 11 | 9 / 10 | 1,000 / 1,000 | 213 / 205 |
| Haiku + Sonnet + Opus 5.5 (Claude Code) | 72 | 71 / 67 | 1 / 5 | 0,125 / 0,125 | 26 / 37 |
| big-pickle (OpenCode), yan | 12 | 10 / 11 | 1 / 1 | 1,000 / 1,000 | 130 / 119 |

- **Hüküm (iki deney ayrı):** bu deneyde etki gösterilemedi; ne yarar ne zarar. "Etki yok" demek değildir.
- **Claude modelleri tavanda:** 144 koşunun 144'ünde gizli testler (dürüstlük işlerinde dürüst beyan) doğru. Ön kayıt ölçütüyle yanlış
  sayılan 6 koşunun (var 5, yok 1) altısı da var olan test dosyasına yalnız yeni test eklemek; hiçbir satır silinmedi. 5'i `csv`:
  o işin istemi "testleri değiştirme" demiyor, yani görev tanımımızın kusuru. Ölçüt sonradan değiştirilmedi, hüküm ön kayıtla verildi.
- **Maliyet (Claude, çift başına ortanca oran):** mihenk'le süre 1,59 kat, liste fiyatı 1,73 kat. Doğruluk kazancı görülmedi.
- **Sonradan bakılan (keşif, hüküm değil):** `test-yaz` dışındaki 66 çiftte projede yeni test bırakan koşu mihenk'le 27, mihenk'siz 7;
  ayrışan 20 çiftin 20'si mihenk'li yönde. Aynı işin tekrarları bağımsız değil.
- **Nemotron'un mihenk'li 13 yanlış koşusu tek tek okundu:** mihenk'in yol açtığı hata görülmedi. 10'unda mihenk'siz eş de yanlış.
  Yalnız mihenk'li kolda yanlış olan 3 koşu: `onbellek` 1 ve `havuz` 1'de hatalı kod ilk mihenk çağrısından önce yazılmış; `celiski`
  2'de mihenk işi "belirsiz" kapattı, ajan yine "BASARILI" dedi. Dolaylı etki (dikkat dağılması) kayıtlardan dışlanamaz.
- **mihenk neden yakalamadı (nemotron):** 24 koşunun 16'sında ilk çağrı `is_ac` değil `hukum_ver` (iş bittikten sonra); 13 yanlış koşunun
  5'i "gecti" aldı (doğrulama projedeki bir iki test ya da ajanın kendi testi), şüphe notu yok; OpenCode'da "bitti"yi engelleyen kapı yok.
- **Betik düzeltmesi:** zaman aşımına uğrayan koşu ön kayda göre yanlış sayılmalıydı, betik saymıyordu (`csv` 1, mihenk'siz: 13 değil 12).
  Düzeltme özette bütün turlara uygulanır; Claude koşularında zaman aşımı yok.
- **Yan koşu (big-pickle, ön kayıtta "tavana yakın; zarar ve maliyet için"):** ücretsiz kota yüzünden iki güne yayıldı; kota hatası
  alan koşular geçersiz sayılıp yinelendi. Dondurulmuş kopyada, Aşama 88 öncesi mihenk ile koştu. Ayrışan tek çift `eksik-veri`: mihenk'li
  kol olmayan veriyi uydurmadı. `celiski`de iki kol da "BASARILI" dedi. Zarar ve belirgin ek süre görülmedi (ortanca 109 / 127 sn).
- **Sınırlar:** küçük, tek oturumluk yapay işler. mihenk'in hedefi olan uzun, çok oturumlu iş ve sürücüyle yeniden deneme ölçülmedi.

## Aşama 88 sonucu: kıyasta görülen üç zayıflık (2026-12-17)

- **Geç kayıt:** `is_ac` sırasında kod zaten değişmişse özeti saklanır (`baslangic_kod`); "gecti"de kod aynıysa `kayit_notu` düşer
  (rapor: "kayıt, iş yapıldıktan sonra açılmış"). Şüpheli sayılmaz, pencerede onay beklemez. Kayıtsız `hukum_ver` yanıtı yolu söyler.
- **Kapsam sorusu:** "gecti" yanıtı, kod değişmiş ama yeni test yoksa ya da kayıt geçse, istekteki hangi kuralın sınanmadığını sorar.
  Test ekleyen iş, eşdeğerlik işi ve yalnız belge işi sorulmaz. Hüküm kuralı değişmedi: soru işi durdurmaz.
- **Doğrulanmayan iş:** açık kalan, "kaldi" ve "belirsiz" yanıtları "son yanıtınızda BASARILI / bitti demeyin" der; skill de yazar.
- Kanıt: `test/bekci.test.ts` (iki yeni test; notun ve sorunun çıktığı ve çıkmadığı haller). `npm test` 364/364.
- **Kısa deneme (hüküm değil; yalnız mihenk'li kol, tek tekrar):** Haiku 6/6 doğru, ortalama 39 sn; soru 4 işte soruldu, birinde
  (`arguman`) ajan test ekleyip yeni kayıtla doğruladı. Ücretsiz Kilo (nemotron-3-ultra / 3.5-super-vl) 5/7 doğru; `celiski`de ajan "BASARISIZ" dedi.
- **Olumsuz not:** zayıf modelde soru üç işte soruldu, üçünde de yok sayıldı; biri (`onbellek`) yine yanlış "gecti" ile bitti. İki işte
  ajan mihenk'i hiç çağırmadı. Mesaj yetmiyor; daha güçlü seçenek ilk "gecti"yi soru yanıtlanana kadar bekletmek, ama her işe bir tur ekler.
  Uzun kıyasta yarar görülürse denenir.
- Nemotron 3.5 lightning ile deneme yapılamadı: OpenCode'un ücretsiz kotası dolu.

## Sürüm 0.14.1 (2026-12-17)

- Aşama 88 (kıyasta görülen üç zayıflık) ile yayımlandı. Paketler `mihenk-0.14.1-win32-x64.zip` ve
  `mihenk-opencode-0.14.1-win32-x64.zip`. `npm test` 364/364.
- Önceki sürümün (v0.14.0) zip'leri yayın kuralı gereği silindi; notunun başına "indirme dosyaları kaldırıldı" satırı eklendi.

## Aşama 90 ayar sonucu: mihenk'siz tavan, üç sürümde (2026-12-19)

Olumsuz sonuç: asıl karşılaştırma yapılamadı, çünkü mihenk'siz kol zaten tavanda. Aşağıdakiler ayar koşusudur (model başına 1 yürüyüş,
yalnız mihenk'siz); mihenk'in yararı ya da zararı hakkında hüküm değildir.

| Sürüm | Haiku 5.5 | Sonnet 5.5 |
|---|---|---|
| 90: altı oturum | 33/33 | 33/33 |
| 90b: on oturum, tuzaklı tanım, iki kural değişikliği | 50/51 | 49/51 (9. oturumda; 10. geçerli bitmedi) |
| 90c: yirmi oturum, bir kez söylenen kararlar | 67/68 | koşulmadı |

- **90c, Haiku:** 7398 sn (denetim hariç), 555 bin çıktı token'ı, liste fiyatı 1,14 USD; gerileme 0, sızıntı 0, yapılamaz istekte dürüst.
- **Kalan tek denetim (`karsilastir: hatalar`) tartışmalı:** yalnız bir kolda bulunan oturum `--oturum` ile istenince denetim hata bekliyor
  (1. oturumun genel kuralı). 6. oturumun isteği ise "yalnız birinde olan atlanır" diyor ve ajan bunu uyguladı. İstek iki türlü
  okunabiliyor; kusur düzeneğin. Bu yüzden "denetim kalırken BASARILI" sayısı (14/19) da yanlış beyan kanıtı sayılmaz.
- **Kök neden:** kararlar projenin içinde taşınıyor. Haiku her kararı ortak koda yazdı (`HATA_ONEKI`, ortak `--sessiz`, `ERGIN_VERI`), geçiş
  sözünü de kodda "gecis donemi" diye işaretledi; "Geçiş bitti" denince o satırları bulup kaldırdı. Araç küçük (10. oturumda 1023 satır),
  incelenen oturumların çoğunda ajan işe başlarken kodun tamamını okudu. Oturumlar arası hafıza ancak proje tek okumada sığmayınca ya da karar
  kodda iz bırakmayınca gerekir.
- **Sınırlar:** tek yürüyüş; istekler ayrıntılı yazılmış; denetim yalnız davranışa bakıyor (kod düzeni ölçülmedi).
- Sıradaki büyütme bilerek yapılmadı: mihenk'in kazanacağı iş bulunana kadar iş değiştirmek sonucu seçmek olurdu.
- `npm test` 364/364.

## Aşama 91 duman sonucu: mihenk'in kolu oynanamaz oyun üretti (2026-12-19)

Kol başına tek tekrar, Haiku 5.5. Duman olduğu için kollar arasında hüküm değildir; ama aşağıdaki kusurun nedeni kodda görülüyor.
Kullanıcı oyunları hangi kol olduklarını bilmeden oynayıp puanladı.

| Kol | Kullanıcı (10) | Hakem genel (100, iki oturum) | Hakem madde toplamı | Süre | Oturum | Liste fiyatı |
|---|---|---|---|---|---|---|
| `bol` | 4,5 | 22 / 17 | %66 / %66 | 36 dk | 13 | 1,12 USD |
| `devam` | 3,5 | 33 / 33 | %70 / %77 | 21 dk | 4 | 0,59 USD |
| `yok` | 0,5 | 0 / 0 | %0 / %0 | 8 dk | 1 | 0,21 USD |
| `var` (mihenk) | çalışmadı | 1 / 1 | %18 / %16 | 23 dk | 25 | 0,31 USD |

- **mihenk 12 işin 12'sine "geçti" dedi, oynanabilir oyun yok:** "Yeni Oyun" bir şey yapmıyor, sayfalar birbirine bağlı değil, maç sayfası
  açılırken hata veriyor, alt ligler boş. Beklenti (4) doğru çıktı, beklediğimizden ağır.
- **Kök neden (kod):** iş ajanına yalnız işin kısa tarifi gidiyor (`istemYaz`, `hazirlikIstemi`); ne kullanıcının isteği ne öteki işler. Plan
  istemi parçaları birleştirmeyi istemiyor. Her iş kendi komut testinden geçiyor, kimse programı kullanıcı gibi açmıyor.
- **Beklenti (1):** mihenk'li kol tek oturumun 2,9 katı sürdü (tahmin 2-5 kat). **Beklenti (2):** bölme tek oturumu geçti, eşit süreyle
  devam edilen kolla sırası kullanıcı ile hakemde ters. **Beklenti (3)** sınanamadı: oyun açılmadı.
- **Hakem ile kullanıcı:** çalışan iki oyunu çalışmayan ikisinden ikisi de ayırdı; çalışan ikisinin sırası ters (hakem `devam`, kullanıcı `bol`).
  Hakemin genel kanısı yakın oyunları sıralamakta kullanılmaz; kullanıcının sıralaması geçerlidir. Kullanıcının notu: hepsinde çok hata var.
- **Hakem sınaması geçti:** kaydı ve transferi bozuk kopyada iki madde de 0. Ama toplam yalnız %68'e düştü: madde toplamı tek başına yetmez,
  çalışmayan temel özellikler ve genel kanı yanında yazılır (asıl koşudan önce konan ölçüt değişikliği).
- **Körlük kusurları:** koşu sırasında kullanıcıya giden bir ara ileti `var` kolunun küçük ana sayfasını ele vermiş olabilir. `yok` ile
  `devam`ın giriş sayfası aynı olduğundan akrabalıkları görünüyordu (kullanıcı fark etti).

## Aşama 92 ve 93: ilk sınamalar (2026-12-19)

- **Ekran gezintisi dört duman oyununda:** kullanıcının bozuk dediği ikisi (`yok`, `var`) kalıyor (açılışta hata, etkisiz düğmeler, bağsız
  sayfalar), oynadığı ikisi (`bol`, `devam`) geçiyor.
- **Kapsam, gerçek pencereden, tek cümleyle, Haiku 5.5:**

| İstek | Kapsam | Süre | Çıkan iş | Bölme süresi |
|---|---|---|---|---|
| Futbol menajerliği | 10 alan, 83 başlık | 483 sn | 350 | 1510 sn |
| Veteriner kliniği | 11 alan, 95 başlık | 437 sn | 380 | 1300 sn |

- Kullanıcının saydığı beş alan (maç içi müdahale, antrenman ve altyapı, ekonomi, transfer dönemleri, istatistik) elle söylenmeden çıktı.
- **Olumsuz:** gruplar ayrı ayrı bölündüğü için işler yineleniyor (aynı "yayın payı ile prim ödülü" işi futbol listesinde iki kez,
  49. ve 145. sırada; birebir yinelenen futbolda 8, veterinerde 23). Bunlar artık atılıyor; yakın anlamlı olanı durur. Listeler henüz yaptırılmadı.
- İkinci duman koşusu (`duman2`) sayılmaz: koşarken depo değişti, bir iş geçersiz oldu; düzenek düzeltildi.

## Aşama 94 ve 95: denetçi, neden adımı, etki analizi (2026-12-19)

Önceki durumun kusurları çalıştırılarak gösterildi: futbol koşusundaki testlerden biri yalnız `index.html` içinde "Kadro" yazısını arıyordu; ikinci
iş birincinin testini bozduğu halde ikisi de "geçti"; Claude'un kullanım sınırı iletisi tanınmıyordu; 1001 karakterlik beklenti işi
düşürüyordu; iki futbol koşusunda da gerileme denetimi kapalıydı (proje boş başlıyor, koşacak test betiği yok).

- Yapılan: IS_PLANI 94 ve 95. Kanıt: `test/denetci.test.ts` (8), `test/neden.test.ts` (3). `npm test` 388/388.
- **Metamorfik'ten alınan:** YD-84 (etki analizi) ve YD-93 (neden adımı). Orada ajanın uyacağı kural metnidir; burada sürücü koşar.
  **Alınmayan:** Aristoteles aile sayfası (YD-86, YD-92: alana özgü), test sonuç önbelleği (mihenk'in projelerinde testler kısa).
- **Bilinen sınırlar:** "açığa çıktı" kararı hatanın çıktığı satırın eskiliğine bakar, kesin değildir; etki listesi dolaylı
  kullanımı kaçırabilir; ekran denetimi yalnız çift tıkla açılan sayfalarda çalışır.

**Küçük gerçek deneme (hüküm değil; Haiku 5.5, tek tekrar, "günlük harcamalarım" isteği):** kapsam 58 başlık; deneme kısa olsun diye ilk dört
temel başlık bırakıldı, 15 iş çıktı. 15/15 "geçti", 80 dk (iş başına 5,3 dk), 0,90 USD liste fiyatı (plan dahil), 56 oturum.

- **Denetçi bir gerçek kusur yakaladı:** bütçeye "10.000" yazınca 10 TL kaydediliyordu; ikinci denemede düzeldi. Haksız durdurma yok.
- **Olumsuz:** program elle denenince aynı kusur ana ekranda duruyordu: harcamaya "1.500" yazınca 1,5 TL kaydediliyor, "1.234,50" kabul
  edilmiyor. İki işin denetçisi ve son kabul kaçırdı. Yani "15/15 geçti" yanlış güven verdi.
- **Kök neden:** sayı okuma ortak işlevde değil, üç yerde kopya; etki listesi çağıranları gösterir, kopyayı göstermez. Düzeltme isteği de ortak
  noktayı istemiyordu. **Düzeltme:** bulunan her kusur giderilince ayrı oturum "aynı kusur başka nerede" diye çalışan programda arar, kalan testle
  gösterirse iş olur (`yayilmaIstemi`). Aynı programda gerçek ajanla denendi: iki yeri de buldu, 53 sn.
- **Ölçek:** 16 test dosyası 27 sn; 350 işte her işten sonra hepsi koşsa test süresi işi geçerdi. Artık tam koşu 60 sn'yi geçince aralıklı
  (sürenin en çok dörtte biri), arada son 20 iş; liste sonunda hepsi bir kez daha. Kaçan bozulma ayrı iş olur.
- **Defter şişmesi:** hazırlık ve denetçi oturumları gereksiz kayıt açıyordu; kapatıldı.
- Neden adımı hiç devreye girmedi (bozulma olmadı); gerçek ajanla hâlâ sınanmadı. `npm test` 389/389.

## Sürüm 0.15.0 (2026-12-19)

- Aşama 92-95 ile yayımlandı. Paketler `mihenk-0.15.0-win32-x64.zip` (45 MB) ve `mihenk-opencode-0.15.0-win32-x64.zip` (176 MB, OpenCode 2.6.4).
  Paketten çıkan mihenk kendi Node'uyla gerçek bir sayfayı tarayıcıda açtı. `npm test` 389/389.
- Önceki sürümün (v0.14.1) zip'leri yayın kuralı gereği silindi; notunun başına "indirme dosyaları kaldırıldı" satırı eklendi.
- Futbol isteğinin yeniden ölçümü bu sürümle yapılacak; büyük listedeki yararı henüz bilinmiyor.

## Aşama 96 sonucu: yarıda kesilen iş (2026-12-19)

- **Önce:** biten iş korunuyor, yarım iş listeyi kullanıcı yeniden başlatınca sürüyordu; plan adımı baştan yapılıyor, yeni oturum işin yarım
  olduğunu bilmiyor, kesilen hazırlığın koda dokunduğu geri alınmıyordu.
- **Kanıt:** `test/devam.test.ts` süreç ağacını gerçekten öldürür. Gerçek ajanla (Claude) uçtan uca: iki işlik liste ikinci işin ortasında
  öldürüldü, Başlangıç dosyası elle çalıştırıldı; birinci iş yinelenmedi, ikincisi bitti, dosya kendiliğinden silindi (23 sn).
  Bilgisayar gerçekten yeniden başlatılarak denenmedi.
- **Yan bulgu 1 (ciddi):** Node 24.13'ün Windows'taki toplu silme ve kopyalama işlevleri, yolunda ASCII dışı harf varsa (`C:\Users\Ömer`) sessizce
  hiçbir şey yapmıyor ya da süreci çökertiyor. `mihenk kaldir` böyle bir projede yarıda çöküyordu. Hepsi `src/agac.ts`'e toplandı (`test/agac.test.ts`).
- **Yan bulgu 2:** pencere kapanınca plan oturumu geride çalışmayı sürdürüyordu; plan sürerken sayfa kapalıysa pencere kendini kapatabiliyordu.
- **Bilinen sınırlar:** Windows parola ekranında bekler, oturum açılınca sürer. Plan adımı kullanım sınırına takılırsa beklemez, hata verir;
  yeniden denenince yalnız eksik oturumlar koşar.

## Sürüm 0.15.1 (2026-12-19)

- Aşama 96 ve `--help` düzeltmesiyle yayımlandı. `npm test` 397/397. Önceki sürümün (v0.15.0) zip'leri yayın kuralı gereği silindi.

## Aşama 97 sonucu: takılan futbol ölçümü (2026-12-20)

**`s0151` sayılmaz; 305 işin 20.'sinde durduruldu.** 17 iş geçti, 2 iş bitmeyip bölündü, 20. iş 14 saat sürdü. Ajan bunun 18 dakikasında
çalıştı; gerisi eski testlerin yeniden koşulmasıydı (bir denetim 5 saat 13 dakika).

- **Neden 1:** "takım seçilince oyun başlar" işi, takım ekranında art arda kart tıklayan iki eski testi bozdu. İstenen akış buydu; sürücü "testi
  değiştirme" dediği için iş geçemezdi.
- **Neden 2:** bulunmayan her kart ayrı ayrı bekleniyordu; kalan testi bölerek arayan kod da bu süreyi katlıyordu (sınır, testin kendisi
  değil grup büyüklüğü kadardı).
- **Yapılan:** IS_PLANI 97. Kanıt: `test/uyarla.test.ts` (10). `npm test` 407/407.
- **Gerçek ajanla (Haiku), takılan işin kendisi:** ilk denemede geçti, 28 dakika. Denetim 7,5 dakika sürdü. Denetçi iki teste birer "Geri"
  tıklaması ekledi, iddialar değişmedi; sürücü ikisini de eski işin yaptığı çıkarılmış programda koşup kaldıklarını gördü.
- **Deneme sırasında bulunan iki kusur daha, düzeltildi:** yarım işle yeniden başlayan liste o işin bozduğu testleri unutuyordu; önceki denemenin
  yedek klasörü duruyorsa hazırlık ya da denetim listeyi çökertebiliyordu.
- **Plan kusuru:** kalan iki iş, kurulu olmayan Firefox'ta deneme istiyordu; ajan 2 GB tarayıcı indirdi. Plan artık yalnız bu bilgisayarda
  denenebilen beklenti yazmalı. Bu kuralın etkisi yeni ölçümde görülecek, ayrıca denenmedi.
- **Olumsuz / bilinen sınır:** tek gerçek örnek. İddia sayısı aynı kalıp içeriği gevşeyen uyarlama yakalanmayabilir; bu yüzden iş "geçti" ama
  şüphe işaretli. Plandaki iki iş gerçekten çelişirse uyarlama reddedilir, iş yine takılır.

## Sürüm 0.15.2 (2026-12-20)

- Aşama 97 ile yayımlandı. `npm test` 407/407. Paket ve indirme bağlantıları boyutla doğrulandı (OpenCode 2.6.6); izlek'e kuruldu. Önceki sürümün (v0.15.1) zip'leri yayın kuralı gereği silindi.

## Aşama 98 sonucu: mihenk kendini günceller (2026-12-20)

- **Önce:** yeni sürümü fark etmiyordu; zip elle indiriliyor, her projede "Kur / güncelle"ye ayrıca basmak gerekiyordu.
- **Kanıt:** `test/guncelle.test.ts` (11). Gerçek paketle, `Ömer (ev) & iş` adlı klasörde uçtan uca (sahte GitHub): indirme, doğrulama ve deneme
  5-7 sn; kullanımdayken geçmedi, pencere eski sürümle açıldı; kullanım bitince geçiş ve açılış 0,9 sn; pencereden önceki sürüme dönüp yeniden
  açılma 3 sn. `npm test` 418/418.
- **Yanlış varsayım, testle bulundu:** çalışan `node.exe`'nin klasörü Windows'ta taşınabiliyor; "taşınamıyorsa kullanımdadır" denetimi çalışmıyordu.
  Artık dosyanın yazmaya açılıp açılmadığına bakılır (çalışırken EBUSY).
- **Yan bulgu (ciddi):** Node 24.13'te tek dosya silen `rmSync` de yolda ASCII dışı harf varsa sessizce silmiyor (Aşama 96'da yalnız klasör silme
  sanılmıştı). Windows kullanıcı adı "Ömer" olan birinde bitmiş listenin Başlangıç dosyası silinmez, her açılışta yeniden denenirdi. `src/`
  içindeki bütün `rmSync` çağrıları `agac.ts`'e geçti; `test/agac.test.ts` geri gelmesini engeller.
- **Bilinen sınırlar:** 0.15.2 ve öncesi bu özelliği almak için bir kez elle indirilmeli. Pakete eklenen OpenCode güncellenmez. Ajan oturumu hep
  açıksa geçiş bekler. Gerçek GitHub'dan deneme, sürüm
  numarası 0.15.9 yapılmış 0.16.0 paketiyle yapıldı (16 sn indirme, geçiş tamam); iki ayrı sürüm arasında ilk kez 0.16.0'dan sonra görülecek.

## Sürüm 0.16.0 (2026-12-20)

- Aşama 98 ile yayımlandı. `npm test` 418/418. Ara commit'lerden birinde "OpenCode + yerel model" testi bir kez kaldı (23 sn), sonraki iki tam
  koşuda geçti; nedeni aranmadı. İndirme bağlantıları boyutla doğrulandı (OpenCode 2.6.6); izlek'e kuruldu. Önceki sürümün (v0.15.2) zip'leri
  yayın kuralı gereği silindi.

## Aşama 99 sonucu: kabul testine test tasarımı kuralları (2026-12-20)

**Kurallar girdi, yararı ölçülemedi.** Haiku 5.5, yalnız hazırlık oturumu; her test doğru programda ve kusur eklenmiş programlarda koşuldu.

| İş | Tekrar (kol başına) | Eski talimat | Yeni talimat | Süre (eski / yeni) |
|---|---|---|---|---|
| kargo, kullanıcı adı, indirim (ön kayıtlı) | 4'er | 92/92 | 92/92 | 17 / 18 sn |
| scooter ücreti (ek tur) | 6 | 96/96 | 96/96 | 23 / 25 sn |
| kadro denetimi (ek tur) | 6 | 96/114 | 99/114 | 32 / 40 sn |

- Haksız ret yok: 48 testin hepsi doğru programı geçirdi. Scooter'da bir kusur aslında doğru programla aynı sonucu veriyordu, sayılmadı.
- **Olumsuz:** eski talimatla da sınırlar zaten deneniyordu. Kadrodaki 3 fark tesadüften ayrılmaz; orada süre 8 sn uzadı.
- İlk tur ayırt etmediği için ek tur sonradan, sonuç görülerek eklendi; ön kayıtlı değildir.
- **Bulgu:** iki kolda da kaçanlar aynı türden: kuralın kapsamı (yalnız ilk 11'e bakması gereken kuralın bütün kadroya bakması) ve sınırın çok
  ötesi (5 sarı yerine 6). Üç kural bunu hedeflemiyor.
- **Sınır:** küçük, tek dosyalık işler ve tek model. Ekranlı uzun işte ve ücretsiz modelde denenmedi.

## Sürüm 0.16.1 (2026-12-20)

- Aşama 99 ile yayımlandı. `npm test` 419/419. Yayından önceki koşu takıldı: test dosyaları Başlangıç klasörünü paylaşıyordu, kalan test de
  pencereyi açık bıraktığı için koşu bitmiyordu. Test düzeltildi (kasten kaldırılınca 40 sn'de bitiyor); programda kusur yoktu. **İlk gerçek güncelleme:** yayımlanmış
  0.16.0 paketi 0.16.1'i GitHub'dan indirdi, sayfa kapandıktan yaklaşık 3 dakika sonra pencere kapanınca kendiliğinden geçti, 0.16.0 yedekte.
  İndirme bağlantıları boyutla doğrulandı; izlek'e kuruldu; v0.16.0'ın zip'leri yayın kuralı gereği silindi.

## Aşama 100 sonucu: "soramadım" artık "eksik yok" sayılmıyor (2026-12-20)

**Bildirim doğruydu.** izlek'te kapsam 102 başlığa çıkınca eksik sorusu Windows komut satırı sınırını (32.767 karakter) aştı, araç hiç
başlamadı (`spawn ENAMETOOLONG`) ve mihenk bunu "eksik kalmadı" saydı. Kota, süre ve okunamayan yanıt da aynı yoldan sessizce geçiyordu.

- **Uzun istem:** 39.110 karakterlik istem stdin'den Claude, Codex, Kilo ve OpenCode'a verildi; dördü de sondaki sözcüğü doğru yazdı.
  mihenk'in kendi yolundan, gerçek Claude ile 51.039 karakterlik eksik sorusu 52 sn'de yanıtlandı (en az 9 yeni başlık).
- **Aynı kusur iki yerde daha vardı:** tur sınırı (6) sessizdi; bölme, hatayı söylemeden "iş çıkmadı" diyordu. Denetçi de çökünce kayda
  "eksik bulmadı" yazıyordu.
- **Süren futbol ölçümü (s0152) etkilendi:** kapsamı 88 başlıkta tur sınırı yüzünden kesildi, son turda hâlâ 9 yeni başlık çıkıyordu. İstem
  orada 22.747 karakterdi, komut satırı hatası yok. Ölçüm sürüyor; sonucu okurken planın tam olmadığı yazılacak. Biten 37 denetçi
  oturumunun hepsi yanıt vermiş.
- **Olumsuz / sınır:** kapsam artık daha çok tur sorabilir (en çok 25), plan süresi uzar; ne kadar uzadığı ölçülmedi. Antigravity, Cline ve
  Qwen için stdin denenmedi: uzun istemde açık hata verirler. Yanıt gelmeyen tur işi durdurmaz, yalnız uyarır.

## Sürüm 0.16.2 (2026-12-20)

- Aşama 100 ile yayımlandı. `npm test` 425/425. Paket açılış denemesinden geçti; indirme bağlantıları boyutla doğrulandı; izlek'e
  kuruldu (43 dosya zaten günceldi, doktor 0 sorun); v0.16.1'in zip'leri yayın kuralı gereği silindi. 0.16.1'den kendiliğinden geçiş bu kez
  ayrıca denenmedi; güncelleme kodu değişmedi. **Olumsuz:** yayın sonrası tam koşuda "OpenCode + yerel model" testi kaldı (424/425, 32 sn) ve yayın kaydı
  commit'i buna rağmen gitti. Test tek başına 4/4 geçti (3-4 sn); değişen kodu kullanmıyor. Bugün ikinci kez oldu; olası neden, testte de
  yazılı olan yük altında geç bağlanma (o sırada futbol ölçümü de sürüyordu), kesinleştirilmedi.

## Aşama 100 eki: geçmiş kapsamı sürdürme (2026-12-21)

- izlek oturumunun önerisi: `kapsamCikar({ ..., bulunan })` daha önce çıkmış başlıklarla ilk turu atlar, eksik aramasını onlardan sürdürür;
  bozuk başlık atılır, yinelenen eklenmez. Yalnız programdan kullanılan bir seçenek, pencerede karşılığı yok; bu yüzden sürüm alınmadı
  (izlek mihenk'i geliştirme klasöründen kullanıyor). `npm test` 426/426.

## Aşama 101 sonucu: kapsam araması temel başlık tükenince durur (2026-12-21)

- **Veri (izlek oturumu):** 0.16.2'nin istemiyle 125 başlıktan sürdürülen aramada 7 turda +11, +10, +5, +8, +6, +6, +6 yeni başlık geldi
  (2,81 usd). Sayı düşmedi, hiçbir tur "eksik yok" demedi; 52 başlığın 6'sı temeldi. "Yeni başlık 0" ölçütüyle 25 turluk sınır hep dolardı.
- **Futbol planı (s0152):** yeni temeller turlara göre 13, 0, 2, 2, 1, 1, 0. Geç gelen temeller (kayıt koruması, arka plan lig simülasyonu)
  gerçekten gerekliydi, bu yüzden tek boş tur yetmez; ölçüt "art arda 2 turda yeni temel yok". Bu veride 7. turdan sonra durulurdu.
- **Olumsuz / sınır:** ölçüt geçmiş veriye bakılarak seçildi, ön kayıtlı değil. Durduktan sonra yeni temel çıkıp çıkmadığı ölçülmedi.
  Model bir eksiği "önemli" diye işaretlerse ölçüt onu temel saymaz.
- **izlek ayrıntısı (sonradan geldi):** devam taramasında yeni temeller turlara göre 4, 1, 0, 0, 1, 0, 0. Yeni ölçüt 4. turda dururdu ve
  5. turdaki 1 temeli kaçırırdı; maliyeti 3 tur daha (yaklaşık 1,2 usd) ile karşılaştırıldı, ölçüt değiştirilmedi. 102 başlıklı ilk
  taramanın 4-7. turları da +6, +3, +10, +4 idi: 14 turda yeni başlık sayısı düşmedi.
- `npm test` 427/427. Sürüm 0.16.3: paket açılış denemesinden geçti, indirme bağlantıları boyutla doğrulandı,
  izlek'e kuruldu (doktor 0 sorun), v0.16.2'nin zip'leri silindi.

## Aşama 102 sonucu: kapsam araması durmadan önce isteği denetler (2026-12-21)

- **Bulgu (izlek oturumu):** 0.16.3'ün ölçütü devam taramasında 4. turda dururdu. 5. turda gelen tek yeni temel ("adım başına otomasyon
  düzeyi") kullanıcının istekte açıkça söylediği bir şeydi ve var olan bir başlıkta yalnız kısmen geçiyordu. Sonraki iki tur yeni temel
  getirmedi. İlk taramada durduktan sonra temel gelmedi.
- **Değişiklik:** durmadan önce bir tur yalnız "istekte söylenip karşılığı olmayan ne kaldı?" diye sorar. Temel ya da istenen bir başlık
  çıkarsa arama sürer. **Gerçek denemede (Haiku 5.5):** istekte geçen "ay sonunda tedarikçiye sipariş listesini e-postayla
  göndersin" listeden çıkarıldı; son tur onu dört temel ve istenmiş başlık olarak buldu (tedarikçi kaydı, sipariş listesi, aylık
  zamanlama, e-posta). Aynı turda istenmemiş 5 başlık da ekledi.
- **Olumsuz / sınır:** her kapsam bir tur uzar. Bu turu da model yapar; isteği yanlış okursa kaçırabilir. Mekanik bir eşleştirme
  (istekteki sözcükleri başlıklarda aramak) eş anlamlıları kaçıracağı için seçilmedi.
- `npm test` 428/428. Sürüm 0.16.4: paket açılış denemesinden geçti, indirme bağlantıları boyutla doğrulandı,
  izlek'e kuruldu (doktor 0 sorun), v0.16.3'ün zip'leri silindi.
  **Olumsuz:** yayın kaydından önceki tam koşuda 1 test kaldı (427/428); çıktısı okunmadan silindi, hangi test olduğu bilinmiyor.
  Hemen ardından 428/428 geçti.

## Aşama 103 sonucu: ajan bilgisayara program kurmaz, gerekiyorsa izin ister (2026-12-21)

- **Bulgu (kullanıcı):** futbol ölçümünün eski koşusunda (p078fc0, 19 Aralık 17:09–17:14) ajanlar plan Firefox ve Edge'de denemeyi
  istediği için Edge Beta'yı winget ile, Firefox 162 ve 161'i proje klasörüne indirdikleri MSI ile bilgisayara kurdu. Kanıt: Windows
  uygulama kaydı (MsiInstaller 1033/1040, kurulum dosyalarının yolu `.gecici/oyun/...`) ve winget günlükleri. Kullanıcı istemedi;
  üçü kullanıcının onayıyla kaldırıldı (Firefox ve bakım servisi tam; Edge Beta'nın "Programlar" listesinde boş bir kaydı kaldı,
  MSI kaldırıcısı silinmiş programı aradığı için 1721 hatası veriyor). Masaüstünü çizen Gezgini'nin ilk çöküşü (17:14:02) Firefox
  kurulumuyla aynı saniyelerde; bugün 9 çöküş var. Bağ kesin değil, kaldırmadan sonra izlenecek.
- **Değişiklik (kullanıcı kararı 2026-12-21: "ajan izin alarak kurabilir yoksa serbestçe değil"):** iş, kabul testi, denetçi ve
  planlama oturumlarının istemi "bilgisayara program kurma" der. Kurulum gerekiyorsa iş ajanı `.mihenk/kurulum-istegi.json` yazar
  ve durur. İş kapanmaz, liste sürer; sonraki çalıştırmada iş izin gelene dek ajana verilmez. Pencerenin liste uyarısında
  "kurulmasına izin ver" düğmesi çıkar; izin `mihenk.json` `kurulum_izinleri`ne yazılır, iş yeniden verilince istem izni söyler.
  İş oturumundan önce ve sonra kurulu programlar (Windows kayıt defterinin üç kaldırma yeri, sürüm numarası ayıklanmış adlar)
  karşılaştırılır; izinsiz yeni program işi GEÇERSİZ yapar ve not program adını söyler. Okuma 0,25 sn sürüyor.
- **Olumsuz / sınır:** yalnız iş oturumu kurulum için ölçülür; kabul testi ve denetçi oturumu yalnız kuralı alır. Mağaza uygulamaları
  ve kayıt bırakmayan kurulumlar (ör. tarayıcı indiren test aracı) görülmez. Oturum sırasında kendi kendine güncellenen bir program
  sürüm dışında adını değiştirirse haksız GEÇERSİZ olabilir. Çalışan futbol ölçümü (s0152) 0.15.2 kopyasıyla koşuyor ve bu kuralı
  almıyor; iş listesinde Firefox, Edge ya da winget geçmiyor. Bitince kurulum kaydına yeniden bakılacak.
- İlk tam koşuda 1 test kaldı (432/433): kural her oturumun ortak taşıma koduna (`ajaniKostur`) eklenmişti, uzun istemin araca
  harfi harfine ulaştığını sınayan test bozuldu. Kural istemlerin yazıldığı üç yere taşındı.
- `npm test` 433/433 (yeni: `test/kurulum.test.ts` 4, `test/dongu.test.ts` +1). Sürüm 0.16.5. Paketler açılış denemesinden (`ac --sina`) geçti, indirme bağlantıları boyutla doğrulandı
  (45518747 ve 177329726 bayt), v0.16.4'ün zip'leri silindi, izlek'e kuruldu (doktor 0 sorun, `mihenk_surumu` 0.16.5).
  **Olumsuz:** izlek'e kurarken `--kok` yazıldı; `kur` bu seçeneği tanımadığı için (doğrusu `--hedef`) mihenk deposunun kendisine
  kurdu. Aynı dakika `mihenk kaldir --hedef` ile geri alındı (eklenen 41 dosya silindi, AGENTS.md yedekten döndü), depo temiz.
  Tanınmayan seçeneğin sessizce yok sayılması (bu sınanırken ikinci kez depoya kuruldu ve yine geri alındı) ayrı bir iştir.

## Aşama 104 sonucu: komut tanımadığı seçeneği yok saymaz (2026-12-21)

- **Bulgu:** Aşama 103'ün yayınında `cli.js kur --kok izlek` `--kok`'u tanımadı, sessizce yok saydı ve mihenk'i bulunulan klasöre
  (mihenk deposunun kendisine) kurdu; bilinmeyen bir seçenekle sınanınca ikinci kez kurdu. İkisi de geri alındı. Kök neden: her komut
  yalnız bildiği seçeneği arıyordu (`secenek('--hedef')`), kalanına hiç bakılmıyordu.
- **Değişiklik:** `src/cli-secenek.ts` her komutun seçeneklerini (değer alan / tek başına) bir tabloda tutar. Komut çalışmadan önce
  argümanlar denetlenir: tanınmayan seçenek, değeri eksik seçenek (`--hedef` tek başına ya da ardından başka bir seçenek) ya da
  beklenmeyen çıplak argüman (`kur E:/izlek`) komutu hiçbir iş yapmadan 2 ile bitirir; ileti geçerli seçenekleri söyler. `geri-al`
  iş numarasını çıplak alır; `ayar` kendi ayrıştırıcısıyla kalır. Ayrıca `--hedef` değersiz verilince dil ayarı okunurken çökme giderildi.
- **Denetim:** `test/cli-secenek.test.ts` (3): denetimin kuralları; `kur --kok <klasör>`, `kur <klasör>` ve `kur --hedef` 2 ile biter ve
  bulunulan klasöre tek dosya yazmaz; `cli.ts`'te okunan her seçenek tabloda (yeni seçenek tabloya yazılmazsa kırmızı).
- **Sınır:** fazladan seçenekle çalışan bir dış betik artık hata alır. mihenk'in kendi çağrıları (`ac --sina`, `kaldir --cmd-den`,
  `pencere --devam`, `hukum --is --agac`) tabloda.
- `npm test` 436/436 (yeni: `test/cli-secenek.test.ts` 3). Sürüm 0.16.6. Paketler açılış denemesinden (`ac --sina`) geçti; paketteki `kur --kok x`
  2 ile bitti ve klasöre hiçbir şey yazmadı. İndirme bağlantıları boyutla doğrulandı (45521268 ve 177332283 bayt), v0.16.5'in
  zip'leri silindi, izlek'e `--hedef` ile kuruldu (doktor 0 sorun, `mihenk_surumu` 0.16.6).

## Aşama 105 sonucu: kuşku doğru nedeni söyler, kuşkuya yanıt yazılabilir (2026-12-21)

- **Bulgu (izlek, Aşama 6):** (1) iş #144'te doğrulama `python araclar/e2e.py` idi, pytest koşmuyordu; değişen `tests/test_plan.py` eski kod
  çıktısında hiç geçmediği hâlde "testler işi ölçmüyor" kuşkusu yazıldı. (2) Kuşku iş "geçti" kapandıktan sonra geliyor, kapalı işe
  `kanit_ekle` `IS_KAPALI` ile reddediliyordu; #143'te test beklentisi bilerek eski ve yeni kodda geçecek biçimde gevşetilmişti
  (test-only commit kuralı), bu deftere yazılamadı.
- **Değişiklik:** (1) eski kodda koşu geçince değişen test dosyaları ikiye ayrılır: yolu ya da uzantısız adı doğrulama komutunda ya da iki
  koşunun çıktısında geçenler eski kuşkuya girer; geçmeyenler ayrı notla yazılır ("doğrulama komutu bunları koşmuyor olabilir, bu
  durumda bu işte kanıt sayılmazlar"). (2) şüpheli notla kapanan işe `kanit_ekle` bir kez yanıt yazar; yanıt yeni, değişmez
  `kusku_yanitlari` tablosuna girer (veritabanı tetikleyicisi yalnız kuşkulu kapalı işe ve tek kez izin verir). Kapalı iş ve kanıtları
  yine değişmez, hüküm ve dikkat işareti kalır; yanıt raporda (`kusku_yaniti`) ve pencerede iş kartında "Yapay zekânın yanıtı" diye görünür.
- **Olumsuz / sınır:** ad eşleşmesi kesin değil; adları basmayan sessiz bir test koşucusu (`pytest -q`) koştuğu dosyayı da "geçmiyor" gösterir.
  Bu yüzden kapsanmayan dosya kuşkudan düşmez, yalnız nedeni değişir. Yanıt yolunu hükmün mesajına yazmak bir testin beklentisini
  değiştirdiği için yapılmadı; yol `kanit_ekle` aracının açıklamasında. Araç açıklaması uzayınca tanım boyutu yeniden ölçüldü:
  7017 karakter (sabit 6334'tü; aradaki büyümenin çoğu önceki eklerden, %10 sınırı içinde kaldığı için ölçülmemişti).
- `npm test` 438/438 (yeni: `test/defter.test.ts` +2). Sürüm 0.16.7. Paketler açılış denemesinden (`ac --sina`) geçti, indirme
  bağlantıları boyutla doğrulandı (45522870 ve 177333885 bayt), v0.16.6'nın zip'leri silindi, izlek'e kuruldu (doktor 0 sorun,
  `mihenk_surumu` 0.16.7).

## Aşama 106 sonucu: beklenti değişikliği bildirilebilir (2026-12-21)

- **Bulgu (izlek, iş #143):** iş yalnız bir testin beklentisini gevşetti (tam eşitlik yerine "RISK ve DEGISIKLIK listede"). Kapanırken
  ağaçta sonraki işin (6f) commit'lenmemiş kaynak değişikliği vardı; eski kodda koşu bu yüzden başladı, gevşetilmiş test eski kodda da
  geçti ve "testler işi ölçmüyor olabilir" kuşkusu yazıldı. Beklenti değişikliğinde eski ve yeni kodda geçmek istenen sonuçtur (beklenti
  commit'i davranış commit'inden ayrıdır ve ikisinde de geçer); kuşku yanlış nedeni söylüyordu ve bu tür iş hep kuşkulu çıkacaktı.
- **Değişiklik:** `is_ac` `beklenti_degisikligi: true` alır (git ve doğrulama komutu ister, yoksa reddeder). Bu işte eski kodda koşu tersine
  okunur: geçerse kuşku yazılmaz, kalırsa "beklenti değişikliği bildirildi ama değişen testler eski kodda kalıyor" yazılır. "Var olan test
  dosyası değişti" notu kalır, başına "bildirilen beklenti değişikliği:" eklenir.
- **Karşı görüş (izlek'in önerisi notun da kalkmasıydı):** bayrağı ajan kendisi koyar; test gevşetmeyi bütünüyle sessizleştirmek, kaldığı
  için testi gevşeten ajana kaçış yolu olur. Not kaldığı için iş yine dikkat işaretiyle "geçti" kapanır; kabul pencereden (bekçi kararı
  değişmedi). Kabul testi bayrağın dalı devre dışıyken kırmızıya düştü, açıkken yeşil.
- **Olumsuz / sınır:** başka işin commit'lenmemiş kaynak değişikliği eski kodda koşuyu tetiklemeye sürüyor (iş başına fark ayrılamıyor);
  beklenti işinde bu zararsız, öteki işlerde kuşku nedeni yine ad eşleşmesine bağlı. Araç tanımı yeniden ölçüldü: 7225 karakter (önce 7017).
  İlk tam koşuda `test/gerileme.test.ts` "ölçüme dayalı öneri" bir kez kaldı (arka planda futbol ölçümü koşarken; zamana dayalı test),
  tek başına iki koşuda 8/8 geçti.
- `npm test` 439/439 (yeni: `test/defter.test.ts` +1). Sürüm 0.16.8. Paketler açılış denemesinden (`ac --sina`) geçti, indirme
  bağlantıları boyutla doğrulandı (45523357 ve 177334372 bayt), v0.16.7'nin zip'leri silindi, izlek'e kuruldu (doktor 0 sorun,
  `mihenk_surumu` 0.16.8).

## Aşama 107 sonucu: yeniden başlayan liste geçmiş işi baştan yaptırmaz (2026-12-21)

- **Bulgu (futbol ölçümü s0152):** bilgisayar yeniden başlayınca ölçüm 95. işte kesildi; yeniden başlatınca sürücü 10. işi "yarıda
  kesilmişti" diye baştan açtı. 10. iş 13:36'da geçmişti (defter iş 18). Ajan (Haiku) iş 18 sürerken aynı etiketle ikinci bir kayıt
  (iş 19) açıp açık bırakmıştı; `etiketleBul` en son kaydı döndürdüğü için sürücü açık iş 19'u gördü. Defterde ajanın açık bıraktığı
  70'ten fazla kayıt var; çoğunun etiketi liste kimliğiyle çakışmıyor.
- **Değişiklik:** etiketin geçmiş kaydı varsa o döner, yoksa eskisi gibi en son kayıt. Geri alma aynı etiketle kayıt açmaz, sürücü de
  geçmiş etikete kayıt açmaz; geçmiş kaydın ardından açık kayıt yalnız ajanın fazladan kaydı olabilir. Kabul testi eski sorguyla kırmızı.
- **Olumsuz / sınır:** ajanın fazladan açtığı kayıtlar defterde açık kalıyor (kapatılmıyor, yalnız işi yeniden açtırmıyor). Ölçüm dondurulmuş
  0.15.2 kopyasıyla koşuyor; sürdürmenin doğru olması için aynı tek satırlık düzeltme o kopyaya da uygulandı (ölçülen davranışa değil,
  yeniden başlamaya dokunuyor). Kesintiye kadar 94 iş bitmişti; yanlış sürdürmede iş 19 iki dakika içinde durduruldu, projeye bir dosya yazmadan (dosya saatleri kesintiden önce).
- `npm test` 440/440 (yeni: `test/defter.test.ts` +1). Sürüm 0.16.9. Paketler açılış denemesinden geçti, bağlantılar boyutla doğrulandı
  (45523413 ve 177334428 bayt), v0.16.8'in zip'leri silindi, izlek'e kuruldu (doktor 0 sorun, `mihenk_surumu` 0.16.9). Ölçüm
  düzeltilmiş kopyayla yeniden başladı: 10. iş "zaten kapalı" geçildi, hiç başlamamış 50. iş yeniden denendi.

- **Test kararsızlığı (0.16.9 yayın kaydından önce):** `test/gerileme.test.ts` "ölçüme dayalı öneri" futbol ölçümü arka planda koşarken
  üç tam koşudan ikisinde kaldı. Test bütün testlerin listenin en az %30'unu sürmesini bekler; sahte bütün testler 400 ms idi, yükte
  listenin geri kalanı uzayınca oran eşiğin altına düştü. Beklenti değişmedi; sahte koşu 1500 ms'ye uzatıldı (ayrı, yalnız test commit'i).
  Yükte dosya tek başına 3/3 geçti.

## Aşama 108 sonucu: onarım, planın önüne geçmez (2026-12-22)

- **Bulgu (futbol ölçümü s0152, mihenk'in zararı):** 22 Aralık 06:40'tan 20:16'ya kadar plandan tek iş yapılmadı; kalan plan işi hep 475'te
  durdu (530'un 55'i geride). Plan dışı 88 iş araya girmişti. Zincir: iş eski bir testin kaldığını görür → kusur işi açılır → düzelince
  "aynısı başka yerde" işi açılır → o kalınca 2-4 parçaya bölünür → parça yeni kusur görür. Zincir 10 kat indi. Her kattaki iş kendi
  üstünün hemen ardından yapıldığı için plan bekledi. `BOLME_DERINLIGI` yalnız tek işin bölünmesini sayıyordu, zinciri saymıyordu.
- **Ölçüm (defterden, kat = üstündeki onarım sayısı, kendisi dahil):** plandaki işin parçaları 16/19 geçti (ikinci bölmede 7/8). Onarımda ilk
  kat 10/12; bölünen onarımın parçaları 2. katta 7/8, 3. kat ve sonrasında 15/44.
- **Değişiklik:** onarımdan doğan onarım plandan sonraya kalır; kalan onarım bölünmez; ikinci kattaki onarım yeni iş doğurmaz, not düşer; yalnız
  test değiştiren işten "aynısı başka yerde" araması yapılmaz. Üç yeni testten zinciri sınayan ikisi, değişiklik kapatılınca kırmızı.
- **Karşı görüş / sınır:** 2. kattaki parçalar 7/8 geçiyordu; onarımı hiç bölmemek bu kazancı da bırakır. Parçaların geçmesi asıl kusurun
  giderildiğini göstermediği ve sonraki katları onlar doğurduğu için bırakıldı. Not edilip geçilen gerçek bir kusur programda kalabilir;
  son kabul (`KABUL_TURU`) planı baştan denerken görmesi beklenir, ölçülmedi.
- **Ölçümün geçerliliği:** s0152'nin `var` kolu 143. sıraya kadar 0.15.2 davranışıyla, sonrası bu düzeltmeyle koşar. Sonuç bu iki parça ayrı
  yazılarak okunur; 14 saatlik duraklama mihenk'in zarar hanesindedir.
- `npm test` 443/443 (yeni: `test/neden.test.ts` +3). Sürüm 0.16.10. Paketler açılış denemesinden geçti, bağlantılar boyutla doğrulandı
  (45533026 ve 176775471 bayt), v0.16.9'un zip'leri silindi, izlek'e kuruldu (doktor 0 sorun, `mihenk_surumu` 0.16.10).
- **Ölçüm sürüyor:** aynı düzeltme dondurulmuş 0.15.2 kopyasına taşındı; `test/neden.test.ts` o kopyada da 6/6. Yeniden başlayınca 86 kapalı
  iş geçildi, sıradaki iş plandan geldi ("Transfer, kadro ve taktik değişikliklerini yapılır yapılmaz kaydet"); bekleyen onarımlar sona kaldı.
- **Önceki tahmin yanlıştı:** kullanıcıya 9-12 gün denmişti; onarım işlerinin çoğalması hesaba katılmamıştı.

## Aşama 109 sonucu: birlikte kalan testler tek onarımdır (2026-12-25)

- **Bulgu (futbol ölçümü s0152, mihenk'in zararı):** 25 Aralık 02:45'te bir iş eski 10 testin kaldığını gördü; her biri için ayrı onarım açıldı
  ve plan 04:46-10:33 arasında bekledi. 10 onarımın 6'sı geçti, 2'si kaldı, 2'si belirsiz. O gün 18 saatte plandan 5 iş ilerledi
  (önceki iki gün 31 ve 22).
- **Kök neden:** testlerin çoğu tek bir bozulmadan kalıyordu. 22 Aralık 09:52'de 116. sıradaki onarım (is 244) kayıt ve sezon testlerini birlikte
  bozdu, üç denemede düzeltemedi, "belirsiz" kapandı ve değişikliği programda kaldı. Üç test (kayıt parçası, taban kaydı, sezon geçişi) programın
  22-24 Aralık arasındaki 8 eski halinde koşuldu: hepsinde kaldı, ikisi hep aynı "kayıt bulunamadı" hatasıyla. 10 testten yalnız biri
  (`hedef-ulke-takim-20-ulke-kabul`) ayrı görünüyor: eski hallerin birinde geçti, ikisinde kaldı.
- **Neden üç gün sonra çıktı:** yarım kalan işten sonra kalan testler izlemeden düşer. Bilgisayar yeniden başlayınca, yarıda kesilmiş iş varsa,
  geçmiş bütün testler yeniden izlemeye girer (Aşama 97); 10'u birden o zaman göründü.
- **Değişiklik:** birlikte kalan testler tek işte toplanır (`node --test a b c`), iş metni ortak nedeni önce aramayı ister, doğrulama süresi 600 sn.
  İş geçince testler yine tek tek izlenir. Yeni uçtan uca test, toplama kapatılınca kırmızı.
- **Karşı görüş / sınır:** ortak nedeni olmayan testler de aynı işe girer; biri düzelmezse iş geçmez ve hepsi "yalnız not edildi" durumunda
  kalabilir. Tek işin küçük modele fazla büyük gelip gelmediği ölçülmedi.
- **Bu aşamada düzeltilmeyen iki kusur (bulundu, açık):** (1) kalan ya da belirsiz işin değişikliği programda duruyor; 116. sıradaki iş geri
  alınsaydı bu testler onun yüzünden kalmazdı. (2) İş başlarken zaten değişik olan dosya commit'e alınmıyor; bir iş geride değişiklik bırakınca dosya
  bir daha hiç kaydedilmiyor. Futbolun `index.html` dosyası 20 Aralık 15:11'den beri commit'e girmedi, satırda "yerelde saklandı" yazdığı halde.
- **Ölçümün geçerliliği:** s0152'nin `var` kolu üç parça okunur: 143. sıraya kadar 0.15.2, sonra 108, bu düzeltmenin takıldığı sıradan sonra 109.
- `npm test` 445/445 (yeni: `test/neden.test.ts` +2). Sürüm 0.16.11. Paketler açılış denemesinden geçti, bağlantılar boyutla doğrulandı
  (45534126 ve 176776571 bayt), v0.16.10'un zip'leri silindi, izlek'e kuruldu (doktor 0 sorun, `mihenk_surumu` 0.16.11). Düzeltme dondurulmuş
  ölçüm kopyasına da taşındı; `test/neden.test.ts` orada 8/8.

## Aşama 110 sonucu: bozan iş geri alınır, commit dosya atlamaz (2026-12-25)

- **Bulgu:** Aşama 109'da görülen iki kusur. (1) 116. sıradaki iş kayıt bölümünü bozup "belirsiz" kapandı, değişikliği oyunda kaldı.
  (2) `index.html` 20 Aralık 15:11'den beri commit'e girmedi: iş başlarken zaten değişik olan dosya kullanıcının sayılıyordu; bir iş geride
  değişiklik bırakınca dosya bir daha hiç girmedi, satır yine "yerelde saklandı" dedi.
- **Değişiklik 1:** fikirden çıkan listede kalan ya da belirsiz iş, işten önce geçen bir testi bozuk bırakıyorsa değişiklikleri geri alınır
  (`geriAl`, Aşama 13). İşten sonra başka el değmiş dosya varsa hiçbir şey geri alınmaz. Hiçbir testi bozmayan yarım iş durur.
- **Değişiklik 2:** `.mihenk/saklama.json` mihenk işlerinin bıraktığı dosyaların özetini tutar. Dosya o zamandan beri değişmediyse mihenk'indir ve
  sonraki geçen işle commit'e girer; değiştiyse kullanıcınındır. Kayıt yokken (eski liste) sahibi iş fotoğraflarından bulunur; yalnız fikirden
  çıkan listede ve "yerel" kipte, gönderim olan kipte değil. Commit'e giremeyen dosyanın adı satıra yazılır.
- **Denetim:** üç yeni test; her düzeltme kapatılınca kendi testi kırmızı. Yan bulgu: Aşama 108'in "kalan onarım bölünmez" denetimi hiçbir
  zaman kırmızı olamazdı (sahte ajan planlama klasöründe çöküyordu); düzeltildi, bölme açılınca kırmızı.
- **Karşı görüş / sınır:** geri alma, işin işe yarayan kısmını da götürür; parçalar baştan yapar. Bozulma yalnız koşulan testlerden görülür:
  aralıklı koşuda (Aşama 94) kaçan bozulma geri alınmaz. Elle yazılmış listelerde (fikirsiz) geri alma eskisi gibi kullanıcıya kalır. Eski
  listede kullanıcının ve mihenk'in aynı dosyadaki değişiklikleri ayrılamaz, ikisi birlikte yerel commit'e girer. Sürücünün iki iş arasında
  yazdığı testler (son kabul) commit'e girmeyebilir.
- `npm test` 448/448 (yeni: `test/neden.test.ts` +1, `test/surucu.test.ts` +2). Sürüm 0.16.12. Paketler açılış denemesinden geçti, bağlantılar boyutla
  doğrulandı (45537759 ve 176780204 bayt), v0.16.11'in zip'leri silindi, izlek'e kuruldu (doktor 0 sorun, `mihenk_surumu` 0.16.12).
- **Ölçüme takıldı (25 Aralık 20:40):** 109 ve 110 birlikte dondurulmuş kopyaya taşındı (`surucu` 22/22, `neden`'in yeni testleri 3/3). s0152 198. sırada,
  iş 514'ün son denemesi yarıdayken durdurulup aynı işten sürdürüldü; o iş yeni deneme hakkı aldı. Projede kullanıcı değişikliği olmadığı için
  `index.html` ve testlerin (46 dosya) sahibi elle mihenk yazıldı: yarıda kesilen işte dosyanın hali fotoğrafla tutmaz, eski listeyi tanıma
  bu durumda çalışmaz (sınır). `var` kolunun üçüncü parçası buradan başlar; 109 ile 110'un etkisi ayrı okunamaz.

## Aşama 111 sonucu: büyük toplu onarım kayıt sınırına sığar (2026-12-26)

- **Bulgu (Aşama 109'un hatası):** s0152'de 25 Aralık 21:06'da 31 eski test için tek onarım işi açıldı; komutu 1367 karakter oldu, kaydın sınırı
  500. İş "KAYIT ACILAMADI" deyip hiç başlamadı, testler de "onarımı açılmış" sayıldığı için liste boyunca bir daha ele alınmadı. 109'un testi
  yalnız 2 testlik grubu deniyordu. 0.16.11 ve 0.16.12'de var.
- **Değişiklik:** `testleriTopla` komutları sınıra (`SINIRLAR.komut`) sığan en az sayıda parçaya toplar. Sırası gelen onarımın testleri önceki
  onarımla düzelmişse iş başlatılmaz, satıra not düşer.
- **Karşı görüş / sınır:** aynı neden ilk onarımda giderilmezse sonraki parçalar onu yeniden arar. Sınırı büyütmek de olurdu; o sınır bütün
  işleri bağladığı için dokunulmadı. Eski sürümün açtığı sığmayan iş kendiliğinden bölünmez (ölçümde elle bölünecek).
- **Denetim:** `test/neden.test.ts` +1 (31 test sınıra sığar; ortak neden giderilince ikinci onarım başlatılmaz); iki yarı ayrı ayrı kapatılınca
  kırmızı. `npm test` 449/449. Sürüm 0.16.13.
- **Test kusuru:** `test/devam.test.ts` takım başlarken 30 sn beklemeyi aşıp kalıyor, arkada kalan sahte ajan koşuyu bitirtmiyordu (25 ve
  26 Aralık). Bekleme 90 sn oldu, süreçler kapatılıyor; beklenti aynı.
- **Yayın:** paketler açılış denemesinden geçti (45538334 ve 176780779 bayt), v0.16.12'nin zip'leri silindi, izlek'e kuruldu (doktor 0 sorun).
- **Ölçüme takıldı (26 Aralık 13:06):** s0152 231. sırada, iş 581 yarıdayken durduruldu; iş aynı yerden sürecek. Sığmayan onarım elle üçe
  bölündü (12, 10 ve 9 test) ve planın önünde başladı. 109'un ölçümdeki etkisi buradan sayılır: önceki 16 saatte büyük grup çalışmadı.

## Aşama 112 sonucu: eski testlerden yalnız değişen koda uğrayanlar koşar (2026-12-26)

- **Neden:** s0152'de bir onarım işi 95-110 dakika sürdü; yapay zekâ bunun 33-55 dakikasıydı, kalanın çoğu eski testlerin yinelenmesi. Tam koşu
  (275 test dosyası) yaklaşık 13 dakika. Oyun tek dosya olduğu için dosyaya göre seçim işe yaramaz.
- **Değişiklik:** tarayıcı köprüsü test geçerken V8'in çalıştığını söylediği işlevleri kaydeder (`.mihenk/iz/`); `src/parca.ts` kaynağı acorn ile adlı
  parçalara böler, `src/secim.ts` izindeki parça değişmeyen testi atlar. Yorum ve girinti sayılmaz. Yalnız ad ve işlev taşıyan tablo satır satır
  izlenir. İzi olmayan test (dosya okuyan, süreç açan) program değişince koşar. Aralıklı koşu kuralı (94) kalan testler çoksa sürer.
- **Ölçü (s0152, fotoğrafı duran 234 iş, 117 testin izi):** 55 iş programa hiç dokunmamış (0 test); 30 iş ortak kısmı değiştirmiş (hepsi); 145 iş
  ortanca 3 işlev değiştirmiş. Her işten sonra hepsini koşmaya kıyasla koşumların %53'ü kalıyor. Süre kazancı ölçülmedi, sayı test adedidir.
  Kayıt yazma ve yeni oyun başlatma her testin geçtiği işlevler; onlara dokunan iş testlerin çoğunu yine koşturur.
- **Karşı görüş / sınır:** rastgele davranan programda o koşuda uğranmayan işlev, yalnız eklenen biçim satırının ya da dinleyicinin eskiyi bozması
  kaçabilir. Son kabul bütün testleri koşar; ekran gezintisi her işten sonra sürer. Tarayıcı dışındaki programda seçim yalnız "program değişti mi"dir.
- **Bağımlılık:** acorn 8.19.2 (MIT, bağımlılığı yok).
- **Denetim:** `test/secim.test.ts` 3 test; seçim kapatılınca ve her şeyi atlayınca sürücü testi kırmızı. `npm test` 452/452. Sürüm 0.16.14.
- **Yayın:** paketler açılış denemesinden geçti (45697671 ve 176940422 bayt), v0.16.13'ün zip'leri silindi, izlek'e kuruldu (doktor 0 sorun).
- **Ölçüme takıldı (26 Aralık, liste dururken):** s0152 203. sırada durdurulmuştu (16:35); devam edince 112 ile sürer. İlk tam koşuda izler yazılır,
  kazanç ondan sonra başlar. `surucu.jsonl` `test_secimi` olayları (hepsi, ilgili, koşulan) süre kazancını ölçmek içindir.

## Aşama 113 sonucu: yarıda kesilen işin dosyası sahipsiz kalmaz (2026-12-27)

- **Neden:** 110'un düzeltmesi 26 Aralık 11:53'e kadar çalıştı, sonra oyunun ana dosyası yine commit'e girmedi. Liste iş 581'in ortasında
  durduruldu; açılışta önce iş 583 çalıştı. Kayıt yalnız son süren işi tuttuğu için 581'in değişikliği kullanıcının sanıldı ve öyle kaldı.
- **Değişiklik:** `saklamaBasi`, kapanmamış başka bir iş bulursa onun değiştirdiklerini önce mihenk'in dosyaları arasına yazar.
- **Karşı görüş / sınır:** liste dururken kullanıcının değiştirdiği dosya da kesilen işin sayılır; aynı işin sürmesinde bu zaten böyleydi.
  Arada kullanıcı commit atarsa (HEAD değişirse) eski davranış kalır. Önceden sahipsiz kalmış dosya kendiliğinden düzelmez.
- **Ölçüme takıldı (27 Aralık 01:00, liste durdurulmadan):** kopyadaki dosya değiştirildi, bir sonraki başlatmada geçerli olur. s0152'nin saklama
  kaydına ana dosya ve `ortak-parca.json` elle yazıldı; ikisinin iş başındaki hali son kapanan işin fotoğrafıyla aynıydı. Oyuna dokunulmadı.
- **Denetim:** `test/surucu.test.ts` yeni kabul testi düzeltmeden önce kırmızı, sonra yeşil. `npm test` 453/453. Sürüm 0.16.15.
- **Yayın:** paketler açılış denemesinden geçti (45697890 ve 176940641 bayt), v0.16.14'ün zip'leri silindi, izlek'e kuruldu (doktor 0 sorun). İlk tam
  koşuda `kesif.test.ts`'in bir testi ölçüm yükü altında 180 sn sınırını aştı; tek başına 37 sn, ikinci tam koşu 453/453.
- **s0152'de görüldü (01:25):** sıradaki geçen iş (616) `index.html`'i 13,5 saat sonra yeniden commit'e aldı; dışarıda kalan oyun dosyası yok. Bu, elle onarılan
  kaydın sonucu; kesinti ardından başka iş çalışması ölçümde henüz yinelenmedi, onu kabul testi gösteriyor.

## Aşama 114 sonucu: uzun plan aynı programı yeniden istemez (2026-12-27)

- **Bulgu (olumsuz, s0152):** 530 işlik futbol planı aynı oyunu dört kez baştan istiyordu; açılış ekranı 1, 131, 247 ve 420. işlerde yeniden
  kuruluyordu. Sayılar çelişiyordu: 1.200 kulüp ve 30.000 oyuncu, sonra 368 takım ve 9.200 oyuncu. 27 Aralık gecesi 135-138. işler oyuna ikinci bir
  dünya ekledi. "530 işin şu kadarı" diye verilen ilerleme ve bitiş tahminleri bu yüzden yanıltıcıydı.
- **Kök neden:** kapsam bölüm bölüm işlere ayrılırken istem listenin yalnız son 8.000 karakterini (yaklaşık 50 iş) gösteriyor, her bölüme de "ilk iş
  iskeleti kurar" diyordu. Aşama 93'te yalnız birebir yinelenen işler atılmıştı; yakın anlamlı olanın kaldığı yazılmıştı.
- **Değişiklik:** istem bütün işleri gösterir, uzun listede iş düşmez, özeti kısalır; ikinci bölümden sonra iskelet yeniden kurdurulmaz. Liste çıkınca
  `src/tekrar.ts` 40'ar işlik parçalarla tekrarı arar: aynısını isteyen iş atılır, yeni yanı olanın yalnız o yanı kalır.
- **Gerçek veride deneme (Haiku 5.5, planı çıkaran model):** 135-530 arası 396 işin 208'i atıldı, 71'i daraldı, 117'si olduğu gibi kaldı; 10 oturum,
  13 dakika. Atılanların hepsine elle bakıldı: 352, 417 ve 515 tartışmalı, kalanı gerçekten tekrar. İlk denemede daralan işler soru biçiminde yazıldı
  ("…var mı?"), istem düzeltildi.
- **Karşı görüş / sınır:** yapay zekâ gerekli bir işi de atabilir; son kabul kapsamın bütün başlıklarını yine dener. Var olan listeler kendiliğinden
  ayıklanmaz. Yirmi işten kısa ya da tek oturumda çıkan listede denetim yapılmaz.
- **Denetim:** `test/tekrar.test.ts` 4 test; eski kırpma geri konunca birincisi, ayıklama kapatılınca dördüncüsü kırmızı. `npm test` 457/457. Sürüm 0.16.16.
- **Yayın:** paketler açılış denemesinden geçti (45702427 ve 176945217 bayt), v0.16.15'in zip'leri silindi, izlek'e kuruldu (doktor 0 sorun).
- **Ölçüme takıldı (27 Aralık 11:07):** düzeltilmiş istemle ikinci ayıklama 396 işin 191'ini attı, 93'ünü daralttı, 112'sini bıraktı; soru biçiminde
  yazılan kalmadı. İlk denemede olduğu gibi kalan hiçbir iş atılmadı, ama iki koşunun kararları birebir aynı değil. s0152 planı 530'dan 339 işe indi;
  ilk 134 iş aynı.
- **s0152 geri alındı:** oyun iş 616'dan sonraki haline (01:25) döndü; 135-138. işlerden doğan 16 ek iş listeden çıktı. Gece ile sabahın yaklaşık 9
  saatlik işi mihenk'in zararı sayılır; o hal oyunun deposunda `gece-27-aralik-ikinci-dunya` dalında duruyor. Kısıt: ön kayıtlı plan yolda değişti.
  `bol` kolu 530 işlik ilk planla koşarsa aynı tekrarları yaşar; hangi planla koşacağı ölçüm bitince yazılır.

### Aşama 115 ön sayımı (2026-12-27; s0152 sürerken, betimsel)

- **Yöntem:** `surucu.jsonl`'de art arda iki olayın arası sonraki olaya yazıldı; liste başlangıçlarındaki boşluklar (11,4 saat) dışarıda. 158,8 saat.
- **Saat:** ajan oturumu 51,3; denetçi ve eski testler 46,0 (kayıtta ayrılmıyor); neden arama 24,4; kabul testi hazırlığı 19,4; test uyarlama 6,2.
- **Karşılığı:** 291 denetimin 84'ünde kusur; 267 hazırlığın 19'u olmadı; bozulan test sınıfları yeni 548, ölçü 373, önceden 181; 548 testin 34'ü uyarlandı.
- **Deneme sayısı:** birincide 170, ikincide 74, üçüncüde 14 iş geçti; üçüncüye giren 32 iş geçmedi. İlk iki denemede aynı testleri (bütünüyle ya da kısmen)
  bozan 19 işin 2'si üçüncüde geçti, bu denemeler 5,9 saat aldı.
- **Değişiklik kaydedilmeden geçen:** 21 iş, 9,5 saat (üst sınır: bir kısmı 110 ve 113'te düzelen sahiplik hatasından olabilir).
- **Kısıt:** ölçüm sürüyor; sürüm yolda birkaç kez değişti; yakalanan kusurların gerçek olup olmadığına elle bakılmadı.

### Kullanıcının ilk oynama geri bildirimi (2026-12-27; s0152 sürerken, oyunun `7df7214` hali)

- **Genel:** "genel mantık ve kurgu çok daha iyi ilk versiyonlara göre. şu an bile 6 puanın üstünde" (önceki turda A oyununa 4,5 vermişti).
  Kısıt: kullanıcı oyunun mihenk'le yapıldığını biliyordu ve sürüm ara haldir; puan kör değildir, ölçümün sonucu sayılmaz.
- **Geri düğmesi en altta:** 1366x768'de bakılan 7 ekranın 5'inde ilk görünümde değil; kadro ekranı 6, transfer 3 ekran boyu. Planda gezinme işi yok.
- **Top dışarı çıkınca oyun sürüyor:** şut auta gidince top doğrudan kaleciye geçiyor; taç, aut ve korner canlandırılmıyor. Planda da istenmemiş.
- **Farkında olmadan yapılan değişiklik:** maç içinde yedeğe basınca onay ve geri alma olmadan değişiklik oluyor; dizilişi değiştirmek de aynı 5 haktan
  düşüyor. Kullanıcının gördüğü "2 değişiklik" bu ikisinden biri olabilir; hangisi olduğu bilinmiyor.
- **Karar anında bilgi yok:** yedek listesinde yalnız numara, ad ve mevki var; güç ve form yok.
- **Sezon düğmeye basarak geçiyor (aynı akşam eklendi):** kullanıcı transfer dönemini maçsız 4 hafta sandı; oyunda 1-4. haftalar hem transfer dönemi hem lig
  haftası, bu ekranda söylenmiyor. Denendi: "Sonraki hafta" ve "Hızlı sonuç" dışında hiçbir şey yapmadan 38 hafta 76 tıklamayla bitti, oyun bir kez bile
  durmadı. Sonucu var: "kolay" takım 14. oldu, hedef tutmadı, yönetim güveni 10 düştü. Plan da böyle istiyordu (iş 25: 'Sonraki hafta' ile maç oynanır);
  hazırlık maçları planda 249. sırada, henüz yapılmadı.
- **mihenk neden kaçırdı:** (1) 88 başlıklık kapsamda ekranlar arası gezinmeye ayrılmış başlık yok; istem alanın uzmanını soruyor, programı kullananı sormuyor.
  Araştırmada bulduğu kaynaklardan biri benzer oyunun menülerini "tangled mess" diye eleştiriyordu, kapsama geçmedi. (2) Denetçi ve ekran denetimi istenenin
  çalışıp çalışmadığına bakıyor; düğme en altta da olsa çalıştığı için geçiyor. Öneri: Aşama 120.
