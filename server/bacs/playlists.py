"""Playlists de Bacs : mesure le tempo et l'énergie des titres populaires, puis compose une sélection par usage.

    python server/bacs/playlists.py <dossier de données> [nombre de titres à analyser au plus]

Deezer ne publie ni tempo ni ambiance : on les mesure sur les extraits de 30 secondes. Chaque titre n'est analysé
qu'une fois (analyse.json) ; l'extrait n'est pas conservé. Résultat : playlists.json, lu par l'app.
"""
import io, json, math, os, sys, time, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

API = "https://api.deezer.com"
DUREE, BLOC, PAR_ARTISTE = 4 * 3600, 3600, 3  # quatre heures : de quoi passer des titres sans tomber à court

# tempo : (idéal, tolérance) en pulsations ramenées entre 70 et 140. Autres poids : de -1 (à éviter) à 1 (recherché).
USAGES = [
    dict(id="run", nom="Run", desc="Calé sur ta foulée, de 160 à 180 pas par minute.", tempo=(85, 7), poids=dict(tempo=1.2, energie=.8, pop=.5, net=.4)),
    dict(id="route", nom="Road trip", desc="Les plus gros titres du moment, pour rouler longtemps.", tempo=(100, 22), poids=dict(tempo=.3, pop=1.4, clair=.4, energie=.2)),
    dict(id="apero", nom="Apéro", desc="Dansant et lumineux, sans couvrir les conversations.", tempo=(100, 9), poids=dict(tempo=1, net=.7, clair=.6, pop=.7, energie=-.2)),
    dict(id="muscu", nom="Muscu", desc="Lourd et tendu, le plus d'énergie possible.", tempo=(100, 45), poids=dict(energie=1.4, grave=.7, clair=-.3, net=-.3, pop=.4)),
    dict(id="nuit", nom="Tard le soir", desc="Calme et mélancolique, pour redescendre.", tempo=(78, 14), poids=dict(energie=-1.4, tempo=.7, net=-.6, clair=-.4, pop=.4)),
]


def pli(bpm):
    """Un même morceau peut se compter à 85 ou à 170 : on ramène tout entre 70 et 140."""
    while bpm and bpm < 70: bpm *= 2
    while bpm >= 140: bpm /= 2
    return bpm


def rangs(titres, cle):
    """Position de chaque titre dans le lot, de 0 à 1 : compare des mesures d'unités différentes."""
    ordre = sorted(titres, key=lambda t: t[cle])
    return {t["id"]: i / max(1, len(ordre) - 1) for i, t in enumerate(ordre)}


def composer(titres, usage, deja=(), duree=DUREE):
    """Meilleurs titres pour un usage, trois par artiste au plus, jamais deux fois la même chanson."""
    r = {c: rangs(titres, c) for c in ("energie", "pop", "net", "clair", "grave")}
    ideal, tol = usage["tempo"]
    def note(t):
        s = 0
        for c, p in usage["poids"].items():
            v = math.exp(-((t["bpm"] - ideal) / tol) ** 2) if c == "tempo" else r[c][t["id"]]
            s += p * v
        return s - (.35 if t["id"] in deja else 0)
    pris, par, noms = [], {}, set()
    for t in sorted(titres, key=note, reverse=True):
        nom = "".join(x for x in t["t"].split("(")[0].lower() if x.isalnum())
        if par.get(t["a"], 0) >= PAR_ARTISTE or nom in noms: continue
        par[t["a"]] = par.get(t["a"], 0) + 1; noms.add(nom); pris.append(t)
        if sum(x["m"] for x in pris) >= duree: break
    # Par blocs d'une heure, les meilleurs d'abord : on écoute rarement tout, le début doit être le plus réussi.
    blocs, n = [[]], 0
    for t in pris:
        if n >= BLOC: blocs.append([]); n = 0
        blocs[-1].append(t); n += t["m"]
    out = []
    for b in blocs: out += ordonner(b, usage["id"], r["energie"], out[-1:])
    return out


def ordonner(pris, usage, energie, avant=()):
    """Dans un bloc : l'énergie monte (run), descend (soir), ou l'on suit la note. Autant que possible, jamais deux fois de suite le même artiste."""
    if usage == "run": pris = sorted(pris, key=lambda t: energie[t["id"]])
    if usage == "nuit": pris = sorted(pris, key=lambda t: -energie[t["id"]])
    reste, out, avant = list(pris), [], list(avant)
    while reste:
        i = next((i for i, t in enumerate(reste) if t["a"] not in [x["a"] for x in (avant + out)[-1:]]), 0)
        out.append(reste.pop(i))
    return out


def meler(a, b):
    out, n = [], 0
    for i in range(max(len(a), len(b))):
        for t in a[i:i + 1] + b[i:i + 1]:
            if n < DUREE: out.append(t); n += t["m"]
    return out


def get(url, brut=False):
    for essai in range(4):
        try:
            with urllib.request.urlopen(url, timeout=20) as r: d = r.read()
            if brut: return d
            j = json.loads(d)
            if j.get("error", {}).get("code") != 4: return None if "error" in j else j
            time.sleep(5)
        except Exception: time.sleep(1 + essai)
    return None


