"""Connecteur ChatGPT (protocole MCP, transport HTTP « streamable », réponses JSON) — LECTURE SEULE.

ChatGPT n'envoie rien tout seul : il appelle ces outils uniquement quand l'utilisateur pose une question
dans une conversation où le connecteur est activé. Les données viennent de la dernière sauvegarde de l'app
(plan, journal des séances, activités Garmin) et, pour la forme du jour, de Garmin en direct.

Implémentation volontairement minimale (aucune dépendance) : initialize, ping, tools/list, tools/call.
"""

from __future__ import annotations

import hashlib
import hmac
import json
from datetime import date, timedelta
from typing import Any, Callable

PROTOCOL_VERSIONS = ("2025-06-18", "2025-03-26", "2024-11-05")
INSTRUCTIONS = (
    "Tu es le coach course à pied de l'utilisateur (francophone). Les outils lisent son plan Run Coach "
    "(remise en forme, futsal et arbitrage en parallèle), ses séances avec ressenti, cardio et calories, sa charge "
    "et sa forme Garmin. Réponds en français, de façon structurée et chiffrée, sans complaisance. Priorités : "
    "régularité, prévention des blessures (chevilles, genoux), progression douce. Quand il te demande d'analyser une "
    "séance, appuie-toi autant sur son ressenti écrit (champ « note ») que sur les chiffres, et termine par 2–3 conseils "
    "concrets pour la prochaine séance. Tu ne modifies rien directement : "
    "si un changement est utile, propose-le avec l'outil proposer_modification (l'utilisateur validera dans l'app) ; pour le reste (changer ses jours, signaler une douleur), dis-lui quoi faire dans l'app."
)


def mcp_token(api_key: str) -> str:
    """Secret de l'adresse du connecteur, dérivé de la clé d'accès (rien à configurer sur le serveur)."""
    return hmac.new(api_key.encode(), b"run-coach-mcp", hashlib.sha256).hexdigest()[:32]


def convoc_token(api_key: str) -> str:
    """Secret de la porte « écriture seule » pour déposer une convocation d'arbitrage.
    Dérivé de la clé, mais DISTINCT du token MCP : il ne permet QUE de déposer une proposition
    d'arbitrage (ni lecture des données, ni écrasement de l'état). À donner à la tâche Gmail."""
    return hmac.new(api_key.encode(), b"run-coach-convoc", hashlib.sha256).hexdigest()[:32]


# ---------------------------------------------------------------- lecture des données

def _sessions(st: dict) -> list[dict]:
    return [s for w in (st.get("plan") or {}).get("weeks", []) for s in w.get("sessions", [])]


def _week_of(st: dict, d: str) -> dict | None:
    for w in (st.get("plan") or {}).get("weeks", []):
        start = date.fromisoformat(w["start"])
        if start <= date.fromisoformat(d) < start + timedelta(days=7):
            return w
    return None


JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
SPORTS = {"futsal": "futsal", "referee": "arbitrage"}


def _jour(d: str) -> str:
    return JOURS[date.fromisoformat(d).weekday()]


def _pace(sec: float | None) -> str | None:
    if not sec:
        return None
    sec = round(sec)
    return f"{sec // 60}'{sec % 60:02d}/km"


def _session_view(s: dict, e: dict | None) -> dict:
    e = e or {}
    out = {"date": s["date"], "jour": _jour(s["date"]), "titre": s.get("title"), "type": s.get("type"), "prevu_km": s.get("km"), "prevu_min": s.get("min")}
    if s.get("type") == "sport":
        out["sport"] = SPORTS.get(s.get("sport"), s.get("sport"))
    if s.get("alt"):
        out["ou_sport"] = SPORTS.get(s["alt"], s["alt"])
    if e.get("done"):
        out["statut"] = "remplacée par " + e["replacedBy"] if e.get("replacedBy") else "faite"
    elif e.get("skipped"):
        out["statut"] = "sautée"
    else:
        out["statut"] = "à faire"
    for k_in, k_out in (("feel", "ressenti"), ("actualKm", "km"), ("avgHr", "fc_moy"), ("maxHr", "fc_max"), ("calories", "calories"),
                        ("sportMin", "duree_sport_min"), ("note", "note")):
        if e.get(k_in) is not None:
            out[k_out] = e[k_in]
    if e.get("durationSec"):
        out["duree_min"] = round(e["durationSec"] / 60, 1)
    if e.get("paceSecPerKm"):
        out["allure"] = _pace(e["paceSecPerKm"])
    elif e.get("actualKm") and e.get("durationSec"):
        out["allure"] = _pace(e["durationSec"] / e["actualKm"])
    if e.get("pain"):
        out["douleur"] = e["pain"]
    a = e.get("analysis") or {}
    if a:
        out["analyse"] = {"verdict": a.get("verdict"), "details": a.get("details"), "ajustement": a.get("note")}
    return out


