"""Small, deliberately falsifiable calibration; not pronunciation certification."""
import hashlib
import json
import subprocess
import tempfile
import unicodedata
from pathlib import Path
from urllib.parse import quote

import numpy as np
import requests
import torch
from huggingface_hub import model_info
from transformers import Wav2Vec2Processor, Wav2Vec2ForCTC

# Human speech, documented as native Standard Modern Greek by the uploader.
# Sarri.greek, 18 Aug 2018, CC BY-SA 4.0. Download for analysis only;
# no source audio or modified audio in the resulting artifact.
refs = [
    ("holy-short", "άγιος", "EL-άγιος a-jos.ogg", ["a ʝ o s"]),
    ("holy-long", "άγιος", "EL-άγιος a-ji-os.ogg", ["a ʝ i o s"]),
    ("holy-genitive", "αγίας", "EL-αγίας.ogg", ["a ʝ i a s"]),
    ("holy-plural", "άγιες", "EL-άγιες a-ji-es.ogg", ["a ʝ i e s"]),
]
# Different accepted variants of the same word must not be treated as errors.
expected = {
    "άγιος": ["a ʝ o s", "a ʝ i o s"],
    "αγίας": ["a ʝ i a s"],
    "άγιες": ["a ʝ i e s", "a ʝ e s"],
}
model_id = "facebook/wav2vec2-lv-60-espeak-cv-ft"
THRESHOLD = 0.15  # predeclared; not tuned using these results
torch.set_num_threads(2)

def chars(s):
    # Segmental comparison only. Stress and word boundary markers are ignored.
    # No substitution of one consonant/vowel for another to improve the score.
    return list("".join(c for c in unicodedata.normalize("NFC",s)
                        if not c.isspace() and c not in "ˈˌ.‖|"))

def distance(a,b):
    prev = list(range(len(b)+1))
    for i,x in enumerate(a,1):
        cur = [i]
        for j,y in enumerate(b,1):
            cur.append(min(cur[-1]+1,prev[j]+1,prev[j-1]+(x!=y)))
        prev = cur
    return prev[-1]

def compare(pred, word):
    return min(distance(chars(pred),chars(e))/max(1,len(chars(e)))
               for e in expected[word])

assert distance(list("abc"),list("adc"))==1
assert compare("a ʝ i o s","άγιος")==0
assert compare("a ʝ i a s","άγιες")>THRESHOLD
assert compare("a ʝ o s a ʝ o s","άγιος")>THRESHOLD

out=Path("pronunciation-calibration")
out.mkdir(exist_ok=True)
revision=model_info(model_id).sha
processor=Wav2Vec2Processor.from_pretrained(model_id, revision=revision)
model=Wav2Vec2ForCTC.from_pretrained(model_id, revision=revision).eval()

def decode(audio):
    inputs=processor(audio,sampling_rate=16000,return_tensors="pt").input_values
    with torch.inference_mode():
        ids=model(inputs).logits.argmax(dim=-1)
    return processor.batch_decode(ids)[0]

def download_audio(filename, folder):
    name=filename.replace(" ","_")
    h=hashlib.md5(name.encode("utf-8")).hexdigest()
    url=f"https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{quote(name)}"
    page="https://commons.wikimedia.org/wiki/File:"+quote(name)
    r=requests.get(url,headers={"User-Agent":"DGTBible pronunciation research/0.1 (https://github.com/darethehair/DGTBible)"},timeout=90)
    r.raise_for_status()
    path=folder/name
    path.write_bytes(r.content)
    raw=subprocess.check_output(["ffmpeg","-v","error","-i",str(path),"-f","f32le","-ac","1","-ar","16000","-"])
    audio=np.frombuffer(raw,dtype="<f4").copy()
    if not audio.size or not np.isfinite(audio).all() or np.max(np.abs(audio))<1e-5:
        raise ValueError("Invalid human recording "+filename)
    return audio,page,hashlib.sha256(r.content).hexdigest()

rows=[]
sources=[]
def record(kind,ref,word,pred,should_accept):
    score=compare(pred,word)
    accepted=score<=THRESHOLD
    r=dict(kind=kind,reference=ref,target=word,recognized=pred,
           normalized_edit_distance=round(score,4),accepted=accepted,
           expected_accept=should_accept,correct_decision=accepted==should_accept)
    rows.append(r)
    print(json.dumps(r,ensure_ascii=False),flush=True)

with tempfile.TemporaryDirectory() as tmp:
    for ref,word,filename,documented in refs:
        audio,page,sha=download_audio(filename,Path(tmp))
        sources.append(dict(ref=ref,word=word,source=page,sha256=sha,
                            author="Sarri.greek",license="CC BY-SA 4.0",
                            license_url="https://creativecommons.org/licenses/by-sa/4.0/",
                            documented_phones=documented))
        pred=decode(audio)
        record("human-correct",ref,word,pred,True)
        # Wrong labels are deliberately similar inflections. No transcript is
        # supplied to the recognizer: only the waveform.
        for wrong in expected:
            if wrong!=word:
                record("wrong-word",ref,wrong,pred,False)
        repeated=np.concatenate([audio,np.zeros(2400,dtype=np.float32),audio])
        record("repeated-word",ref,word,decode(repeated),False)
    record("silence","none","άγιος",decode(np.zeros(16000,dtype=np.float32)),False)

metrics={}
for kind in sorted(set(r["kind"] for r in rows)):
    subset=[r for r in rows if r["kind"]==kind]
    metrics[kind]={"correct":sum(r["correct_decision"] for r in subset),"total":len(subset)}
passed=all(r["correct_decision"] for r in rows)
report=dict(scope="Modern Greek segmental recognition only; 4 native recordings, one speaker, 3 closely related word forms. Not an ancient pronunciation benchmark.",
            model=model_id,revision=revision,threshold=THRESHOLD,metrics=metrics,
            preliminary_gate_passed=passed,sources=sources,rows=rows,
            limitations=["No stress scoring","No Hebrew or Aramaic","No synthetic audio judged yet","Control rows share recordings, so not independent observations","Passing this narrow probe cannot justify production acceptance"])
(out/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
lines=["# Greek pronunciation recognizer calibration","",
       "Preliminary gate: "+("PASS (narrow probe only)" if passed else "FAIL — do not trust this evaluator as a pronunciation gate"),
       "",report["scope"],"",f"Model revision: {revision}",f"Fixed maximum normalized segmental edit distance: {THRESHOLD}","",
       "| Control | Correct decisions | Total |","|---|---:|---:|"]
lines += [f"| {k} | {m['correct']} | {m['total']} |" for k,m in metrics.items()]
lines += ["","| Control | Reference | Expected word | Recognized sounds | Distance | Decision |","|---|---|---|---|---:|---|"]
for r in rows:
    pred=r["recognized"].replace("|","\\|")
    lines.append(f"| {r['kind']} | {r['reference']} | {r['target']} | {pred} | {r['normalized_edit_distance']} | {'correct' if r['correct_decision'] else 'WRONG'} |")
lines+=["","## Reference sources"]+[f"- [{s['ref']}]({s['source']}) — Sarri.greek, CC BY-SA 4.0; no audio redistributed." for s in sources]+["","## Limitations"]+["- "+x for x in report["limitations"]]
(out/"report.md").write_text("\n".join(lines)+"\n",encoding="utf-8")
print(json.dumps({"metrics":metrics,"preliminary_gate_passed":passed}),flush=True)
# A negative research result is a valid completed experiment, not a CI error.
