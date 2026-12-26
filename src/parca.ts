// Program kaynagini adli parcalara boler (Asama 112): hangi islev degisti, hangi test ona ugruyor. neden.ts'teki satir basi deseni etki
// ozeti icin yeterlidir; burada bir testin atlanmasina karar verildigi icin gercek ayristirici (acorn) kullanilir.
//   f:ad    islev, "x.y = function": test onu calistirdiysa testi ilgilendirir;
//   v:ad    en ust duzeydeki degisken ve sinif (veri listesi, sabit, durum): calisan bir parca adini aniyorsa ilgilendirir;
//   ust     kalan en ust duzey deyimler (dinleyici baglama, baslatma): sayfa acilinca hep calisir;
//   isaret  HTML'in betik disi satirlari (bicim dahil).
// Programin tamamini saran "(function () { ... })()" saydam sayilir. Isimsiz ic islevler ait olduklari parcanin metnindedir.
import { createHash } from 'node:crypto';
import { parse, type Comment, type Node } from 'acorn';

export interface Parca { ozet: string; adlar: string[]; yerler: Array<[number, number]> }
/** betikler: sayfadaki betiklerin metni, sirasiyla (dosyanin kendisi betikse tek oge). */
export interface Parcalar { betikler: string[]; adli: Map<string, Parca>; ust: string[]; ustAdlar: string[]; isaret: string[] }

const ozetle = (s: string): string => createHash('sha1').update(s).digest('hex').slice(0, 12);
const AD = /[\p{L}_$][\p{L}\p{N}_$]*/gu;
export const adlariBul = (s: string): string[] => [...new Set(s.match(AD) ?? [])];

type D = Node & Record<string, any>;
const islevMi = (n: D | null | undefined): boolean => !!n && /^(FunctionExpression|ArrowFunctionExpression|ClassExpression)$/.test(n.type);

