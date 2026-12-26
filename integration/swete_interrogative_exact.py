'''Exact reversible post-v0.3.77 print and occurrence follow-up. Held cases excluded.'''
import json
from pathlib import Path
from swete_followup_exact import need, transform
EXPECTED = {'lxx/swete/1Chr/26/21', 'lxx/swete/2Chr/22/8', 'lxx/swete/Gen/18/9', 'lxx/swete/2Chr/22/9', 'lxx/swete/Joel/2/17', 'lxx/swete/Mic/7/10', 'lxx/swete/2Kgs/10/15', 'lxx/swete/2Chr/19/2', 'lxx/swete/1Kgs/10/24', 'lxx/swete/1Kgs/9/26', 'lxx/swete/2Chr/22/7', 'lxx/swete/Lam/2/12'}
def load():
 spec=json.loads(Path(__file__).with_name('swete-interrogative-exact.json').read_bytes())
 need(spec['schema']==1 and spec['predecessor']=='17fe352a0a018c74e0b2c63460dad4cc4154673a','wrong review predecessor')
 need(set(spec['records'])==EXPECTED and not set(spec['held'])&EXPECTED,'wrong accepted scope')
 for ref,r in spec['records'].items():
  need(ref==r['native_id'] and ref.startswith('lxx/swete/') and r['before_sha256']!=r['after_sha256'] and r['evidence'],ref)
  seen=set()
  for e in r['changes']:
   p=e['path'];need(p and tuple(p) not in seen and e['before']!=e['after'],(ref,p));seen.add(tuple(p))
   if r['kind']=='metadata-with-note':
    need(p[0]=='notes' or (p[0]=='source_tokens' and p[-1] in ('morphology','lemma_id')),(ref,'metadata scope',p))
   else:
    need(r['kind']=='print-verified' and p[0] in ('source_text','source_tokens','layers','notes','edges','accounting'),(ref,p))
 return spec['records']