def tool_profil_et_plan(st: dict, args: dict, today: str) -> dict:
    plan = st.get("plan") or {}
    prof = plan.get("profile") or {}
    w = _week_of(st, today) or next((x for x in plan.get("weeks", []) if x["start"] > today), None)
    log = st.get("log") or {}
    upcoming = [s for s in _sessions(st) if s["date"] >= today and not s.get("optional") and not (log.get(s["id"]) or {}).get("done")][:4]
    paces = (w or {}).get("paces") or {}
    return {
        "objectif": plan.get("raceLabel"), "but": plan.get("goalText"), "mode": plan.get("mode"),
        "semaines": len(plan.get("weeks", [])), "debut": (plan.get("weeks") or [{}])[0].get("start"),
        "jours_course": [JOURS[d] for d in sorted(prof.get("days") or [])],
        "jour_sortie_longue": JOURS[prof["longRunDay"]] if prof.get("longRunDay") is not None else None,
        "sports_si_il_y_va": [{"jour": JOURS[x["day"]], "sport": SPORTS.get(x["kind"], x["kind"])} for x in sorted(prof.get("otherSports") or [], key=lambda x: x["day"])],
        "note_jours": "Un jour qui est à la fois jour de course et de sport = « course OU sport » (l'un ou l'autre, pas les deux).",
        "renforcement": prof.get("strength") is not False,
        "semaine_en_cours": w and {"numero": w["index"] + 1, "debut": w["start"], "phase": w.get("phase"), "allegee": w.get("recovery"),
                                   "volume_km": w.get("volumeKm"), "seances": [_session_view(s, log.get(s["id"])) for s in w["sessions"]]},
        "allures": {k: [_pace(v[0]), _pace(v[1])] for k, v in paces.items() if isinstance(v, list)},
        "prochaines_seances": [_session_view(s, None) for s in upcoming],
        "en_pause": st.get("pause"),
    }


def tool_seances_recentes(st: dict, args: dict, today: str) -> dict:
    days = max(1, min(90, int(args.get("jours") or 14)))
    since = (date.fromisoformat(today) - timedelta(days=days)).isoformat()
    log = st.get("log") or {}
    seances = [_session_view(s, log.get(s["id"])) for s in _sessions(st)
               if since <= s["date"] <= today and (log.get(s["id"]) or not s.get("optional"))]
    linked = {str(k) for k in (st.get("known") or {})}
    autres = [{"date": a.get("date"), "jour": _jour(a["date"]) if a.get("date") else None, "type": a.get("type"), "nom": a.get("name"), "km": a.get("distanceKm"),
               "duree_min": round((a.get("durationSec") or 0) / 60, 1), "fc_moy": a.get("avgHr"), "calories": a.get("calories"),
               "charge": a.get("trainingLoad"), "rattachee_au_plan": str(a.get("id")) in linked and (st.get("known") or {}).get(str(a.get("id"))) not in ("pre-plan", "sport", "free")}
              for a in (st.get("acts") or {}).values() if since <= (a.get("date") or "") <= today]
    return {"periode": [since, today], "seances_du_plan": seances, "activites_garmin": sorted(autres, key=lambda x: x["date"])}


