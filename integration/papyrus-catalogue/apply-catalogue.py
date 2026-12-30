#!/usr/bin/env python3
"""Apply independently to a candidate integration/index.html; preserves all other source.
Usage: python apply-catalogue.py path/to/integration/index.html [--admitted P52,P66] [--exclude P130,P135]
Use --admitted ONLY for witness text published after independent acceptance.
"""
import argparse,json,re
from pathlib import Path
P=Path(__file__).resolve().parent
ap=argparse.ArgumentParser();ap.add_argument('index',type=Path);ap.add_argument('--admitted',default='');ap.add_argument('--exclude',default='');args=ap.parse_args()
admitted=set(args.admitted.split(','))-{''}
all_data=json.loads((P/'papyrus-catalogue.json').read_text())
excluded=set(args.exclude.split(','))-{''}
assert excluded <= {r['ga'] for r in all_data if r['textStatus']=='provenance-hold'},excluded
assert not (admitted & excluded)
data=[r for r in all_data if r['ga'] not in excluded]
assert admitted <= {r['ga'] for r in data if r['textStatus']!='provenance-hold'},admitted
text=args.index.read_text()
start=text.index('(function biblicalManuscripts(){')
end=text.index('\n})();',start)+len('\n})();')
part=text[start:end]
entry_start=part.index('const entries=')+len('const entries=')
existing,length=json.JSONDecoder().raw_decode(part[entry_start:])
assert isinstance(existing,list) and len({x['id'] for x in existing})==len(existing)
catalog={x['id']:x for x in data}
oldids={x['id'] for x in existing}
assert not oldids.intersection(x['id'] for x in all_data if x['ga'] in excluded), 'Cannot remove a pre-existing historical chart entry'
def merge(x):
 if x['id'] not in catalog:return x
 y=catalog[x['id']].copy()
 # Preserve previously documented substantive historical profiles and date debates.
 y.update({k:x[k] for k in ['name','date','start','end','approx','significance','relationship','provenance']})
 y['extent']=x['extent']+' '+catalog[x['id']]['extent']
 y['holding']=x['holding']+'; shelfmarks: '+catalog[x['id']]['short'].split(' · ',1)[1]
 y['sources']=list({a['url']:a for a in catalog[x['id']]['sources']+x['sources']}.values())
 y['relationship'] += ' Passage links open the native Greek NT comparator; a manuscript transcription must be separately admitted.'
 return y
out=[merge(x) for x in existing]+[x for x in data if x['id'] not in oldids]
for x in out:
 if not x.get('papyrus'):continue
 if x['ga']=='P64':
  x['name']='P64 / P67 · Greek NT papyrus';x['short']='P64 / P67 · '+x['short'].split(' · ',1)[1]
  x['provenance']+=' P64 and P67 are two registered designations for fragments generally assigned to one codex; CNTR combines them under P64.'
 # Do not infer publication from a catalogue record or candidate source references.
 if x['ga'] in admitted:
  x['textStatus']='text-admitted'
  x['availability']={'type':'text','detail':'Independently source-reviewed witness text admitted in DirectBible. The passage markers identify available manuscript spans. No photographs are bundled by this catalogue; external archive links are provided.'}
 # Keep compact root HTML: native IDs in source JSON remain audit evidence.
 for v in x['verses']:
  v.pop('nativeIds',None);v.pop('survivingReferenceCount',None)
assert len(out)==len(oldids|set(catalog))
part=part[:entry_start]+json.dumps(out,ensure_ascii=False,separators=(',',':'))+part[entry_start+length:]
def rep(a,b,c=1):
 global part
 assert part.count(a)==c,(a,part.count(a),c)
 part=part.replace(a,b)
rep('<label>Image / text availability<select id="bm-availability"', '<label>Manuscript type<select id="bm-type" aria-label="Manuscript type"><option value="all">All manuscripts</option><option value="papyrus">NT papyri</option><option value="other">Other manuscripts</option></select></label><label>Image / text availability<select id="bm-availability"')
rep('placeholder="Name, shelfmark or institution"', 'placeholder="Name, date, book or shelfmark"')
rep("&&(!q||[m.name,m.short,m.holding,m.language,m.provenance,m.extent].join(' ').normalize('NFKC').toLowerCase().includes(q))", "&&($('type').value==='all'||($('type').value==='papyrus'&&m.papyrus)||($('type').value==='other'&&!m.papyrus))&&(!q||[m.name,m.short,m.date,m.holding,m.language,m.provenance,m.extent,...(m.verses||[]).map(v=>v.label)].join(' ').normalize('NFKC').toLowerCase().includes(q))")
rep("$('tradition').value='all';$('availability').value='all';$('search').value='';", "$('tradition').value='all';$('availability').value='all';$('type').value='all';$('search').value='';",3)
rep("$('tradition').onchange=onFilter;", "$('type').onchange=onFilter;$('tradition').onchange=onFilter;")
rep("const m=entries.find(x=>x.id===id);if(m)choose(m,true)", "const m=entries.find(x=>x.id===(id==='p67'?'p64':id));if(m)choose(m,true)")
rep("card.append(make('h3','Read related Scripture'));", "card.append(make('h3',m.papyrus?'Read indexed verse locations':'Read related Scripture'));")
rep("card.append(make('small','A passage link opens the reader’s available text, not necessarily this manuscript.'))", "card.append(make('small',m.papyrus?'Locations have identifiable surviving letters in the pinned electronic source; they are not necessarily whole verses. Links open the native comparator, not necessarily manuscript text.':'A passage link opens the reader’s available text, not necessarily this manuscript.'))")
rep("badges.append(make('span',availability[m.availability.type],'bm-badge'));", "if(m.papyrus)badges.append(make('span',m.textStatus==='text-admitted'?'Witness text available':m.textStatus==='provenance-hold'?'Text admission on hold':'Catalogue only','bm-badge'));badges.append(make('span',availability[m.availability.type],'bm-badge'));")
new=text[:start]+part+text[end:]
assert 'P52' in new and 'P141' in new
args.index.write_text(new)
print(f'Preserved {len(existing)} prior entries; merged {len(data)} papyrus records, {len(out)} total; {len(admitted)} admitted; {len(excluded)} provenance-hold records excluded.')
