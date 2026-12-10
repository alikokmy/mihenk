// Asama 55 kabul olcutu (metamorfik YD-75 / YD-76; kullanici onayi 2026-12-10): sabit ya da arac siniri da kuraldir. Koddaki her
// sayisal ust duzey sabit src/sabitler.ts kaydinda turu, sebebi, varsaydigi baglam ve yeniden sinama tetigiyle durur; degeri kayittakiyle
// ayni olmali (degeri degistiren, gerekcesine de bakmak zorunda kalir). Guvenlik tavani yeniden sinamayla gevsetilmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KAYNAK = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src');

interface Sabit { ad: string; dosya: string; deger: string; tur: string; sebep: string; baglam: string; tetik: string }

/** Kaynaktaki sayisal ust duzey sabitler: ad -> { dosya, deger (kaynaktaki yazilis) }. */
function koddakiSabitler(): Map<string, { dosya: string; deger: string }> {
  const m = new Map<string, { dosya: string; deger: string }>();
  for (const dosya of readdirSync(KAYNAK).filter((d) => d.endsWith('.ts') && d !== 'sabitler.ts')) {
    for (const satir of readFileSync(join(KAYNAK, dosya), 'utf8').split('\n')) {
      const e = /^(?:export )?const ([A-Z][A-Z0-9_]+)(?::[^=]+)? = (.+?);?\s*(?:\/\/.*)?$/.exec(satir.trimEnd());
      if (!e) continue;
      const deger = e[2]!.trim();
      const sayisal = /^\d/.test(deger) || (/^\{.*\}$/.test(deger) && /:\s*\d/.test(deger) && !deger.includes('=>'));
      if (sayisal) m.set(e[1]!, { dosya, deger });
    }
  }
  return m;
}

async function kayit(): Promise<{ SABITLER: Sabit[]; SABIT_TURLERI: readonly string[] }> {
  const yol = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'sabitler.js')).href;
  return (await import(yol)) as { SABITLER: Sabit[]; SABIT_TURLERI: readonly string[] };
}

test('KABUL koddaki her sayisal sabit kayitta, ayni dosyada ve ayni degerle; kayitta kodda olmayan sabit yok', async () => {
  const { SABITLER } = await kayit();
  const kod = koddakiSabitler();
  assert.ok(kod.size >= 20, `tarama calisiyor (${kod.size})`);
  const kayitli = new Map(SABITLER.map((s) => [s.ad, s]));
  const eksik = [...kod.keys()].filter((ad) => !kayitli.has(ad));
  assert.deepEqual(eksik, [], 'kayda girmemis sabit: src/sabitler.ts icine sebebi, baglami ve tetigiyle yazin');
  const fazla = SABITLER.filter((s) => !kod.has(s.ad)).map((s) => s.ad);
  assert.deepEqual(fazla, [], 'kodda karsiligi kalmamis kayit');
  for (const [ad, k] of kod) {
    const s = kayitli.get(ad)!;
    assert.equal(s.dosya, k.dosya, `${ad}: dosya`);
    assert.equal(s.deger, k.deger, `${ad}: deger degisti; kayittaki sebep ve baglam hala gecerli mi? Kaydi da guncelleyin`);
  }
});

test('KABUL her kaydin turu, sebebi, baglami ve yeniden sinama tetigi var; olculmemis varsayim olcumle sinanir', async () => {
  const { SABITLER, SABIT_TURLERI } = await kayit();
  for (const s of SABITLER) {
    assert.ok(SABIT_TURLERI.includes(s.tur), `${s.ad}: tur ${s.tur}`);
    for (const alan of ['sebep', 'baglam', 'tetik'] as const) assert.ok(s[alan].trim().length >= 10, `${s.ad}: ${alan} bos ya da cok kisa`);
    if (s.tur === 'varsayim') assert.match(s.tetik, /olc/i, `${s.ad}: varsayimin tetigi bir olcum olmali`);
    if (s.tur === 'guvenlik') assert.match(s.tetik, /gevsetilmez/, `${s.ad}: guvenlik tavani yeniden sinamayla gevsetilmez`);
  }
});