def tool_bilan_mensuel(st: dict, args: dict, today: str) -> dict:
    month = str(args.get("mois") or today[:7])[:7]
    log = st.get("log") or {}
    acts = [a for a in (st.get("acts") or {}).values() if (a.get("date") or "").startswith(month)]
    garmin_ids = {str(a.get("id")) for a in acts}
    manuel = [_session_view(s, log[s["id"]]) for s in _sessions(st)
              if s["date"].startswith(month) and (log.get(s["id"]) or {}).get("done") and str((log[s["id"]]).get("garminId")) not in garmin_ids]
    run = [a for a in acts if "running" in (a.get("type") or "running")]
    planned = [s for s in _sessions(st) if s["date"].startswith(month) and s["date"] <= today and not s.get("optional") and s.get("type") != "strength"]
    return {
        "mois": month,
        "activites_garmin": len(acts), "km_course_garmin": round(sum(a.get("distanceKm") or 0 for a in run), 1),
        "minutes_garmin": round(sum((a.get("durationSec") or 0) for a in acts) / 60),
        "calories_garmin": sum(a.get("calories") or 0 for a in acts),
        "seances_notees_sans_montre": manuel,
        "regularite": {"prevues": len(planned), "faites": sum(1 for s in planned if (log.get(s["id"]) or {}).get("done"))},
        "detail_garmin": [{"date": a.get("date"), "type": a.get("type"), "km": a.get("distanceKm"), "min": round((a.get("durationSec") or 0) / 60),
                           "calories": a.get("calories"), "fc_moy": a.get("avgHr")} for a in sorted(acts, key=lambda x: x.get("date") or "")],
        "note": "Les arbitrages enregistrés en « course à pied » sur la montre apparaissent comme course : croiser avec le plan (jour d'arbitrage).",
    }


def tool_forme_et_charge(st: dict, args: dict, today: str, readiness: Callable[[str], dict] | None = None) -> dict:
    t = date.fromisoformat(today)
    RPE = {"easy": 4, "ok": 6, "hard": 8}
    acts = list((st.get("acts") or {}).values())
    log = st.get("log") or {}
    # Sports notés à la main (séances du plan + sports libres arbitrage/futsal/basket) → pseudo-activités
    # (méthode RPE de Foster, identique au client) pour que la charge colle à celle affichée dans l'app.
    for s in _sessions(st):
        e = log.get(s["id"]) or {}
        if e.get("done") and (e.get("sportMin") or 0) > 0 and e.get("source") != "garmin":
            acts.append({"date": s["date"], "durationSec": e["sportMin"] * 60, "rpe": RPE.get(e.get("feel"), 6)})
    for x in (st.get("extraSports") or []):
        if x.get("done") and (x.get("sportMin") or 0) > 0:
            acts.append({"date": x["date"], "durationSec": x["sportMin"] * 60, "rpe": RPE.get(x.get("feel"), 6)})
    for x in ((st.get("muscu") or {}).get("log") or []):
        if x.get("done") and (x.get("min") or 0) > 0:
            acts.append({"date": x["date"], "durationSec": x["min"] * 60, "rpe": RPE.get(x.get("feel"), 6)})

    def load(a):
        if a.get("rpe"):
            return round((a.get("durationSec") or 0) / 60 * a["rpe"] * 0.45)
        if a.get("trainingLoad"):
            return a["trainingLoad"]
        return round((a.get("durationSec") or 0) / 60 * 0.8)

    def total(days):
        lo = (t - timedelta(days=days)).isoformat()
        return sum(load(a) for a in acts if lo < (a.get("date") or "") <= today)

    acute, chronic = total(7), total(28) / 4
    out = {"charge_7j": acute, "charge_moyenne_hebdo_28j": round(chronic),
           "ratio_aigu_chronique": round(acute / chronic, 2) if chronic else None,
           "reperes": "0,8–1,3 zone optimale ; > 1,5 risque de blessure nettement accru (ratio fiable après ~2 semaines de données)",
           "profil_cardiaque": st.get("hr")}
    if readiness:
        try:
            out["forme_du_jour"] = readiness(today)
        except Exception:  # Garmin indisponible : on répond sans
            out["forme_du_jour"] = None
    return out


def tool_douleurs_et_ajustements(st: dict, args: dict, today: str) -> dict:
    log = st.get("log") or {}
    pains = [{"date": s["date"], "seance": s.get("title"), "douleur": log[s["id"]]["pain"]}
             for s in _sessions(st) if (log.get(s["id"]) or {}).get("pain")]
    adj = ((st.get("plan") or {}).get("adjustments") or [])[-10:]
    return {"douleurs_signalees": pains[-15:], "ajustements_du_plan": adj, "pause": st.get("pause")}


ACTIONS = {
    "deplacer": "Déplacer une séance à un autre jour de la même semaine",
    "alleger": "Alléger une séance (séance dure → footing ; footing → plus court)",
    "sauter": "Sauter une séance",
    "pause": "Mettre le plan en pause (maladie, blessure, vacances)",
}
MOTIFS = {"maladie": "illness", "blessure": "injury", "vacances": "holiday", "autre": "other"}


