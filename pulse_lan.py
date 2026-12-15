"""Serve only Pulse's public app files on the Mac's private LAN."""
import ipaddress
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import threading
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
FILES = {"index.html", "audio.js", "icons.js", "app.js", "style.css",
         "assets/inter.woff2", "assets/mono.woff2"}
PORT = 8123


class AppHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        name = urlsplit(self.path).path.removeprefix("/") or "index.html"
        if name not in FILES or not (ROOT / name).resolve().is_relative_to(ROOT):
            self.send_error(404)
            return None
        self.path = "/" + name
        return super().send_head()


if __name__ == "__main__":
    route = subprocess.check_output(["/sbin/route", "-n", "get", "default"], text=True)
    interface = next(line.split()[-1] for line in route.splitlines() if "interface:" in line)
    host = subprocess.check_output(["/usr/sbin/ipconfig", "getifaddr", interface], text=True).strip()
    if not ipaddress.ip_address(host).is_private:
        raise SystemExit("Connect to a private network first.")
    with ThreadingHTTPServer((host, PORT), AppHandler) as server:
        try:
            local = ThreadingHTTPServer(("127.0.0.1", PORT), AppHandler)
        except OSError:
            print("Desktop port already in use. Keeping the existing desktop server.")
        else:
            threading.Thread(target=local.serve_forever, daemon=True).start()
        print(f"Open http://{host}:{PORT}/ on your iPad on the same network.")
        print("Close this window or press Control-C to stop sharing Pulse.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
