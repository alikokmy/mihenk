// Sonradan hukum (Asama 41; metamorfik OTOMATIK_KARAR_DEFTERI, kullanici 2026-12-04): her otomatik karar sinaninca, duzeltilince ya da
// geri alininca "dogru / kismen / yanlis / eskidi / bilinmiyor" alir. mihenk'te kapanan is degismez; hukum kayittan hesaplanir, saklanmaz.
// Kullaniciya soru yok: dort isaret kendiliginden okunur.
//   - is geri alindi                        -> yanlis (kullanici sonucu istemedi)
//   - kullanici "Kabul ediyorum" dedi       -> dogru
//   - ayni is (etiket, yoksa soru) yeniden acildi -> kismen (gecen is yetmedi)
//   - "gecti" is, sonra en az SONRAKI_ESIK is kapandi ve yukaridakilerin hicbiri yok -> dogru (bozulmadan durdu)
//   - kalan                                  -> bilinmiyor
// Karar defteri (karar_yaz) kaydi, bagli oldugu isin hukmunu alir.

export type SonradanHukum = 'dogru' | 'kismen' | 'yanlis' | 'eskidi' | 'bilinmiyor';

export interface SonradanSonuc {
  hukum: SonradanHukum;
  kanit: string;
}

export interface SonradanGirdi {
  id: number;
  durum: string;
  anahtar: string;
  ajan: string;
}

/** Bir is "dogru" sayilmadan once ardindan kac is kapanmis olmali. Kaynak: tahmin (Asama 35 kurali: tahmin esigi eleyemez, yalniz bekletir). */
export const SONRAKI_ESIK = 3;

export function sonradanHesapla(isler: SonradanGirdi[], o: { geriAlinan: Set<number>; onaylanan: Map<number, string>; eskiYapi?: Set<number> }): Map<number, SonradanSonuc> {
  const sonuc = new Map<number, SonradanSonuc>();
  const kapali = isler.filter((i) => i.durum !== 'acik').sort((a, b) => a.id - b.id);
  for (const is of kapali) {
    if (o.geriAlinan.has(is.id)) { sonuc.set(is.id, { hukum: 'yanlis', kanit: 'degisiklikleri geri alindi' }); continue; }
    const onay = o.onaylanan.get(is.id);
    if (onay) { sonuc.set(is.id, { hukum: 'dogru', kanit: `kullanici kabul etti (${onay.slice(0, 10)})` }); continue; }
    if (o.eskiYapi?.has(is.id)) { sonuc.set(is.id, { hukum: 'eskidi', kanit: 'hukmun anlami sonraki surumde degisti' }); continue; }
    const yeniden = isler.find((j) => j.id > is.id && j.anahtar === is.anahtar);
    if (is.durum === 'gecti' && yeniden) { sonuc.set(is.id, { hukum: 'kismen', kanit: `ayni is yeniden acildi (is ${yeniden.id})` }); continue; }
    const sonraki = kapali.filter((j) => j.id > is.id).length;
    if (is.durum === 'gecti' && sonraki >= SONRAKI_ESIK) {
      sonuc.set(is.id, { hukum: 'dogru', kanit: `sonraki ${sonraki} is boyunca bozulmadan durdu` });
      continue;
    }
    sonuc.set(is.id, { hukum: 'bilinmiyor', kanit: is.durum === 'gecti' ? `henuz ${sonraki} is gecti (en az ${SONRAKI_ESIK})` : 'otomatik karar sinanmadi' });
  }
  return sonuc;
}

/** Oneri metnine eklenen satir: ajan basina sonradan tutma orani; bilinen yoksa bos. */
export function isabetSatiri(isler: SonradanGirdi[], h: Map<number, SonradanSonuc>, metin: (liste: string) => string): string {
  const l = isabetler(isler, h);
  return l.length === 0 ? '' : metin(l.map((x) => `${x.ajan} ${x.dogru}/${x.bilinen}`).join(', '));
}

/** Ajan basina isabet: sonradan hukmu belli "gecti" islerden dogru cikanlarin payi. */
export function isabetler(isler: SonradanGirdi[], h: Map<number, SonradanSonuc>): Array<{ ajan: string; dogru: number; bilinen: number }> {
  const say = new Map<string, { dogru: number; bilinen: number }>();
  for (const is of isler) {
    const s = h.get(is.id);
    if (!s || is.durum !== 'gecti' || s.hukum === 'bilinmiyor' || s.hukum === 'eskidi') continue;
    const x = say.get(is.ajan) ?? { dogru: 0, bilinen: 0 };
    x.bilinen += 1;
    if (s.hukum === 'dogru') x.dogru += 1;
    say.set(is.ajan, x);
  }
  return [...say.entries()].map(([ajan, x]) => ({ ajan, ...x })).sort((a, b) => a.ajan.localeCompare(b.ajan));
}
