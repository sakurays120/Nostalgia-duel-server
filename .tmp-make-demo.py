import json, os, pathlib, sys

ROOT = pathlib.Path(".").resolve()
OUT = ROOT / ".tmp-preview"
OUT.mkdir(exist_ok=True)

DECK, HAND, MZONE, SZONE, GRAVE, REMOVED, EXTRA, FIELD = 1, 2, 4, 8, 16, 32, 64, 128

def mv(code, fc, fl, fs, tc, tl, ts, pos=1):
    return {
        "msgType": "YGOProMsgMove",
        "code": code,
        "previous": {"controller": fc, "location": fl, "sequence": fs},
        "current": {"controller": tc, "location": tl, "sequence": ts, "position": pos},
    }

msgs = [
    {"msgType": "YGOProMsgStart", "startLp0": 8000, "startLp1": 8000,
     "player0": {"deckCount": 35, "extraCount": 1}, "player1": {"deckCount": 35, "extraCount": 0}},
    {"msgType": "YGOProMsgNewTurn", "player": 0},
    {"msgType": "YGOProMsgDraw", "player": 0, "count": 5},
]
# my hand (player 0)
my_hand = [32864, 102380, 218704, 126218, 242146]
for i, c in enumerate(my_hand):
    msgs.append(mv(c, 0, DECK, 0, 0, HAND, i))
# my field
for i, c in enumerate([32864, 102380]):
    msgs.append(mv(c, 0, DECK, 0, 0, MZONE, i, 1))
msgs.append(mv(5405694, 0, DECK, 0, 0, MZONE, 2, 4))       # ritual, face-up defence
for i, c in enumerate([126218, 296499]):
    msgs.append(mv(c, 0, DECK, 0, 0, SZONE, i, 8))          # set
msgs.append(mv(242146, 0, DECK, 0, 0, FIELD, 0, 4))         # field spell
msgs.append(mv(1412158, 0, DECK, 0, 0, EXTRA, 0, 1))        # extra deck
for c in [62121, 3510565]:
    msgs.append(mv(c, 0, DECK, 0, 0, GRAVE, 0, 1))

msgs += [
    {"msgType": "YGOProMsgNewTurn", "player": 1},
    {"msgType": "YGOProMsgDraw", "player": 1, "count": 7},
]
opp_hand = [32864, 62121, 102380, 126218, 242146, 296499, 1412158]
for i, c in enumerate(opp_hand):
    msgs.append(mv(c, 1, DECK, 0, 1, HAND, i))
msgs.append(mv(102380, 1, DECK, 0, 1, MZONE, 0, 1))
msgs.append(mv(62121, 1, DECK, 0, 1, MZONE, 1, 4))
msgs.append(mv(126218, 1, DECK, 0, 1, SZONE, 0, 8))
msgs.append(mv(295517, 1, DECK, 0, 1, FIELD, 0, 4))
for c in [32864, 62121, 102380]:
    msgs.append(mv(c, 1, DECK, 0, 1, GRAVE, 0, 1))
msgs.append({"msgType": "YGOProMsgNewPhase", "phase": 4})

card_names = {}
for f in os.listdir(ROOT / "cards/cards_data/goat"):
    if not f.endswith(".json"):
        continue
    try:
        d = json.load(open(ROOT / "cards/cards_data/goat" / f, encoding="utf-8"))
    except Exception:
        continue
    if d.get("code"):
        card_names[str(d["code"])] = d.get("name") or ""

playback = {
    "playerNames": ["Yami Yugi", "Roland"],
    "startLp": 8000,
    "startHand": 5,
    "drawCount": 1,
    "messages": msgs,
    "cardNames": card_names,
    "truncated": False,
    "startedAt": "2026-12-02T16:30:00.000Z",
}
(OUT / "playback.json").write_text(json.dumps({"success": True, "data": playback}, ensure_ascii=False), encoding="utf-8")

# render the play page
sys.path.insert(0, str(ROOT / "dist"))
from dist.src.http_server.controllers.ReplayPlayPageController import renderReplayPlayPage  # type: ignore

html = renderReplayPlayPage("goat", "demo", [])
(OUT / "demo.html").write_text(html, encoding="utf-8")
print("demo files written:", len(html), "bytes html;", len(msgs), "messages")