def tool_proposer_modification(st: dict, args: dict, today: str, store: Callable[[dict], dict] | None = None) -> dict:
    """Valide la proposition contre le plan, puis la dépose : l'utilisateur l'accepte ou la refuse dans l'app."""
    action = args.get("action")
    raison = str(args.get("raison") or "").strip()[:400]
    if action not in ACTIONS:
        raise ValueError(f"action inconnue : {action}")
    if not raison:
        raise ValueError("une raison est obligatoire (elle sera montrée à l'utilisateur)")
    prop: dict[str, Any] = {"action": action, "raison": raison}
    if action == "pause":
        jours = int(args.get("jours") or 0)
        if not 1 <= jours <= 30:
            raise ValueError("pause : entre 1 et 30 jours")
        prop.update(jours=jours, motif=MOTIFS.get(args.get("motif") or "autre", "other"))
    else:
        d = str(args.get("date") or "")
        log = st.get("log") or {}
        runs = [s for s in _sessions(st) if s["date"] == d and not s.get("optional") and s.get("type") not in ("strength", "race")
                and not (log.get(s["id"]) or {}).get("done") and not (log.get(s["id"]) or {}).get("skipped")]
        if d < today or not runs:
            raise ValueError(f"aucune course à venir non faite le {d} (utilise profil_et_plan pour voir les séances)")
        s = runs[0]
        prop.update(seance_id=s["id"], date=d, titre=s.get("title"))
        if action == "deplacer":
            nd = str(args.get("nouvelle_date") or "")
            w = _week_of(st, d)
            end = (date.fromisoformat(w["start"]) + timedelta(days=6)).isoformat() if w else d
            if not nd or nd < today or nd == d or not (w["start"] <= nd <= end):
                raise ValueError("deplacer : nouvelle_date doit être un autre jour à venir de la même semaine")
            prop["nouvelle_date"] = nd
    if store:
        prop = store(prop)
    return {"proposition": prop, "message": "Proposition déposée. L'utilisateur doit l'accepter dans l'app Run Coach (carte « ChatGPT propose »). "
            "L'app appliquera ses propres règles de sécurité. Dis-lui d'ouvrir l'app."}


def tool_propositions(st: dict, args: dict, today: str, listing: Callable[[], list] | None = None) -> dict:
    return {"propositions": (listing() if listing else [])[-10:]}


TOOLS: dict[str, tuple[Callable, dict]] = {
    "profil_et_plan": (tool_profil_et_plan, {
        "title": "Profil et plan en cours",
        "description": "Objectif, jours de course et de sport, semaine en cours (séances et statut), allures d'entraînement, prochaines séances.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}}),
    "seances_recentes": (tool_seances_recentes, {
        "title": "Séances récentes",
        "description": "Séances du plan sur les N derniers jours (statut, ressenti Facile/Correct/Dur, note écrite libre de l'utilisateur, km, durée, allure, cardio, calories, douleur, analyse) et activités Garmin (futsal, arbitrage, courses libres).",
        "inputSchema": {"type": "object", "properties": {"jours": {"type": "integer", "minimum": 1, "maximum": 90, "description": "Nombre de jours (14 par défaut)"}}, "additionalProperties": False}}),
    "bilan_mensuel": (tool_bilan_mensuel, {
        "title": "Bilan d'un mois",
        "description": "Totaux du mois (km, minutes, calories), régularité, détail des activités Garmin et séances notées sans montre.",
        "inputSchema": {"type": "object", "properties": {"mois": {"type": "string", "pattern": "^\\d{4}-\\d{2}$", "description": "Mois AAAA-MM (mois en cours par défaut)"}}, "additionalProperties": False}}),
    "forme_et_charge": (tool_forme_et_charge, {
        "title": "Forme et charge d'entraînement",
        "description": "Charge 7 jours vs moyenne 28 jours (ratio aigu/chronique), profil cardiaque, forme du jour Garmin (disponibilité, VFC, sommeil).",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}}),
    "proposer_modification": (tool_proposer_modification, {
        "title": "Proposer une modification du plan",
        "description": "Dépose une proposition (déplacer / alléger / sauter une séance, ou pause) que l'utilisateur acceptera ou refusera dans l'app. "
                       "Rien n'est modifié sans son accord. Toujours expliquer la raison. Les dates sont au format AAAA-MM-JJ.",
        "inputSchema": {"type": "object", "properties": {
            "action": {"type": "string", "enum": list(ACTIONS), "description": "; ".join(f"{k} = {v}" for k, v in ACTIONS.items())},
            "date": {"type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}$", "description": "Date de la séance concernée (sauf pause)"},
            "nouvelle_date": {"type": "string", "pattern": "^\\d{4}-\\d{2}-\\d{2}$", "description": "deplacer : nouveau jour (même semaine)"},
            "jours": {"type": "integer", "minimum": 1, "maximum": 30, "description": "pause : durée en jours"},
            "motif": {"type": "string", "enum": list(MOTIFS), "description": "pause : motif"},
            "raison": {"type": "string", "description": "Explication courte montrée à l'utilisateur"},
        }, "required": ["action", "raison"], "additionalProperties": False}}),
    "propositions": (tool_propositions, {
        "title": "Propositions déposées",
        "description": "Les dernières propositions et leur statut (en attente, appliquée, refusée).",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}}),
    "douleurs_et_ajustements": (tool_douleurs_et_ajustements, {
        "title": "Douleurs et ajustements",
        "description": "Douleurs signalées (zone, intensité) et derniers ajustements automatiques du plan (raisons).",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False}}),
}


