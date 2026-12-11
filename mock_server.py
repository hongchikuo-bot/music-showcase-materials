#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""本機測試用 mock(模擬 Apps Script 的 status/upload/meta)"""
import base64, json, os, re, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse, parse_qs

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_uploads")
os.makedirs(ROOT, exist_ok=True)
META_PATH = os.path.join(ROOT, "_meta.json")

MAX_IMAGE = 15 * 1024 * 1024
MAX_VIDEO = 25 * 1024 * 1024


def safe(s):
    return re.sub(r'[\\/:*?"<>|\n\r]', "_", str(s))[:120]


def load_meta():
    try:
        return json.load(open(META_PATH, encoding="utf-8"))
    except Exception:
        return {}


def save_meta(m):
    json.dump(m, open(META_PATH, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


class H(BaseHTTPRequestHandler):
    def _json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path not in ("/", "/index.html") or "action" not in q:
            p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "index.html")
            b = open(p, "rb").read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
            return
        if q.get("action", ["status"])[0] == "status":
            files = {}
            for d in sorted(os.listdir(ROOT)):
                fp = os.path.join(ROOT, d)
                if os.path.isdir(fp):
                    files[d] = [{"name": f, "size": os.path.getsize(os.path.join(fp, f)),
                                 "url": "", "id": d + "/" + f,
                                 "at": time.strftime("%Y-%m-%dT%H:%M:%S")}
                                for f in sorted(os.listdir(fp))]
            return self._json({"ok": True, "files": files, "metas": load_meta()})
        if q.get("action", [""])[0] == "ping":
            return self._json({"ok": True})
        self._json({"ok": False, "error": "unknown"}, 404)

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        try:
            body = json.loads(self.rfile.read(n).decode())
        except Exception:
            return self._json({"ok": False, "error": "bad json"}, 400)
        act = body.get("action")

        if act == "upload":
            perf = safe(body.get("performer", ""))
            slot = safe(body.get("slot", ""))
            fname = safe(body.get("filename", "file"))
            mime = body.get("mime", "")
            if not perf or not slot or not body.get("data"):
                return self._json({"ok": False, "error": "missing fields"}, 400)
            name_zh = (body.get("name_zh") or "").strip()
            if not name_zh:
                return self._json({"ok": False, "error": "missing chinese name"}, 400)
            m0 = load_meta(); m0.setdefault(perf, {})["name_zh"] = name_zh; save_meta(m0)
            try:
                data = base64.b64decode(body["data"])
            except Exception:
                return self._json({"ok": False, "error": "bad base64"}, 400)
            lim = MAX_VIDEO if mime.startswith("video/") else MAX_IMAGE
            if len(data) > lim:
                return self._json({"ok": False, "error": "too large", "limit": lim, "got": len(data)})
            d = os.path.join(ROOT, perf)
            os.makedirs(d, exist_ok=True)
            name = f"{slot}_{fname}"
            for f in os.listdir(d):          # 同欄位只留最新
                if f.startswith(slot + "_"):
                    os.remove(os.path.join(d, f))
            open(os.path.join(d, name), "wb").write(data)
            return self._json({"ok": True, "name": name, "size": len(data),
                               "at": time.strftime("%Y-%m-%dT%H:%M:%S")})

        if act == "meta":
            perf = body.get("performer", "")
            m = load_meta()
            m[perf] = {"name_en": body.get("name_en", ""), "name_zh": body.get("name_zh", ""),
                       "tagline_zh": body.get("tagline_zh", ""), "tagline_en": body.get("tagline_en", ""),
                       "consent": bool(body.get("consent")),
                       "at": time.strftime("%Y-%m-%dT%H:%M:%S")}
            save_meta(m)
            return self._json({"ok": True})

        if act == "delete":
            return self._json({"ok": True})   # mock 不實作

        self._json({"ok": False, "error": "unknown action"}, 404)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    import sys
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
    print(f"mock server on http://127.0.0.1:{port}  (uploads -> {ROOT})")
    HTTPServer(("127.0.0.1", port), H).serve_forever()
