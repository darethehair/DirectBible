const POCKET_ID='live-english';
const isLabLive=id=>id===LIVE_GREEK.id||id===POCKET_ID;
const labRateKey=id=>'lab-speed-'+([LIVE_GREEK.id,'04'].includes(id)?'greek':'english');

const pocketReader=(()=>{
  const host=document.getElementById('pocketHost');
  const dialog=document.getElementById('voiceDialog');
  const root=host.attachShadow({mode:'open'});
  let loading;
  // Reuse the standalone lab's controls and Vite bundle. Isolate its DOM IDs
  // from the reader and leave its COI service worker scoped to its own page.
  async function mount(){
    const url=new URL('streaming-lab/index.html',location.href);
    const response=await fetch(url);
    if(!response.ok)throw Error('Live English setup unavailable. Check your connection and retry.');
    const doc=new DOMParser().parseFromString(await response.text(),'text/html');
    const src=doc.querySelector('script[type=module]').getAttribute('src');
    const runtime=new URL(src,url);
    if(runtime.origin!==location.origin||!runtime.pathname.startsWith(new URL('assets/',url).pathname))
      throw Error('Unexpected speech runtime.');
    const style=document.createElement('style');
    style.textContent=`
      :host{display:block;font-size:.92rem;line-height:1.45}
      *{box-sizing:border-box;max-width:100%;overflow-wrap:anywhere}
      [hidden]{display:none!important}
      label,output,small{display:block;margin:.6rem 0}
      select,button,input[type=file]{font:inherit;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:8px;min-height:40px;padding:.4rem .6rem;margin:.2rem 0}
      select{display:block;width:100%} button,summary,a{color:var(--accent);cursor:pointer}
      button:disabled{opacity:.55;cursor:default}
      details{padding:.7rem 0;border-top:1px solid var(--line)}
      summary{font-weight:600} output{white-space:pre-line}
      #load{background:var(--accent);color:var(--paper)} p{margin:.4rem 0}
    `;
    const byId=id=>doc.getElementById(id);
    const setup=document.createElement('div');
    const note=document.createElement('p');
    note.textContent='First download ≈179 MB. Voice cloning adds ≈39 MB. Audio stays on this device.';
    const personal=byId('record').closest('section');
    personal.querySelector('h2').remove();
    function disclosure(label,...nodes){
      const details=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent=label;details.append(summary,...nodes);return details;
    }
    const extra=disclosure('Personal voice',personal);
    const diagnostic=disclosure('Device & diagnostics',byId('device'),byId('mode').closest('label'),
      byId('preflightDetails'),byId('preflight'),byId('forgetRisk'));
    const archive=document.createElement('div');
    archive.hidden=true;
    const credits=document.createElement('a');
    credits.href='streaming-lab/licenses/';credits.target='_blank';credits.rel='noopener';
    credits.textContent='PocketTTS ONNX · credits and licences';
    diagnostic.append(credits);
    setup.append(note,byId('preflightStatus'),byId('overrideRow'),byId('load'),byId('status'),
      byId('voice').closest('label'),extra,diagnostic);
    // Keep all inputs expected by the shared controller, including inactive test inputs.
    for(const node of doc.body.querySelectorAll('[id]'))archive.append(node);
    root.replaceChildren(style,setup,archive);
    await import(runtime.href);
    if(!window.pocketEngine)throw Error('Speech runtime needs a refresh.');
    return window.pocketEngine;
  }
  function init(){
    if(!loading){
      root.textContent='Opening voice controls…';
      loading=mount().catch(e=>{loading=null;root.textContent=e.message;throw e});
    }
    return loading;
  }
  document.getElementById('pocketSettings').onclick=()=>{
    document.getElementById('pocketSettings').dispatchEvent(new Event('beforevoicesetup'));
    dialog.showModal();
    init().catch(()=>{});
  };
  function close(){
    const stop=root.getElementById('endRecord');
    if(stop&&!stop.disabled)stop.click();
    dialog.close();
  }
  dialog.oncancel=e=>{e.preventDefault();close()};
  document.getElementById('voiceClose').onclick=close;
  return {
    async ready(report,valid){
      report('Preparing live English…');
      const engine=await init();
      if(valid())await engine.ready(report,valid);
    },
    async speak(text,signal){
      const {waveBlob}=await import('../live-greek.mjs');
      const engine=await init();
      return waveBlob(await engine.frames(text,signal));
    }
  };
})();