def _tool_list() -> list[dict]:
    return [{"name": name, **meta, "annotations": {"readOnlyHint": name not in WRITE_TOOLS, "destructiveHint": False, "idempotentHint": False,
                                                   "openWorldHint": False, "title": meta["title"]}}
            for name, (_, meta) in TOOLS.items()]


WRITE_TOOLS = {"proposer_modification"}


def handle(message: Any, load_backup: Callable[[], tuple[str | None, dict | None]], readiness: Callable[[str], dict] | None,
           version: str, today: str | None = None, store: Callable[[dict], dict] | None = None,
           listing: Callable[[], list] | None = None) -> Any:
    """Traite un message (ou un lot) JSON-RPC. Renvoie None pour une notification (réponse HTTP 202)."""
    if isinstance(message, list):
        out = [r for r in (handle(m, load_backup, readiness, version, today, store, listing) for m in message) if r is not None]
        return out or None
    if not isinstance(message, dict) or message.get("jsonrpc") != "2.0":
        return {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "Requête invalide"}}
    mid, method, params = message.get("id"), message.get("method"), message.get("params") or {}
    if mid is None:  # notification (ex. notifications/initialized)
        return None

    def ok(result):
        return {"jsonrpc": "2.0", "id": mid, "result": result}

    if method == "initialize":
        asked = params.get("protocolVersion")
        return ok({"protocolVersion": asked if asked in PROTOCOL_VERSIONS else PROTOCOL_VERSIONS[0],
                   "capabilities": {"tools": {"listChanged": False}},
                   "serverInfo": {"name": "run-coach", "title": "Run Coach", "version": version},
                   "instructions": INSTRUCTIONS})
    if method == "ping":
        return ok({})
    if method == "tools/list":
        return ok({"tools": _tool_list()})
    if method == "tools/call":
        name = params.get("name")
        if name not in TOOLS:
            return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32602, "message": f"Outil inconnu : {name}"}}
        saved, st = load_backup()
        if st is None:
            return ok({"content": [{"type": "text", "text": "Aucune sauvegarde de l'app sur le serveur : ouvre Run Coach une fois (connecté au serveur)."}], "isError": True})
        d = today or date.today().isoformat()
        fn = TOOLS[name][0]
        try:
            args = params.get("arguments") or {}
            extra = {"forme_et_charge": readiness, "proposer_modification": store, "propositions": listing}
            data = fn(st, args, d, extra[name]) if name in extra else fn(st, args, d)
        except ValueError as exc:  # proposition invalide : explication pour que ChatGPT corrige
            return ok({"content": [{"type": "text", "text": f"Refusé : {exc}"}], "isError": True})
        except Exception as exc:  # données inattendues : erreur lisible plutôt qu'un plantage
            return ok({"content": [{"type": "text", "text": f"Erreur de lecture des données : {exc}"}], "isError": True})
        data = {"donnees_au": saved, "aujourd_hui": d, **data}
        return ok({"content": [{"type": "text", "text": json.dumps(data, ensure_ascii=False)}], "structuredContent": data, "isError": False})
    return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": f"Méthode non prise en charge : {method}"}}
