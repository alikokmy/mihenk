// Sinirsiz buyume yok (Asama 45; metamorfik D21 "unut halkasi"): .mihenk gunlukleri (log.jsonl, surucu.jsonl, kapi.jsonl) bir ust sinira
// ulasinca ".1" adiyla bir kez doner; eski ".1" silinir. Bir gunluk diskte en cok iki sinir kadar yer tutar. Son kayitlar hep yeni dosyadadir.
import { appendFileSync, existsSync, renameSync, statSync } from 'node:fs';

/** Gunluk basina ust sinir (bayt). Kaynak: tahmin; bir yillik gunluk kullanimi birkac MB'yi gecmiyordu. */
export const GUNLUK_SINIRI = 5 * 1024 * 1024;

export function sinirliEkle(yol: string, satir: string, enFazla = GUNLUK_SINIRI): void {
  try {
    if (existsSync(yol) && statSync(yol).size + Buffer.byteLength(satir) > enFazla) renameSync(yol, `${yol}.1`);
  } catch {
    // donus basarisizsa (dosya kilitli) yazma yine yapilir; bir sonraki satirda yeniden denenir
  }
  appendFileSync(yol, satir);
}
