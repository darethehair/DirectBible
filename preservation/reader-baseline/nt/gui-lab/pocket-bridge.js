// Appended to the shared Vite entry. All synthesis and voice handling belongs
// to the streaming lab. Reader playback consumes its frames one verse at a time.
if (document.getElementById('pocketHost')?.shadowRoot) {
  const choice = 'dgt-lab-english-voice';
  const remember = () => localStorage.setItem(choice,$('voice').value);
  $('voice').addEventListener('change',remember);
  const load = $('load').onclick;
  $('load').onclick = async () => {
    await load();
    if (!engine) return;
    const previous = localStorage.getItem(choice);
    if (engine.voices.includes(previous)) $('voice').value=previous;
    if (previous==='personal') {
      const placeholder=new Option('Restore personal voice or choose a voice','');
      placeholder.disabled=true;
      $('voice').add(placeholder,0);
      $('voice').value='';
      voiceStatus('Use saved voice to restore your personal narrator.');
      $('record').closest('details').open=true;
    }
  };
  const forget = $('forget').onclick;
  $('forget').onclick = async () => {
    await forget();
    if (!cloned) {
      localStorage.removeItem(choice);
      if (engine&&!$('voice').value) $('voice').value=engine.defaultVoice;
    }
  };
  new MutationObserver(()=>{
    if (cloned && $('voice').value==='personal') remember();
  }).observe($('voiceStatus'),{childList:true});
  window.pocketEngine = {
    async ready(report,valid) {
      if (busy||recording) throw Error('Finish voice setup first.');
      if (!engine) {
        await preflight();
        if (!valid()) return;
        if (risk.level==='unsupported'||risk.level==='high')
          throw Error('Open Voice settings to review device compatibility before loading.');
        const watcher = new MutationObserver(()=>report($('status').textContent));
        watcher.observe($('status'),{childList:true});
        try {await $('load').onclick();} finally {watcher.disconnect();}
        if (!engine) throw Error($('status').textContent);
      }
      if (!$('voice').value || (localStorage.getItem(choice)==='personal'&&!cloned))
        throw Error('Open Voice settings and restore your saved voice or choose a built-in voice.');
    },
    async frames(text,signal) {
      if (!engine||busy||recording) throw Error('English voice unavailable.');
      signal.throwIfAborted();
      const cancel=()=>engine.cancel();
      signal.addEventListener('abort',cancel,{once:true});
      const clips=[];
      setBusy(true);
      try {
        for await (const samples of engine.speak(text,voiceArg(),{
          decodeSteps:engine.defaults.decodeSteps,temperature:engine.defaults.temperature
        })) {
          if (!signal.aborted) clips.push({rate:engine.sampleRate,samples});
        }
        signal.throwIfAborted();
        return clips;
      } catch(error) {
        if (isMemoryError(error.message)) rememberFailure(error.message);
        throw error;
      } finally {
        signal.removeEventListener('abort',cancel);
        setBusy(false);
      }
    }
  };
}
