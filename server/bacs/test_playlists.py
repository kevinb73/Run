import unittest
from playlists import USAGES, composer, meler, pli, sans_id3


def lot(n):
    return [dict(id=i, t=f"Titre {i}", a=i % 25, bpm=70 + i % 70, energie=i, pop=(i * 37) % n, net=(i * 13) % n, clair=(i * 7) % n, grave=(i * 3) % n) for i in range(n)]


class Playlists(unittest.TestCase):
    def test_tempo_ramene(self):
        self.assertEqual([pli(170), pli(85), pli(60), pli(140)], [85, 85, 120, 70])

    def test_regles(self):
        for u in USAGES:
            p = composer(lot(200), u)
            self.assertEqual(len(p), 30, u["id"]); self.assertEqual(len({t["id"] for t in p}), 30)
            self.assertLessEqual(max(sum(x["a"] == t["a"] for x in p) for t in p), 2)

    def test_run_au_bon_tempo_et_nuit_calme(self):
        d = {u["id"]: composer(lot(400), u) for u in USAGES}
        moy = lambda p, c: sum(t[c] for t in p) / len(p)
        self.assertTrue(75 <= moy(d["run"], "bpm") <= 95); self.assertGreater(moy(d["muscu"], "energie"), moy(d["nuit"], "energie") + 100)

    def test_meme_chanson_une_fois(self):
        t = lot(60); t[1]["t"] = "Titre 0 (Remix)"; t[1]["a"] = 99
        self.assertLessEqual(sum(x["t"].startswith("Titre 0") for x in composer(t, USAGES[1])), 1)

    def test_id3(self):
        self.assertEqual(sans_id3(b'ID3\x04\0\0\0\0\x01\x02' + b'x' * 130 + b'son'), b'son'); self.assertEqual(sans_id3(b'son'), b'son')

    def test_melange(self): self.assertEqual(meler([1, 3], [2, 4, 5]), [1, 2, 3, 4, 5])
