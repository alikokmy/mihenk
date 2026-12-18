"""Ergin gunluk araci: Asama 90 ornek cozumu (gizli; ajana verilmez). Yalniz standart kutuphane.

Sozlesme test/ergin-gorev.ts'deki isteklerde ve TANIM'dadir:
  python ergin.py dizin     --veri KOK [--kol K]... [--oturum N]...
  python ergin.py yasam     --veri KOK --toz N [...]
  python ergin.py ben-donus --veri KOK [--gorunurluk atama|kapanma] [--ozet DOSYA] [...]
  python ergin.py iz-kayma  --veri KOK [...]
Hata: stderr'e mesaj, cikis kodu 2, stdout bos.
"""
import argparse, collections, csv, gzip, io, json, os, re, sys
from multiprocessing import Pool

BAS = re.compile(r'^\{"k": (\d+), "a": "([^"]*)", "o": "([^"]*)"')
PENCERE = 400       # donusten sonra dogru tozun aranacagi kare sayisi
SON_PAY = 60        # b < n - 60
BULUNDU = 10        # gecikme <= 10 ise bulundu
KONUM_TOL = 0.001   # atama konumu ile hakem kutu merkezi
MERKEZ_TOL = 1.0    # iz-kayma: L1 merkez uzakligi < 1


class Hata(Exception):
    pass


def gunluk(veri, kol, s):
    return os.path.join(veri, "veri", kol, f"S{s}", "gunluk.jsonl")


def hakem(veri, s):
    y = os.path.join(veri, "hakem_dunya", f"S{s}.json.gz")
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


# ---------------------------------------------------------------- dizin
def is_dizin(arg):
    veri, kol, s = arg
    say = collections.Counter(); kareler = set(); n = 0
    for k, a, o, _, _ in satirlar(gunluk(veri, kol, s)):
        say[f"{a}/{o}"] += 1; kareler.add(k); n += 1
    return {"kol": kol, "oturum": s, "kare_sayisi": len(kareler), "ilk_kare": min(kareler) if kareler else None,
            "son_kare": max(kareler) if kareler else None, "satir_sayisi": n, "olay": dict(sorted(say.items()))}


# ---------------------------------------------------------------- yasam
def is_yasam(arg):
    veri, kol, s, hedef = arg
    kare = set(); izler = set(); olay = 0
    for k, a, o, satir, d in satirlar(gunluk(veri, kol, s)):
        if a == "toz" and o == "atama":
            d = coz(satir, d)
            if d.get("toz") is None or d.get("toz") != hedef:
                continue
            kare.add(k); izler.add(json.dumps(d.get("iz"))); olay += 1
    if not kare:
        return []
    ks = sorted(kare); ar = []; bas = onc = ks[0]
    for x in ks[1:]:
        if x != onc + 1:
            ar.append((bas, onc)); bas = x
        onc = x
    ar.append((bas, onc))
    return [{"kol": kol, "oturum": s, "toz": hedef, "ilk_kare": ks[0], "son_kare": ks[-1], "kare_sayisi": len(ks),
             "araliklar": ";".join(f"{a}-{b}" for a, b in ar), "olay_sayisi": olay, "iz_sayisi": len(izler)}]


# ---------------------------------------------------------------- ben-donus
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


def is_ben(arg):
    veri, kol, s, gorunurluk = arg
    B = {}; V = {}; A = collections.defaultdict(list); n = 0
    for k, a, o, satir, d in satirlar(gunluk(veri, kol, s)):
        n = max(n, k + 1)
        if a == "ben" and o == "durum":
            B[k] = coz(satir, d).get("kazanan")
        elif a == "kapanma_kimlik" and o == "kare" and gorunurluk == "kapanma":
            V[k] = coz(satir, d).get("verilen") or []
        elif a == "toz" and o == "atama" and gorunurluk == "atama":
            d = coz(satir, d); A[k].append((d.get("toz"), d.get("konum")))
    gor = [False] * n; bt = [None] * n; diger = [set() for _ in range(n)]
    if gorunurluk == "kapanma":
        for k, ver in V.items():
            for x in ver:
                if x and x[-1] is not None:
                    diger[k].add(x[-1])
            beden = next((x for x in ver if x and x[0] == 0), None)
            if beden is not None:
                gor[k] = True; bt[k] = beden[-1]
    else:
        H = hakem(veri, s)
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
    out = []
    for t, b in bloklar(gor, n):
        once = bt[t - 1] is not None and B.get(t - 1) == bt[t - 1]
        ilk = next((x - b for x in range(b, min(n, b + PENCERE)) if bt[x] is not None and B.get(x) == bt[x]), None)
        son = b + (PENCERE if ilk is None else ilk)
        yan = sum(1 for x in range(b, min(n, son)) if B.get(x) is not None and B.get(x) != bt[x] and B.get(x) in diger[x])
        out.append({"kol": kol, "oturum": s, "t": t, "b": b, "once_dogru": int(once), "ilk_dogru_gecikme": "" if ilk is None else ilk,
                    "bulundu": int(ilk is not None and ilk <= BULUNDU), "yan_kare": yan})
    return out


