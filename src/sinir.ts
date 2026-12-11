// Sinirli cikti (Ilke 2): tek bir arac donusu ajanin baglamini tasiramaz.
// Uzun metnin basi ve sonu korunur; fazlasi cagiran tarafindan dosyaya yazilir.

export interface Kisaltma {
  metin: string;
  kesildi: boolean;
  tam_uzunluk: number;
}

export function kisalt(metin: string, sinir: number): Kisaltma {
  if (metin.length <= sinir) return { metin, kesildi: false, tam_uzunluk: metin.length };
  const ara = `\n... [kesildi: tam uzunluk ${metin.length} karakter] ...\n`;
  const kalan = Math.max(0, sinir - ara.length);
  // Test ciktisinda asil bilgi cogunlukla sondadir: dortte biri bas, kalani son.
  const bas = Math.floor(kalan / 4);
  const son = kalan - bas;
  const kisa = metin.slice(0, bas) + ara + (son > 0 ? metin.slice(metin.length - son) : '');
  return { metin: kisa.slice(0, Math.max(sinir, 0)), kesildi: true, tam_uzunluk: metin.length };
}

/**
 * JSON donusu kisaltma (Asama 80; izlek): ham metni ortadan kesmek JSON okuyan istemciyi bozar. Uzun yazilar ve diziler kademe kademe
 * kisaltilir, yapi ve alan turleri korunur; donusun basina `mihenk_kisaltma` alani eklenir. Her kademe: [yazi siniri, dizi siniri].
 * Dizilerde son ogeler kalir (en yeni kayit ve ciktinin sonu cogunlukla asil bilgidir).
 */
const JSON_KISALTMA_KADEMELERI: readonly (readonly [number, number])[] = [[2000, 100], [800, 40], [300, 15], [120, 5], [40, 2], [0, 0]];

function buda(v: unknown, yazi: number, dizi: number): unknown {
  if (typeof v === 'string') return v.length <= yazi ? v : yazi === 0 ? '' : kisalt(v, yazi).metin;
  if (Array.isArray(v)) return v.slice(Math.max(0, v.length - dizi)).map((o) => buda(o, yazi, dizi));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, o]) => [k, buda(o, yazi, dizi)]));
  return v;
}

/** Nesneyi sinira sigan gecerli JSON metnine cevirir; `ek` (kisaltma bilgisi) `mihenk_kisaltma` alaninda en basta durur. */
export function jsonKisalt(veri: Record<string, unknown>, sinir: number, ek: Record<string, unknown>): string {
  for (const [yazi, dizi] of JSON_KISALTMA_KADEMELERI) {
    const metin = JSON.stringify({ mihenk_kisaltma: ek, ...(buda(veri, yazi, dizi) as Record<string, unknown>) }, null, 1);
    if (metin.length <= sinir) return metin;
  }
  return JSON.stringify({ mihenk_kisaltma: ek });
}
