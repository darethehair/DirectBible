"""Quality gate: native PocketTTS, not a browser integration."""
import html
import json
import time
from pathlib import Path
import numpy as np
import torch
from scipy.io.wavfile import write
from pocket_tts import TTSModel
from huggingface_hub import model_info

repo = "myned-ai/pocket-tts-greek"
rev = model_info(repo).sha
base = f"hf://{repo}/"
out = Path("pocket-greek-samples")
out.mkdir(exist_ok=True)
torch.set_num_threads(2)
model = TTSModel.load_model(config=base + "greek.yaml@" + rev)
words = [
    ("logos", "λόγος", "λόγος"),
    ("theos", "θεός", "θεός"),
    ("agape", "ἀγάπη", "αγάπη"),
    ("jesus", "Ἰησοῦς", "Ιησούς"),
    ("made", "ἐποίησεν", "εποίησεν"),
    ("beginning", "ἀρχῇ", "αρχή"),
    ("spirit", "πνεῦμα", "πνεύμα"),
]
rows = []
records = []
for speaker in ("eleni", "kostas"):
    voice = model.get_state_for_audio_prompt(base + f"voices/{speaker}.wav@" + rev)
    for slug, original, modern in words:
        for variant, text in (("polytonic", original), ("monotonic", modern)) if original != modern else (("unchanged", original),):
            name = f"{slug}-{speaker}-{variant}.wav"
            torch.manual_seed(42)
            started = time.monotonic()
            try:
                audio = model.generate_audio(voice, text + ".").detach().cpu().numpy().reshape(-1)
                if not audio.size or not np.isfinite(audio).all() or np.max(np.abs(audio)) < 1e-5:
                    raise ValueError("Empty, silent or nonfinite audio")
                seconds = len(audio) / model.sample_rate
                write(out / name, model.sample_rate, (np.clip(audio, -1, 1) * 32767).astype(np.int16))
                record = dict(word=original, input=text+".", voice=speaker, variant=variant, file=name, seconds=round(seconds,3), generation_seconds=round(time.monotonic()-started,3))
                cell = f'<audio controls preload="none" src="{name}"></audio><small>{seconds:.2f} s</small>'
            except Exception as exc:
                record = dict(word=original, input=text+".", voice=speaker, variant=variant, error=str(exc))
                cell = html.escape(str(exc))
            records.append(record)
            print(json.dumps(record, ensure_ascii=False), flush=True)
            rows.append(f"<tr><td>{html.escape(original)}</td><td>{html.escape(text)}</td><td>{speaker}</td><td>{variant}</td><td>{cell}</td></tr>")
(out / "results.json").write_text(json.dumps(dict(model=repo,revision=rev,records=records), ensure_ascii=False, indent=2))
(out / "index.html").write_text("""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>DGTBible Greek PocketTTS listening test</title><style>body{font:16px/1.5 system-ui;max-width:900px;margin:30px auto;padding:0 12px;color:#eee;background:#172126}a{color:#e5c477}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:10px 6px;border-bottom:1px solid #46545a}audio{width:min(240px,40vw);height:40px}small{display:block}</style><h1>Greek PocketTTS · listening test</h1><p>Isolated biblical words, two native Greek voices, original vs monotonic spelling. The period is a sentence termination cue, not an additional spoken word. These are generated samples for voice evaluation only, not a final pronunciation library or historically verified Koine.</p><table><thead><tr><th>Biblical word</th><th>Input</th><th>Voice</th><th>Variant</th><th>Audio</th></tr></thead><tbody>""" + "".join(rows) + """</tbody></table><p>Model: <a href="https://huggingface.co/myned-ai/pocket-tts-greek">Myned AI Greek Pocket TTS</a>, based on Kyutai Pocket TTS, weights CC BY 4.0. Voices from Mozilla Common Voice (CC0). Revision: """ + html.escape(rev) + "</p>", encoding="utf-8")
if not any("file" in r for r in records):
    raise SystemExit("No usable recordings generated")
