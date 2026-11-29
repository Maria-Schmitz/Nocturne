"""Servidor local do Nocturne II. Requer apenas Python 3."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

folder = Path(__file__).resolve().parent
address = ("127.0.0.1", 8840)
url = f"http://{address[0]}:{address[1]}/"
handler = partial(SimpleHTTPRequestHandler, directory=str(folder))
try:
    server = ThreadingHTTPServer(address, handler)
except OSError as exc:
    print(f"A porta 8840 está indisponível. Se o jogo já estiver aberto, acesse {url}")
    raise SystemExit(str(exc))

with server:
    print(f"Nocturne II está em {url}\nDeixe esta janela aberta. Para sair, pressione Ctrl+C.")
    webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
