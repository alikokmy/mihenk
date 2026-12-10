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
