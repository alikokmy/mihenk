// Is listesindeki bir isin kalici kimligi (surucu, pencere ve kapinin kuyruk kurali ayni kimligi kullanir).
import { createHash } from 'node:crypto';

export interface KimlikliIs {
  kimlik?: string;
  soru: string;
  dogrulama_komutu?: string;
}

export function isKimligi(is: KimlikliIs): string {
  if (is.kimlik !== undefined && String(is.kimlik).trim() !== '') return String(is.kimlik).trim();
  return createHash('sha1').update(`${is.soru}\n${is.dogrulama_komutu}`).digest('hex').slice(0, 12);
}

/**
 * Bagimlilik (Asama 77; izlek): "bekler": "<kimlik>" alani olan is, beklenen is bitmeden sirada degildir; kuyruk kurali onu beklemez,
 * surucu onu atlar. Beklenen is listede yoksa (insan isi bitip listeden cikarildi) bekleme biter. Donus: beklenen acik isin kimligi.
 */
export function beklenenAcik(bekler: unknown, listede: Set<string>, bitti: (kimlik: string) => boolean): string | null {
  if (typeof bekler !== 'string' || bekler.trim() === '') return null;
  const k = bekler.trim();
  return listede.has(k) && !bitti(k) ? k : null;
}
