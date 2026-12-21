// Komut satiri seceneklerinin denetimi (Asama 104). Tanimayan bir secenek ya da beklenmeyen bir arguman sessizce yok sayilmaz:
// komut hicbir is yapmadan hata verir. 2026-12-21: "kur --kok izlek" --kok'u yok sayip mihenk'i bulunulan klasore kurdu.
// Yeni bir secenek eklenince buraya da yazilir; test/cli-secenek.test.ts cli.ts'te okunan her secenegin burada oldugunu denetler.

import { t } from './dil.js';

interface KomutSecenekleri {
  /** Arkasindan bir deger alan secenekler (--hedef <klasor>). */
  deger: readonly string[];
  /** Tek basina duran secenekler (--deneme). */
  bayrak: readonly string[];
  /** Seceneksiz arguman kabul eder mi (geri-al <is no>). */
  konumlu?: boolean;
}

// --hedef her komutta dil ayarini okumak icin de kullanilir, bu yuzden hepsinde gecerlidir.
export const KOMUT_SECENEKLERI: Readonly<Record<string, KomutSecenekleri>> = {
  kur: { deger: ['--hedef', '--arac'], bayrak: [] },
  sur: { deger: ['--hedef', '--liste', '--ajan', '--saklama', '--deneme', '--oturum-sn', '--baglam-esigi'], bayrak: ['--uyanik-tut'] },
  uyum: { deger: ['--hedef', '--arac', '--senaryo', '--cikis', '--oturum-sn'], bayrak: [] },
  oneri: { deger: ['--hedef', '--uyum', '--esik', '--en-az'], bayrak: ['--json'] },
  kaldir: { deger: ['--hedef'], bayrak: ['--defter-dahil', '--cmd-den', '--deneme'] },
  'geri-al': { deger: ['--hedef'], bayrak: ['--deneme'], konumlu: true },
  rapor: { deger: ['--hedef'], bayrak: ['--ac'] },
  hukum: { deger: ['--hedef', '--is', '--agac'], bayrak: [] },
  kuyruk: { deger: ['--hedef'], bayrak: ['--denetle'] },
  doktor: { deger: ['--hedef'], bayrak: [] },
  'maliyet-topla': { deger: ['--hedef'], bayrak: [] },
  'hata-paketi': { deger: ['--hedef'], bayrak: [] },
  paketle: { deger: ['--hedef', '--cikis'], bayrak: ['--opencode', '--zipsiz'] },
  pencere: { deger: ['--hedef', '--port'], bayrak: ['--devam', '--acma'] },
  ac: { deger: ['--hedef', '--port'], bayrak: ['--devam', '--acma', '--sina'] },
};

/**
 * Komutun argumanlarini denetler; sorun yoksa null, varsa kullaniciya gosterilecek ileti.
 * Tabloda olmayan komutlar (ayar: kendi ayristiricisi var; bilinmeyen komut: kullanim basilir) denetlenmez.
 */
export function secenekHatasi(komut: string | undefined, argumanlar: readonly string[]): string | null {
  const tanim = komut === undefined ? undefined : KOMUT_SECENEKLERI[komut];
  if (!tanim) return null;
  for (let i = 0; i < argumanlar.length; i++) {
    const a = argumanlar[i]!;
    if (tanim.deger.includes(a)) {
      const d = argumanlar[i + 1];
      if (d === undefined || d.startsWith('--')) return t('cs_deger_eksik', { ad: a });
      i++;
    } else if (tanim.bayrak.includes(a)) {
      continue;
    } else if (a.startsWith('-')) {
      return t('cs_bilinmeyen', { ad: a, komut: komut!, gecerli: [...tanim.deger, ...tanim.bayrak].join(', ') });
    } else if (!tanim.konumlu) {
      return t('cs_fazla', { ad: a, komut: komut! });
    }
  }
  return null;
}
