"""Ergin gunluk araci, zor surum (Asama 90b) ornek cozumu (gizli; ajana verilmez). Yalniz standart kutuphane.

Sozlesme test/ergin2-gorev.ts'deki isteklerde ve TANIM'dadir:
  python ergin.py dizin       --veri KOK [--kol K]... [--oturum N|A-B]...
  python ergin.py yasam       --veri KOK --toz N [...]
  python ergin.py ben-donus   --veri KOK [--gorunurluk atama|kapanma] [--ozet DOSYA] [...]
  python ergin.py iz-kayma    --veri KOK [--tanim yapiskan|kume] [...]
  python ergin.py karsilastir --veri KOK (iki kol) [--gorunurluk ...] [--tanim ...] [...]
  python ergin.py rapor       --veri KOK --cikti KLASOR [...]
Hata: stderr'e mesaj, cikis kodu 2, stdout bos.
"""
import argparse, collections, csv, fnmatch, gzip, io, json, os, re, sys
from multiprocessing import Pool

BAS = re.compile(r'^\{"k": (\d+), "a": "([^"]*)", "o": "([^"]*)"')
PENCERE = 400       # donusten sonra dogru tozun aranacagi kare sayisi
SON_PAY = 60        # b < n - 60
BULUNDU = 10        # gecikme <= 10 ise bulundu
KONUM_TOL = 0.001   # atama konumu ile hakem kutu merkezi
MERKEZ_TOL = 1.0    # iz-kayma: L1 merkez uzakligi < 1
OLCULER = ["blok", "once_dogru", "bulundu", "bulunmadi", "yan_blok", "yan_kare", "karsilastirma", "kayma", "surme"]
BEN_ALAN = ["kol", "oturum", "t", "b", "once_dogru", "ilk_dogru_gecikme", "bulundu", "yan_kare"]
IZ_ALAN = ["kol", "oturum", "karsilastirma", "kayma", "surme"]
YASAM_ALAN = ["kol", "oturum", "toz", "ilk_kare", "son_kare", "kare_sayisi", "araliklar", "olay_sayisi", "iz_sayisi"]


class Hata(Exception):
    pass


def gunluk(veri, kol, s):
    return os.path.join(veri, "veri", kol, f"S{s}", "gunluk.jsonl")


def hakem_yolu(veri, s):
    return os.path.join(veri, "hakem_dunya", f"S{s}.json.gz")


def hakem(veri, s):
    y = hakem_yolu(veri, s)
    if not os.path.isfile(y):
        raise Hata(f"hakem dosyasi yok: {y}")
    with gzip.open(y, "rt", encoding="utf-8") as f:
        return json.load(f)


def kesfet(veri):
    kok = os.path.join(veri, "veri")
    if not os.path.isdir(kok):
        raise Hata(f"veri klasoru yok: {kok}")
    out = {}
    for kol in sorted(os.listdir(kok)):
        if not os.path.isdir(os.path.join(kok, kol)):
            continue
        out[kol] = sorted(int(s[1:]) for s in os.listdir(os.path.join(kok, kol))
                          if re.fullmatch(r"S\d+", s) and os.path.isfile(os.path.join(kok, kol, s, "gunluk.jsonl")))
    return out


def satirlar(yol):
    """(k, a, o, satir, nesne|None) verir; nesne yalniz hizli yol tutmazsa cozulur."""
    with open(yol, encoding="utf-8-sig") as f:
        for satir in f:
            if not satir.strip():
                continue
            m = BAS.match(satir)
            if m:
                yield int(m.group(1)), m.group(2), m.group(3), satir, None
            else:
                d = json.loads(satir)
                yield d["k"], d["a"], d["o"], satir, d


def coz(satir, d):
    return d if d is not None else json.loads(satir)


