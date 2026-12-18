import sys,os,gzip,functools,io
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
root=Path(sys.argv[1]).resolve();os.chdir(root)
@functools.lru_cache(maxsize=96)
def compress(p,mtime):return gzip.compress(Path(p).read_bytes(),compresslevel=3,mtime=0)
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
 def send_head(self):
  path=self.translate_path(self.path)
  if os.path.isdir(path):path=os.path.join(path,'index.html')
  if os.path.isfile(path) and path.endswith(('.mjs','.js','.html','.json','.css')) and 'gzip' in (self.headers.get('Accept-Encoding') or ''):
   content=compress(path,Path(path).stat().st_mtime_ns)
   self.send_response(200);self.send_header('Content-Type',self.guess_type(path));self.send_header('Content-Encoding','gzip');self.send_header('Content-Length',str(len(content)));self.send_header('Vary','Accept-Encoding');self.end_headers()
   return io.BytesIO(content)
  return super().send_head()
 def end_headers(self):
  self.send_header('Cache-Control','no-cache' if self.path.startswith('/ot/sw.js') else 'public,max-age=600')
  super().end_headers()
server=ThreadingHTTPServer(('127.0.0.1',int(sys.argv[2])),H); print(server.server_address,flush=True);server.serve_forever()
