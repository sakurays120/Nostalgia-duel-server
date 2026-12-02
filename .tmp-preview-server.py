import http.server
import json
import os
import pathlib

ROOT = pathlib.Path(".").resolve()
PREVIEW = ROOT / ".tmp-preview"


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/demo.html" or path == "/":
            body = (PREVIEW / "demo.html").read_bytes()
            self._send(body, "text/html; charset=utf-8")
            return
        if path == "/api/replays/goat/demo/playback":
            body = (PREVIEW / "playback.json").read_bytes()
            self._send(body, "application/json; charset=utf-8")
            return
        if path == "/duel/card-back.jpg":
            body = (PREVIEW / "card-back.jpg").read_bytes()
            self._send(body, "image/jpeg")
            return
        if path.startswith("/cards/card_img_full/goat/"):
            name = os.path.basename(path)
            f = ROOT / "cards" / "card_img_full" / "goat" / name
            if f.is_file():
                self._send(f.read_bytes(), "image/webp")
                return
            self.send_error(404)
            return
        if path.startswith("/api/cards/goat/") and path.endswith("/image"):
            parts = path.strip("/").split("/")
            code = parts[3] if len(parts) > 3 else ""
            try:
                code8 = str(int(code)).zfill(8)
            except ValueError:
                code8 = code
            data_file = ROOT / "cards" / "cards_data" / "goat" / (code8 + ".json")
            img_file = ROOT / "cards" / "card_img_full" / "goat" / (code8 + ".webp")
            if data_file.is_file():
                card = json.loads(data_file.read_text(encoding="utf-8"))
                payload = {"success": True, "data": {
                    "card": card,
                    "image": ("/cards/card_img_full/goat/" + code8 + ".webp") if img_file.is_file() else None,
                }}
                self._send(json.dumps(payload, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")
                return
            self.send_error(404)
            return
        if path.startswith("/cards/cards_data/goat/"):
            name = os.path.basename(path)
            f = ROOT / "cards" / "cards_data" / "goat" / name
            if f.is_file():
                self._send(f.read_bytes(), "application/json; charset=utf-8")
                return
            self.send_error(404)
            return
        self.send_error(404)

    def _send(self, body, ctype):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


http.server.ThreadingHTTPServer(("127.0.0.1", 8790), Handler).serve_forever()
