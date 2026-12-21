# mihenk: bu depoda çalışan ajanlar için

Bu dosya Claude Code (`CLAUDE.md` üzerinden), Codex / ChatGPT, Antigravity, OpenCode, Kilo ve Gemini (`GEMINI.md` üzerinden) için
ortaktır. Hangi araçla gelirseniz gelin, işe başlamadan bunu okuyun. İnsan katkıcılar için: [CONTRIBUTING.md](CONTRIBUTING.md).

- **Plan tek kaynaktır:** [docs/IS_PLANI.md](docs/IS_PLANI.md). Aşama sırası ve kabul ölçütleri oradadır; iş, sıradaki açık aşamadan sürer. Aşama sonuçları (kanıt, olumsuz notlar) [docs/SONUCLAR.md](docs/SONUCLAR.md) dosyasına yazılır.
- **Dayanak:** [docs/ARASTIRMA.md](docs/ARASTIRMA.md). Hazır bir depo işi görüyorsa yeniden yazılmaz, bağımlılık olarak kullanılır.
- **Dil:** belgeler, commit mesajları ve kullanıcıyla konuşma Türkçe. Kod tanımlayıcıları ASCII.
- **Üç ilke bağlayıcıdır** (IS_PLANI "İlke 1", "İlke 2", "İlke 3"): her kuralın bir denetimi olur; işin sürekliliğini ajan değil sürücü
  sağlar; program kodlama bilmeyen kullanıcı için kolaydır ve yönetici izni istemez.
- **Kullanıcı döngüde en az** (kullanıcı kararı 2026-12-06): son kullanıcı yalnız geri alınamaz adımda (kaldırma, geri alma) ve kurulumda
  bir kez onay verir; fikir işlere bölünürken çıkarılan kapsamı da onaylar (kullanıcı kararı 2026-12-19). Liste çalıştırma, gönderim (push), şüpheli iş gibi otomatik adımlara onay, soru ya da durma eklenmez; otomatik
  karar not düşer, kullanıcı isterse pencereden kabul eder ya da geri alır. Amaçlanmayan yerde gizlilik ya da güvenlik önlemi
  eklenmez: kullanıcı kendi programını kendisi için yazıyor. Ajan bilgisayara program kurmaz; gerekiyorsa izin ister, kullanıcı pencereden izin verir (kullanıcı kararı 2026-12-21; denetimi `test/kurulum.test.ts`). Denetimi `test/dongu.test.ts`; yeni onay adımı kullanıcı onayı ister.
- **Yöntem:** işten önce kabul ölçütü yazılır; önce ucuz denetim (duman); birbirine bağlı değişiklikler tek iş ailesi olarak birlikte yapılır ve sonuç kötü çıkarsa nasıl ikiye bölüneceği yazılır, doğrulamayı değiştiren iş ayrı iştir (kullanıcı onayı 2026-11-21, "tek seferde tek değişiklik"in yerine); kanıt bir komutun çıktısıdır;
  olumsuz sonuç da yazılır. Belge kısa tutulur: yeni belge açmadan önce var olan güncellenir.
- **Commit ve dal:** bir iş ailesi bir commit'tir; birbirinden bağımsız aileler ayrı commit'lere gider. Bir testin beklentisini değiştiren
  commit, davranışı değiştiren commit'ten ayrıdır. Dış katkı bir dalda gelir ve `main`'e çekme isteğiyle (PR) girer; `main`'e doğrudan
  yazılmaz. Her commit'ten önce `npm test` geçer; sonuç ve sayı `docs/SONUCLAR.md`'ye yazılır. Yayımlanmış bir sürüm adı
  (`git tag`) yeniden kullanılmaz. GitHub'da yalnız son sürümün zip'leri indirilebilir durur (kullanıcı kararı 2026-12-10): yeni
  sürüm yayımlanıp README bağlantıları doğrulanınca önceki sürümün zip'leri silinir; sürüm sayfası, notu ve etiketi kalır.
  Notun başına "Bu sürümün indirme dosyaları kaldırıldı" satırı ve son sürümün bağlantıları eklenir.
- **Tasarımdan sapma görünür** (metamorfik YD-65 / YD-69, Aşama 46): onaylı bir kullanıcı kararından ya da aşağıdaki denetimli
  kararlardan ayrılan değişiklik commit mesajına ve PR'a ayrı bir satırla yazılır: `TASARIMDAN SAPMA: <karar> — <ne yapılıyor> — <neden>`.
  Bir kural gerçek veriyle çelişirse (ölçüm, kod ya da kayıt kuralın varsaydığından farklı çıkarsa) önce kuralın amacı sorulur,
  sonra çelişkinin kök nedeni; kullanıcıya iki kural arasında seçim sorulmaz.
  Mekanik denetimi olan kullanıcı kararları (testi kırmızıya düşürmek sapmadır):
  - kullanıcı döngüde en az: `test/dongu.test.ts`;
  - şüpheli iş "geçti" + not, kabul pencereden: `test/bekci.test.ts`;
  - geçici dosyalar `.gecici/` altında, test artığı yok: `test/takim.test.ts`;
  - kalıcı kısıt kalkma koşulu ister: `test/kisit.test.ts`;
  - eski yapıdan kayıt öneriye girmez: `test/yapi.test.ts`;
  - sabitler de kuraldır (sayısal sabit `src/sabitler.ts`'te sebebi, bağlamı ve yeniden sınama tetiğiyle; güvenlik tavanı
    yeniden sınamayla gevşetilmez): `test/sabit.test.ts`.
- **Durma:** iş listesinde iş varken durulmaz. Karar gereken yerde önerilen seçenek uygulanır ve karşı görüşüyle birlikte not edilir.
  Durulacak yerler: geri alınamaz ya da dışa dönük işlem, güvenlik, kullanıcının varlığını isteyen adım.
- **Geçici dosyalar** (betik, çıktı, test klasörü) sistemin ya da aracın geçici klasörüne değil, depodaki git-dışı `.gecici/` altına yazılır
  ve iş bitince silinir (kullanıcı kararı 2026-11-22: geçici klasör şişince bilgisayar açılmıyor). Testler `npm test` ya da
  `npm run test:dosya -- <ad>` ile koşulur; doğrudan `node --test` sistemin geçici klasörüne yazar.
- **Depo açıktır (public);** görünürlüğü yalnız kullanıcı değiştirir.
