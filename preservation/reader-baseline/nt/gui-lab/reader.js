// Run after the reader has attached its handlers. Move the original elements once.
(() => {
  const get = id => document.getElementById(id);
  const make = (tag, className, text = '') => {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
  };
  const bar = make('div','lab-tools');
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','Reader tools');
  const controls = document.querySelector('.view-controls');
  const atlas = controls.querySelector('a');
  controls.after(bar);
  const panel = make('dialog','');
  panel.id = 'labPanel';
  panel.setAttribute('aria-labelledby','labTitle');
  const heading = make('div','lab-head');
  const title = make('h2','');
  title.id = 'labTitle';
  const close = make('button','ghost','Close');
  heading.append(title,close);
  panel.append(heading);
  document.body.append(panel);
  const groups = new Map();
  const timeline = get('appearancePanel').lastElementChild;
  const word = get('wordStudy');
  const plans = get('readingPlan');
  const pick = get('wordPick');
  function group(name,...items) {
    const button = make('button','',name);
    button.type = 'button';
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls',panel.id);
    const body = make('div','lab-group');
    body.hidden = true;
    body.append(...items);
    panel.append(body);
    bar.append(button);
    groups.set(name,body);
    button.onclick = () => open(name);
  }
  group('Appearance',get('appearancePanel'));
  group('Grammar',get('grammarOverlay').closest('label'),get('grammarCombinedOptions'),get('grammarLegend'),get('grammarHelp'));
  group('Word study',word);
  const historyLink = make('a','ghost audio-launch','Timeline');
  historyLink.target='_blank';
  historyLink.rel='noopener';
  group('Explore',atlas,get('openPlaces'),historyLink,timeline);
  const settings=make('button','ghost','Live voice settings');
  settings.type='button';
  settings.onclick=()=>{dismiss();get('pocketSettings').click();};
  group('Listen',get('openAudio'),settings,get('offlineAudio'));
  group('Plans',get('openTodayReading'),plans);

  // Word selection and reading-plan actions can also open these sections programmatically.
  const flat = new Map([['Appearance',get('appearancePanel')],['Word study',word],['Plans',plans]]);
  for (const [name,details] of flat) {
    details.classList.add('flat');
    details.addEventListener('toggle',()=>{
      if (details.open && !panel.open && pick.getAttribute('aria-pressed')!=='true') open(name);
    });
  }
  function help(element,label) {
    if (!element) return;
    const more = make('details','lab-help');
    element.before(more);
    more.append(make('summary','',label),element);
  }
  help(word.querySelector(':scope > p:first-of-type'),'How to select a word');
  help(word.querySelector(':scope > p:last-child'),'Search tips and sources');
  help(document.querySelector('.appearance-note'),'Font information');
  const tooltip = get('grammarHelpPopup');
  function open(name) {
    for (const [label,body] of groups) body.hidden = name!==label;
    title.textContent = name==='Word study'?'Word study / Concordance':name;
    if (name==='Explore') {
      const ref = [state.slug,state.chapter];
      if (state.mode==='study') ref.push(state.verse);
      historyLink.href='timeline/index.html?'+new URLSearchParams({ref:ref.join('.')});
    }
    const section = flat.get(name);
    if (section) section.open = true;
    if (tooltip) panel.append(tooltip);
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }
  function dismiss() {
    if (!panel.open) return;
    panel.close();
    if (tooltip) {tooltip.hidden=true; document.body.append(tooltip);}
    for (const section of flat.values()) section.open=false;
  }
  close.onclick = dismiss;
  panel.oncancel = event=>{event.preventDefault();dismiss();};
  panel.addEventListener('click',event=>{
    if (event.target===panel) {
      const r=panel.getBoundingClientRect();
      if (event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dismiss();
    }
    if (event.target.closest('#openAudio,#openPlaces,#planRead,#planResume,#planListen,#planNextVerse,#wordBack,#wordResults a') ||
        (event.target.closest('#openTodayReading')&&!get('planDashboard').hidden)) dismiss();
  });
  const hint = make('div','','Select a word in Scripture');
  hint.id='labPick';
  hint.hidden=true;
  const cancel = make('button','ghost','Cancel');
  hint.append(cancel);
  document.body.append(hint);
  cancel.onclick=()=>pick.click();
  new MutationObserver(()=>{
    const picking=pick.getAttribute('aria-pressed')==='true';
    hint.hidden=!picking;
    if (picking) dismiss();
  }).observe(pick,{attributes:true,attributeFilter:['aria-pressed']});
})();