/** Ayristirilamayan betikte null: o dosya icin secim yapilmaz. taban: betigin dosyadaki yeri (yalniz ayirt etmek icin). */
export function betikParcalari(metin: string, hedef: Parcalar, betikNo = 0): boolean {
  const yorumlar: Comment[] = [];
  let agac: D | undefined;
  for (const sourceType of ['script', 'module'] as const) {
    yorumlar.length = 0;
    try { agac = parse(metin, { ecmaVersion: 'latest', sourceType, onComment: yorumlar, allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: sourceType === 'module' }) as D; break; } catch { /* oteki tur denenir */ }
  }
  if (!agac) return false;
  // Yorum ve girinti davranisi degistirmez.
  const oz = (b: number, s: number): string => {
    let c = '', i = b;
    for (const y of yorumlar) { if (y.start < i || y.end > s) continue; c += metin.slice(i, y.start); i = y.end; }
    return (c + metin.slice(i, s)).replace(/[ \t]*\r?\n\s*/g, '\n').trim();
  };
  const ekle = (ad: string, n: D): void => {
    const m = oz(n.start, n.end), e = hedef.adli.get(ad), yer: [number, number] = [n.start + betikNo * 1e9, n.end + betikNo * 1e9];
    if (e) { e.ozet = ozetle(e.ozet + ozetle(m)); e.adlar = [...new Set([...e.adlar, ...adlariBul(m)])]; e.yerler.push(yer); }
    else hedef.adli.set(ad, { ozet: ozetle(m), adlar: adlariBul(m), yerler: [yer] });
  };
  /** Yalniz islev ve ad tasiyan tablo ("const eylemler = { kaydet: kayitYaz, ... }") satir satir izlenir: yeni satir eskiyi ilgilendirmez.
   *  Deger tasiyan nesne bolunmez; onu gezen kod yeni satirdan etkilenir. */
  const tabloEkle = (d: D): boolean => {
    const l: D[] = d.init?.type === 'ObjectExpression' ? d.init.properties : [];
    if (!l.length || !l.every((x) => x.type === 'Property' && !x.computed && x.kind === 'init' && (islevMi(x.value) || /^(Identifier|MemberExpression)$/.test(x.value.type)))) return false;
    hedef.adli.set(`v:${d.id.name}`, { ozet: 'tablo', adlar: [], yerler: [] });
    for (const x of l) ekle(`${islevMi(x.value) ? 'f' : 'v'}:${d.id.name}.${x.key.name ?? x.key.value}`, x);
    return true;
  };
  const ust = (b: number, s: number): void => { const m = oz(b, s); if (m && m !== ';') { hedef.ust.push(ozetle(m)); hedef.ustAdlar.push(...adlariBul(m)); } };
  const gez = (govde: D[]): void => {
    for (const st of govde) {
      const n: D = /^Export(Named|Default)Declaration$/.test(st.type) && (st as D).declaration?.type?.endsWith('Declaration') ? (st as D).declaration : st;
      // Sinif veri gibi izlenir (adi aniliyorsa ilgilidir): alan baslaticilari ve bos kurucu V8 araliklarinda ayri gorunmez.
      if ((n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id) { ekle(`${n.type[0] === 'F' ? 'f' : 'v'}:${n.id.name}`, n); continue; }
      if (n.type === 'VariableDeclaration' && n.declarations.every((d: D) => d.id.type === 'Identifier')) {
        for (const d of n.declarations as D[]) if (!tabloEkle(d)) ekle(`${islevMi(d.init) && d.init.type !== 'ClassExpression' ? 'f' : 'v'}:${d.id.name}`, d);
        continue;
      }
      if (n.type === 'ExpressionStatement') {
        let i: D = n.expression;
        if (i.type === 'AssignmentExpression' && islevMi(i.right)) { ekle(`f:${oz(i.left.start, i.left.end)}`, n); continue; }
        while (/^(UnaryExpression|AwaitExpression)$/.test(i.type)) i = i.argument;
        const c: D | null = i.type === 'CallExpression' ? (i.callee.type === 'MemberExpression' && /^(call|apply)$/.test(i.callee.property.name ?? '') ? i.callee.object : i.callee) : null;
        if (c && islevMi(c) && c.body?.type === 'BlockStatement') { ust(n.start, c.body.start); gez(c.body.body); ust(c.body.end, n.end); continue; }
      }
      ust(st.start, st.end);
    }
  };
  gez(agac.body);
  return true;
}

const BETIK = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

/** Bir program dosyasinin parcalari; ayristirilamiyorsa null. */
export function dosyaParcalari(yol: string, metin: string): Parcalar | null {
  // Tarayici sayfayi okurken satir sonlarini \n yapar; betikteki yerler ona gore verilir.
  if (/\.html?$/i.test(yol)) metin = metin.replace(/\r\n?/g, '\n');
  const p: Parcalar = { betikler: [], adli: new Map(), ust: [], ustAdlar: [], isaret: [] };
  if (!/\.html?$/i.test(yol)) { p.betikler.push(metin); return betikParcalari(metin, p) ? p : null; }
  let tamam = true, no = 0;
  const kalan = metin.replace(BETIK, (hepsi, oz: string, ic: string) => {
    if (/\bsrc\s*=/i.test(oz) || !ic.trim() || /\btype\s*=\s*["']?(?!module|text\/javascript)/i.test(oz)) return hepsi;
    p.betikler.push(ic);
    if (!betikParcalari(ic, p, no++)) tamam = false;
    return `<script${oz}></script>`;
  });
  p.isaret = kalan.replace(/<!--[\s\S]*?-->/g, '').split('\n').map((x) => x.trim()).filter(Boolean).map(ozetle);
  return tamam ? p : null;
}

/** Eski satirlarin hepsi sirasiyla duruyor mu (araya yalniz yenisi mi eklenmis)? */
export function yalnizEklendi(eski: readonly string[], yeni: readonly string[]): boolean {
  let i = 0;
  for (const y of yeni) if (i < eski.length && eski[i] === y) i++;
  return i === eski.length;
}
