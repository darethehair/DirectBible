#!/usr/bin/env python3
"""Render the deliberately restricted canonical Markdown into the offline shell.
Run --check before candidate verification; no additional dependencies.
"""
import argparse
import hashlib
import html
import re
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
canonical = root / 'docs/TRANSLATION-METHODOLOGY.md'
shell = root / 'integration/index.html'
start = '<!-- BEGIN GENERATED TRANSLATION METHODOLOGY -->'
end = '<!-- END GENERATED TRANSLATION METHODOLOGY -->'
link = re.compile(r'\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`')

def href(url):
    parts = urlsplit(url)
    if parts.scheme == 'https' and parts.netloc:
        live = 'https://darethehair.github.io/DirectBible/'
        if url.startswith(live+'#'):
            return url[len(live):]
        return url
    if parts.scheme or parts.netloc or url.startswith('/'):
        raise ValueError('Unsupported methodology URL: '+url)
    dest = (canonical.parent / url).resolve()
    rel = dest.relative_to(root).as_posix()
    return 'https://github.com/darethehair/DirectBible/blob/main/'+rel

def inline(s):
    out=[]; at=0
    for match in link.finditer(s):
        out.append(html.escape(s[at:match.start()]))
        label,url,bold,code=match.groups()
        if label is not None:
            target=href(url)
            ext='' if target.startswith('#') else ' target="_blank" rel="noopener noreferrer"'
            out.append('<a href="'+html.escape(target,quote=True)+'"'+ext+'>'+html.escape(label)+'</a>')
        elif bold is not None: out.append('<strong>'+html.escape(bold)+'</strong>')
        else: out.append('<code>'+html.escape(code)+'</code>')
        at=match.end()
    out.append(html.escape(s[at:]))
    return ''.join(out)

def render(raw):
    source=raw.decode('utf-8')
    output=[]; in_list=False
    for item in source.splitlines():
        if item.startswith('- '):
            if not in_list: output.append('<ul>'); in_list=True
            output.append('<li>'+inline(item[2:])+'</li>'); continue
        if in_list: output.append('</ul>'); in_list=False
        if not item.strip(): continue
        if item.startswith('# '): output.append('<h1 id="db-methodology-title" tabindex="-1">'+inline(item[2:])+'</h1>')
        elif item.startswith('## '): output.append('<h2>'+inline(item[3:])+'</h2>')
        elif item.startswith('#') or item.startswith('  '): raise ValueError('Unsupported block notation: '+item)
        else: output.append('<p>'+inline(item)+'</p>')
    if in_list: output.append('</ul>')
    return '\n'+start+'\n<article data-methodology-sha256="'+hashlib.sha256(raw).hexdigest()+'">\n'+'\n'.join(output)+'\n</article>\n'+end+'\n'

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
    text=shell.read_text(); pattern=re.compile(r'\n'+re.escape(start)+r'.*?'+re.escape(end)+r'\n',re.S)
    if len(pattern.findall(text))!=1: raise SystemExit('Missing or repeated methodology markers')
    expected=pattern.sub(lambda _:render(canonical.read_bytes()), text,count=1)
    if args.check:
        if expected!=text: raise SystemExit('Methodology view differs from canonical source; regenerate.')
        print('Canonical methodology and offline view match.')
    else: shell.write_text(expected)
