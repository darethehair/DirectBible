#!/usr/bin/env python3
"""Bind a private ephemeral loopback port, then advertise the actual URL."""
import argparse
import functools
import http.server
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("directory", type=Path)
p.add_argument("url_file", type=Path)
a = p.parse_args()
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(a.directory.resolve()))
with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
    a.url_file.write_text(f"http://127.0.0.1:{server.server_port}/")
    server.serve_forever()
