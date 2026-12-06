# Katkı

mihenk, kodlama bilmeyen bir kullanıcının fikrini yapay zekâyla yazılıma çevirdiği bir penceredir. Katkılar bu amaca göre değerlendirilir.

## Yapay zekâ aracıyla çalışıyorsanız

Claude Code, Codex / ChatGPT, Antigravity, OpenCode, Kilo ya da Gemini: hepsi depodaki [AGENTS.md](AGENTS.md) dosyasını okur
(Claude `CLAUDE.md`, Gemini `GEMINI.md` üzerinden). Aracınıza işe başlamadan şunu söyleyin: "AGENTS.md'yi oku ve uygula."

## Değişiklik nasıl gelir

1. `main`'den bir dal açın. `main`'e doğrudan yazmayın.
2. İşi [docs/IS_PLANI.md](docs/IS_PLANI.md) içinde bir kabul ölçütüyle tanımlayın (yoksa ekleyin).
3. Her iş ailesi ayrı commit olsun; testin beklentisini değiştiren commit, davranışı değiştirenden ayrı olsun.
4. `npm install`, ardından `npm test`. Hepsi geçmeli. Sonucu ve sayıyı [docs/SONUCLAR.md](docs/SONUCLAR.md)'ye yazın; olumsuz sonucu da.
5. Çekme isteği (PR) açın. Şablondaki kutuları doldurun.

## Vizyona uymayan değişiklikler

Şunlar geri çevrilir ya da değiştirilir:

- Son kullanıcıya yeni onay, soru ya da bekleme adımı eklemek (liste çalıştırma, push, şüpheli iş). Otomatik iş sürer; karar not düşer,
  kullanıcı isterse pencereden kabul eder ya da geri alır. Denetimi: `test/dongu.test.ts`.
- Amaçlanmayan yerde gizlilik ya da güvenlik önlemi (ortam süzmek, hata raporunu boşaltmak). Kullanıcı kendi programını kendisi için yazıyor.
- Pencerede teknik dil (commit, dal, uzak depo, komut). Pencere metinleri düz Türkçe ve düz İngilizcedir (`src/dil.ts`).
- Kodlama bilmeyen kullanıcıyı komut satırına, dosya düzenlemeye ya da yönetici iznine götüren adım.

Güvenlik bulguları: [SECURITY.md](SECURITY.md).