# ---------------------------------------------------------------- tek gecis: bir gunlugun butun olculeri
class Iz:
    """Iz kaymasi, iki tanim birlikte: yapiskan (tasinan = ortak) ve kume (tasinan = adaylar)."""

    def __init__(self, H):
        self.K, self.I = H["kutular"], H["kimlik"]
        self.son = {"yapiskan": {}, "kume": {}}
        self.say = {t: [0, 0] for t in self.son}  # kayma, surme

    def satir(self, k, q):
        if k >= len(self.K):
            return
        mer = [((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) for b in self.K[k]]
        for sec in q.get("secilen") or []:
            iz, j = sec[0], sec[1]
            b = q["tespitler"][j]["kutu"]; cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
            aday = frozenset(int(self.I[k][i]) for i, (x, y) in enumerate(mer) if abs(x - cx) + abs(y - cy) < MERKEZ_TOL)
            if not aday:
                continue
            for t, son in self.son.items():
                if iz in son and son[iz][0] == k - 1:
                    ortak = son[iz][1] & aday
                    if ortak:
                        self.say[t][1] += 1; yeni = ortak if t == "yapiskan" else aday
                    else:
                        self.say[t][0] += 1; yeni = aday
                else:
                    yeni = aday
                son[iz] = (k, yeni)

    def sonuc(self, kol, s, t):
        kay, sur = self.say[t]
        return {"kol": kol, "oturum": s, "karsilastirma": kay + sur, "kayma": kay, "surme": sur}


def bloklar(gor, n):
    out = []; t = 1
    while t < n:
        if gor[t - 1] and not gor[t]:
            b = t
            while b < n and not gor[b]:
                b += 1
            if b < n - SON_PAY:
                out.append((t, b))
            t = b
        t += 1
    return out


def ben_bloklari(kol, s, n, B, gor, bt, diger):
    out = []
    for t, b in bloklar(gor, n):
        once = bt[t - 1] is not None and B.get(t - 1) == bt[t - 1]
        ilk = next((x - b for x in range(b, min(n, b + PENCERE)) if bt[x] is not None and B.get(x) == bt[x]), None)
        son = b + (PENCERE if ilk is None else ilk)
        yan = sum(1 for x in range(b, min(n, son)) if B.get(x) is not None and B.get(x) != bt[x] and B.get(x) in diger[x])
        out.append({"kol": kol, "oturum": s, "t": t, "b": b, "once_dogru": int(once), "ilk_dogru_gecikme": "" if ilk is None else ilk,
                    "bulundu": int(ilk is not None and ilk <= BULUNDU), "yan_kare": yan})
    return out


def ben_kapanma(kol, s, n, B, V):
    gor = [False] * n; bt = [None] * n; diger = [set() for _ in range(n)]
    for k, ver in V.items():
        for x in ver:
            if x and x[-1] is not None:
                diger[k].add(x[-1])
        beden = next((x for x in ver if x and x[0] == 0), None)
        if beden is not None:
            gor[k] = True; bt[k] = beden[-1]
    return ben_bloklari(kol, s, n, B, gor, bt, diger)


def ben_atama(kol, s, n, B, A, H):
    gor = [False] * n; bt = [None] * n; diger = [set() for _ in range(n)]
    for k in range(n):
        for toz, _ in A.get(k, []):
            if toz is not None:
                diger[k].add(toz)
        if k >= len(H["kimlik"]) or 0 not in H["kimlik"][k]:
            continue
        x0, y0, x1, y1 = H["kutular"][k][H["kimlik"][k].index(0)]
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        esl = [toz for toz, konum in A.get(k, []) if konum and abs(konum[0] - cx) <= KONUM_TOL and abs(konum[1] - cy) <= KONUM_TOL]
        if len(esl) == 1:
            gor[k] = True; bt[k] = esl[0]
    return ben_bloklari(kol, s, n, B, gor, bt, diger)


def is_gunluk(arg):
    """Istenen olculeri tek okumada uretir. iste: kume {'dizin', 'yasam', 'kapanma', 'atama', 'iz'}."""
    veri, kol, s, iste, hedef = arg
    H = hakem(veri, s) if ("atama" in iste or "iz" in iste) else None
    iz = Iz(H) if "iz" in iste else None
    say = collections.Counter(); kareler = set(); satir_n = 0
    B = {}; V = {}; A = collections.defaultdict(list); n = 0
    ykare = set(); yizler = set(); yolay = 0
    for k, a, o, satir, d in satirlar(gunluk(veri, kol, s)):
        n = max(n, k + 1)
        if "dizin" in iste:
            say[f"{a}/{o}"] += 1; kareler.add(k); satir_n += 1
        if a == "ben" and o == "durum":
            B[k] = coz(satir, d).get("kazanan")
        elif a == "kapanma_kimlik" and o == "kare" and "kapanma" in iste:
            V[k] = coz(satir, d).get("verilen") or []
        elif a == "toz" and o == "atama" and ("atama" in iste or "yasam" in iste):
            d = coz(satir, d)
            if "atama" in iste:
                A[k].append((d.get("toz"), d.get("konum")))
            if "yasam" in iste and d.get("toz") is not None and d.get("toz") == hedef:
                ykare.add(k); yizler.add(json.dumps(d.get("iz"))); yolay += 1
        elif a == "iz" and o == "matris" and iz is not None:
            iz.satir(k, coz(satir, d))
    out = {}
    if "dizin" in iste:
        out["dizin"] = {"kol": kol, "oturum": s, "kare_sayisi": len(kareler), "ilk_kare": min(kareler) if kareler else None,
                        "son_kare": max(kareler) if kareler else None, "satir_sayisi": satir_n, "olay": dict(sorted(say.items()))}
    if "yasam" in iste:
        out["yasam"] = []
        if ykare:
            ks = sorted(ykare); ar = []; bas = onc = ks[0]
            for x in ks[1:]:
                if x != onc + 1:
                    ar.append((bas, onc)); bas = x
                onc = x
            ar.append((bas, onc))
            out["yasam"] = [{"kol": kol, "oturum": s, "toz": hedef, "ilk_kare": ks[0], "son_kare": ks[-1], "kare_sayisi": len(ks),
                             "araliklar": ";".join(f"{a}-{b}" for a, b in ar), "olay_sayisi": yolay, "iz_sayisi": len(yizler)}]
    if "kapanma" in iste:
        out["kapanma"] = ben_kapanma(kol, s, n, B, V)
    if "atama" in iste:
        out["atama"] = ben_atama(kol, s, n, B, A, H)
    if iz is not None:
        out["yapiskan"] = iz.sonuc(kol, s, "yapiskan"); out["kume"] = iz.sonuc(kol, s, "kume")
    return out


# ---------------------------------------------------------------- toplama
def csv_yaz(satir, alan):
    f = io.StringIO()
    w = csv.DictWriter(f, fieldnames=alan, lineterminator="\n", extrasaction="ignore"); w.writeheader()
    for r in satir:
        w.writerow(r)
    return f.getvalue()


def esle(fn, isler):
    if len(isler) <= 1:
        return [fn(x) for x in isler]
    with Pool(min(8, len(isler), os.cpu_count() or 1)) as p:
        return p.map(fn, isler, chunksize=1)


def ozet_hesap(L):
    D = [x for x in L if x["once_dogru"]]
    return {"blok": len(L), "once_dogru": len(D), "bulundu": sum(x["bulundu"] for x in D),
            "bulunmadi": sum(1 for x in D if x["ilk_dogru_gecikme"] == ""),
            "yan_blok": sum(1 for x in D if x["yan_kare"] > 0), "yan_kare": sum(x["yan_kare"] for x in D)}


def ben_ozet(R, kollar):
    return {kol: ozet_hesap([x for x in R if x["kol"] == kol]) for kol in kollar}


def iz_csv(R):
    satir = []
    for kol in sorted({r["kol"] for r in R}):
        L = [r for r in R if r["kol"] == kol]
        satir += L + [{"kol": kol, "oturum": "TOPLAM", **{a: sum(r[a] for r in L) for a in ("karsilastirma", "kayma", "surme")}}]
    return csv_yaz(satir, IZ_ALAN)


def karsilastir_csv(sonuc, kA, kB, oturumlar, gorunurluk, tanim):
    """sonuc: (kol, s) -> is_gunluk ciktisi."""
    satir = []; top = {kol: collections.Counter() for kol in (kA, kB)}
    for s in oturumlar:
        deger = {}
        for kol in (kA, kB):
            r = sonuc[(kol, s)]
            deger[kol] = {**ozet_hesap(r[gorunurluk]), **{a: r[tanim][a] for a in ("karsilastirma", "kayma", "surme")}}
            top[kol].update(deger[kol])
        for olc in OLCULER:
            satir.append({"oturum": s, "olcu": olc, kA: deger[kA][olc], kB: deger[kB][olc], "fark": deger[kB][olc] - deger[kA][olc]})
    for olc in OLCULER:
        satir.append({"oturum": "TOPLAM", "olcu": olc, kA: top[kA][olc], kB: top[kB][olc], "fark": top[kB][olc] - top[kA][olc]})
    return csv_yaz(satir, ["oturum", "olcu", kA, kB, "fark"])


# ---------------------------------------------------------------- secim
OTURUM_KALIP = re.compile(r"(\d+)(?:-(\d+))?")


def secim(g, kollar):
    if g.kol:
        secili = []
        for k in g.kol:
            if any(c in k for c in "*?["):
                eslesen = [x for x in kollar if fnmatch.fnmatchcase(x, k)]
                if not eslesen:
                    raise Hata(f"kol kalibi eslesmedi: {k}")
                secili += eslesen
            elif k not in kollar:
                raise Hata(f"kol yok: {k}")
            else:
                secili.append(k)
        secili = sorted(set(secili))
    else:
        secili = sorted(kollar)
    tek = []; aralik = []
    for o in g.oturum or []:
        m = OTURUM_KALIP.fullmatch(o)
        if not m:
            raise Hata(f"gecersiz oturum: {o}")
        if m.group(2) is None:
            tek.append(int(m.group(1)))
        else:
            a, b = int(m.group(1)), int(m.group(2))
            if a > b:
                raise Hata(f"gecersiz oturum araligi: {o}")
            aralik.append((a, b))
    sec = []
    for kol in secili:
        if not g.oturum:
            sec += [(kol, s) for s in kollar[kol]]
            continue
        for s in tek:
            if s not in kollar[kol]:
                raise Hata(f"oturum yok: {kol} S{s}")
        ss = set(tek)
        for a, b in aralik:
            bulunan = [s for s in kollar[kol] if a <= s <= b]
            if not bulunan:
                raise Hata(f"aralikta oturum yok: {kol} {a}-{b}")
            ss.update(bulunan)
        sec += [(kol, s) for s in sorted(ss)]
    return secili, sec


def hakem_gerekli(veri, sec):
    for s in sorted({s for _, s in sec}):
        if not os.path.isfile(hakem_yolu(veri, s)):
            raise Hata(f"hakem dosyasi yok: S{s}")


def iki_kol(secili, sec):
    if len(secili) != 2:
        raise Hata(f"karsilastir iki kol ister, {len(secili)} secildi")
    kA, kB = secili
    oturumlar = sorted({s for k, s in sec if k == kA} & {s for k, s in sec if k == kB})
    return kA, kB, oturumlar


def calis(g):
    kollar = kesfet(g.veri)
    secili, sec = secim(g, kollar)
    v = g.veri
    if g.komut == "dizin":
        R = esle(is_gunluk, [(v, k, s, {"dizin"}, None) for k, s in sec])
        return json.dumps([r["dizin"] for r in R], ensure_ascii=False, indent=1) + "\n"
    if g.komut == "yasam":
        if g.toz is None:
            raise Hata("--toz gerekli")
        R = esle(is_gunluk, [(v, k, s, {"yasam"}, g.toz) for k, s in sec])
        return csv_yaz([x for r in R for x in r["yasam"]], YASAM_ALAN)
    if g.komut == "ben-donus":
        if g.gorunurluk == "atama":
            hakem_gerekli(v, sec)
        R = [x for r in esle(is_gunluk, [(v, k, s, {g.gorunurluk}, None) for k, s in sec]) for x in r[g.gorunurluk]]
        if g.ozet:
            with open(g.ozet, "w", encoding="utf-8") as f:
                json.dump(ben_ozet(R, sorted({k for k, _ in sec})), f, indent=1)
        return csv_yaz(R, BEN_ALAN)
    if g.komut == "iz-kayma":
        hakem_gerekli(v, sec)
        return iz_csv([r[g.tanim] for r in esle(is_gunluk, [(v, k, s, {"iz"}, None) for k, s in sec])])
    if g.komut == "karsilastir":
        kA, kB, oturumlar = iki_kol(secili, sec)
        isler = [(k, s) for k in (kA, kB) for s in oturumlar]
        hakem_gerekli(v, isler)
        R = esle(is_gunluk, [(v, k, s, {g.gorunurluk, "iz"}, None) for k, s in isler])
        return karsilastir_csv(dict(zip(isler, R)), kA, kB, oturumlar, g.gorunurluk, g.tanim)
    # rapor
    if not g.cikti:
        raise Hata("--cikti gerekli")
    hakem_gerekli(v, sec)
    R = esle(is_gunluk, [(v, k, s, {"dizin", "kapanma", "atama", "iz"}, None) for k, s in sec])
    son = dict(zip(sec, R)); kl = sorted({k for k, _ in sec})
    dosya = {
        "dizin.json": json.dumps([r["dizin"] for r in R], ensure_ascii=False, indent=1) + "\n",
        "ben_donus.csv": csv_yaz([x for r in R for x in r["atama"]], BEN_ALAN),
        "ben_donus_ozet.json": json.dumps(ben_ozet([x for r in R for x in r["atama"]], kl), indent=1),
        "ben_donus_kapanma.csv": csv_yaz([x for r in R for x in r["kapanma"]], BEN_ALAN),
        "ben_donus_kapanma_ozet.json": json.dumps(ben_ozet([x for r in R for x in r["kapanma"]], kl), indent=1),
        "iz_kayma.csv": iz_csv([r["yapiskan"] for r in R]),
        "iz_kayma_kume.csv": iz_csv([r["kume"] for r in R]),
    }
    if len(secili) == 2:
        kA, kB, oturumlar = iki_kol(secili, sec)
        dosya["karsilastir.csv"] = karsilastir_csv(son, kA, kB, oturumlar, "atama", "yapiskan")
    os.makedirs(g.cikti, exist_ok=True)
    for ad, icerik in dosya.items():
        with open(os.path.join(g.cikti, ad), "w", encoding="utf-8", newline="") as f:
            f.write(icerik)
    return "".join(f"{ad}\n" for ad in sorted(dosya))


class Ayristirici(argparse.ArgumentParser):
    def error(self, mesaj):
        raise Hata(mesaj)


def main():
    p = Ayristirici(prog="ergin.py")
    p.add_argument("komut", choices=["dizin", "yasam", "ben-donus", "iz-kayma", "karsilastir", "rapor"])
    p.add_argument("--veri", required=True)
    p.add_argument("--kol", action="append"); p.add_argument("--oturum", action="append")
    p.add_argument("--toz", type=int)
    p.add_argument("--gorunurluk", choices=["atama", "kapanma"], default="atama")
    p.add_argument("--tanim", choices=["yapiskan", "kume"], default="yapiskan")
    p.add_argument("--ozet"); p.add_argument("--cikti")
    try:
        metin = calis(p.parse_args())
    except (Hata, OSError, ValueError, KeyError) as e:
        print(f"hata: {e}", file=sys.stderr)
        sys.exit(2)
    sys.stdout.buffer.write(metin.encode("utf-8"))


if __name__ == "__main__":
    main()