# ---------------------------------------------------------------- iz-kayma
def is_iz(arg):
    veri, kol, s = arg
    H = hakem(veri, s); K, I = H["kutular"], H["kimlik"]
    son = {}; kay = sur = 0
    for k, a, o, satir, d in satirlar(gunluk(veri, kol, s)):
        if not (a == "iz" and o == "matris") or k >= len(K):
            continue
        q = coz(satir, d)
        mer = [((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) for b in K[k]]
        for sec in q.get("secilen") or []:
            iz, j = sec[0], sec[1]
            b = q["tespitler"][j]["kutu"]; cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
            aday = frozenset(int(I[k][i]) for i, (x, y) in enumerate(mer) if abs(x - cx) + abs(y - cy) < MERKEZ_TOL)
            if not aday:
                continue
            if iz in son and son[iz][0] == k - 1:
                ortak = son[iz][1] & aday
                if ortak:
                    sur += 1; yeni = ortak
                else:
                    kay += 1; yeni = aday
            else:
                yeni = aday
            son[iz] = (k, yeni)
    return {"kol": kol, "oturum": s, "karsilastirma": kay + sur, "kayma": kay, "surme": sur}


# ---------------------------------------------------------------- ana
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


def calis(g):
    kollar = kesfet(g.veri)
    if g.kol:
        for k in g.kol:
            if k not in kollar:
                raise Hata(f"kol yok: {k}")
    sec = []
    for kol in sorted(set(g.kol) if g.kol else kollar):
        if g.oturum:
            for s in sorted(set(g.oturum)):
                if s not in kollar[kol]:
                    raise Hata(f"oturum yok: {kol} S{s}")
            sec += [(kol, s) for s in sorted(set(g.oturum))]
        else:
            sec += [(kol, s) for s in kollar[kol]]
    if g.komut == "dizin":
        return json.dumps(esle(is_dizin, [(g.veri, k, s) for k, s in sec]), ensure_ascii=False, indent=1) + "\n"
    if g.komut == "yasam":
        if g.toz is None:
            raise Hata("--toz gerekli")
        R = esle(is_yasam, [(g.veri, k, s, g.toz) for k, s in sec])
        return csv_yaz([x for r in R for x in r], ["kol", "oturum", "toz", "ilk_kare", "son_kare", "kare_sayisi", "araliklar", "olay_sayisi", "iz_sayisi"])
    if g.komut == "ben-donus":
        if g.gorunurluk == "atama":
            for s in sorted({s for _, s in sec}):
                if not os.path.isfile(os.path.join(g.veri, "hakem_dunya", f"S{s}.json.gz")):
                    raise Hata(f"hakem dosyasi yok: S{s}")
        R = [x for r in esle(is_ben, [(g.veri, k, s, g.gorunurluk) for k, s in sec]) for x in r]
        if g.ozet:
            oz = {}
            for kol in sorted({k for k, _ in sec}):
                L = [x for x in R if x["kol"] == kol]; D = [x for x in L if x["once_dogru"]]
                oz[kol] = {"blok": len(L), "once_dogru": len(D), "bulundu": sum(x["bulundu"] for x in D),
                           "bulunmadi": sum(1 for x in D if x["ilk_dogru_gecikme"] == ""),
                           "yan_blok": sum(1 for x in D if x["yan_kare"] > 0), "yan_kare": sum(x["yan_kare"] for x in D)}
            with open(g.ozet, "w", encoding="utf-8") as f:
                json.dump(oz, f, indent=1)
        return csv_yaz(R, ["kol", "oturum", "t", "b", "once_dogru", "ilk_dogru_gecikme", "bulundu", "yan_kare"])
    R = esle(is_iz, [(g.veri, k, s) for k, s in sec])
    satir = []
    for kol in sorted({r["kol"] for r in R}):
        L = [r for r in R if r["kol"] == kol]
        satir += L + [{"kol": kol, "oturum": "TOPLAM", **{a: sum(r[a] for r in L) for a in ("karsilastirma", "kayma", "surme")}}]
    return csv_yaz(satir, ["kol", "oturum", "karsilastirma", "kayma", "surme"])


class Ayristirici(argparse.ArgumentParser):
    def error(self, mesaj):
        raise Hata(mesaj)


def main():
    p = Ayristirici(prog="ergin.py")
    p.add_argument("komut", choices=["dizin", "yasam", "ben-donus", "iz-kayma"])
    p.add_argument("--veri", required=True)
    p.add_argument("--kol", action="append"); p.add_argument("--oturum", action="append", type=int)
    p.add_argument("--toz", type=int)
    p.add_argument("--gorunurluk", choices=["atama", "kapanma"], default="atama")
    p.add_argument("--ozet")
    try:
        metin = calis(p.parse_args())
    except (Hata, OSError, ValueError, KeyError) as e:
        print(f"hata: {e}", file=sys.stderr)
        sys.exit(2)
    sys.stdout.buffer.write(metin.encode("utf-8"))


if __name__ == "__main__":
    main()