def sans_id3(son):
    """Le décodeur bute sur l'étiquette ID3 placée en tête des extraits : on la saute (taille sur 4 octets de 7 bits)."""
    if son[:3] != b"ID3": return son
    return son[10 + sum((o & 127) << d for o, d in zip(son[6:10], (21, 14, 7, 0))):]


def mesurer(son):
    """30 s de musique → tempo, netteté de la pulsation, énergie, clarté du timbre, poids des graves."""
    import numpy as np, librosa
    y, sr = librosa.load(io.BytesIO(sans_id3(son)), sr=22050, mono=True)
    if len(y) < sr * 10: return None
    env = librosa.onset.onset_strength(y=y, sr=sr)
    bpm = pli(float(np.atleast_1d(librosa.feature.tempo(onset_envelope=env, sr=sr, start_bpm=95))[0]))
    ac = librosa.autocorrelate(env - env.mean()); lag = round(60 * sr / 512 / bpm)
    spec = np.abs(librosa.stft(y)) ** 2; f = librosa.fft_frequencies(sr=sr); tot = spec.sum() + 1e-9
    return dict(bpm=round(bpm, 1), net=round(float(ac[lag - 1:lag + 2].max() / (ac[0] + 1e-9)), 4),
                energie=round(float(np.log(librosa.feature.rms(y=y).mean() + 1e-6) + .5 * np.log(env.mean() + 1e-6)), 4),
                clair=round(float(librosa.feature.spectral_centroid(y=y, sr=sr).mean()), 1), grave=round(float(spec[f < 120].sum() / tot), 4))


def main(dossier, maxi):
    d = Path(dossier); lire = lambda f: json.loads((d / f).read_text()) if (d / f).exists() else {}
    artistes, connu = lire("robot.json")["artistes"], lire("analyse.json")
    lot = {}
    for cat in ("rap", "reggaeton"):
        tetes = sorted((i for i in artistes if artistes[i]["c"] == cat), key=lambda i: -artistes[i]["g"])[:260]
        vus = {}
        with ThreadPoolExecutor(4) as ex:  # sous la limite de Deezer (50 requêtes par 5 s)
            for i, rep in zip(tetes, ex.map(lambda i: (time.sleep(.45), get(f"{API}/artist/{i}/top?limit=15"))[1], tetes)):
                n = 0
                for t in (rep or {}).get("data", []):
                    # Seulement ses propres titres, pas ceux où il est invité chez un artiste d'un autre genre.
                    if str(t["artist"]["id"]) != i or not t.get("preview") or t["duration"] < 90 or n >= 6: continue
                    n += 1
                    vus[t["id"]] = dict(id=t["id"], t=t["title"], a=t["artist"]["id"], an=", ".join(dict.fromkeys(c["name"] for c in t.get("contributors", [t["artist"]]))),
                                        alb=t["album"]["id"], i=t["album"].get("md5_image", ""), m=t["duration"], pop=t["rank"], url=t["preview"])
        lot[cat] = sorted(vus.values(), key=lambda t: -t["pop"])[:maxi // 2]
    a_faire = [t for c in lot.values() for t in c if str(t["id"]) not in connu]
    print(f"{sum(map(len, lot.values()))} titres candidats, {len(a_faire)} à analyser")
    with ThreadPoolExecutor(8) as tel, ProcessPoolExecutor() as ex:
        taches = [(t, ex.submit(mesurer, son)) for t, son in zip(a_faire, tel.map(lambda t: get(t["url"], True), a_faire)) if son]
        for t, f in taches:
            try: m = f.result()
            except Exception as e: print("illisible :", t["t"], e); continue
            if m: connu[str(t["id"])] = m
    for c in lot: lot[c] = [{**t, **connu[str(t["id"])]} for t in lot[c] if str(t["id"]) in connu]
    if min(map(len, lot.values())) < 60: sys.exit("Trop peu de titres analysés : playlists inchangées.")
    liens = json.loads(Path(__file__).with_name("playlists-deezer.json").read_text())
    deja, listes = {c: set() for c in lot}, []
    for u in USAGES:
        v = {c: composer(lot[c], u, deja[c]) for c in lot}
        for c in v: deja[c] |= {t["id"] for t in v[c]}
        v["mix"] = meler(v["rap"], v["reggaeton"])
        listes.append(dict(id=u["id"], nom=u["nom"], desc=u["desc"], versions={
            k: dict(deezer=liens.get(f"{u['id']}-{k}"), titres=[{x: t[x] for x in ("id", "t", "an", "alb", "i", "m", "bpm")} for t in v[k]]) for k in ("mix", "rap", "reggaeton")}))
        print(u["nom"], {k: f"{len(x)} titres, {sum(t['m'] for t in x) / 3600:.1f} h" for k, x in v.items()}, ":", "; ".join(f"{t['an'].split(',')[0]} – {t['t']} ({t['bpm']:.0f})" for t in v["mix"][:8]))
    (d / "analyse.json").write_text(json.dumps(connu))
    (d / "playlists.json").write_text(json.dumps(dict(maj=datetime.now(timezone.utc).isoformat(), listes=listes), ensure_ascii=False))


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1600)
