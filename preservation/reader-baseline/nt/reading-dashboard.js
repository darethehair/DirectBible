function createReadingDashboard({books, openVerse, mode, playAssignment, stopAssignment, currentVerse, registry}) {
 const get = id => document.getElementById(id);
 const storage = 'dgt-reading-plan-v1';
 const corpus = () => loadReadingCorpus(books);
 let plan, selected = -1, planSession = 0, done = new Set(), highlighted = new Set();

 const setMessage = text => { get('planMessage').textContent = text; };
 const todayIndex = () => plan.assignments.findIndex(day=>day.date === readingToday());
 const currentIndex = () => {
  const today = readingToday();
  const index = plan.assignments.findIndex(day=>day.date >= today);
  return index < 0 ? plan.assignments.length-1 : index;
 };
 const activeDay = () => plan?.assignments[selected];
 const save = () => localStorage.setItem(storage,JSON.stringify(plan));
 const totals = data => {
  const all = data.byKey.size;
  const percent = (100*done.size/all).toFixed(1);
  get('planProgress').value = Number(percent);
  get('planTotals').textContent = `${percent}% complete · ${done.size.toLocaleString()} of ${all.toLocaleString()} verses · ${(all-done.size).toLocaleString()} remaining`;
 };

 function mark() {
  document.querySelectorAll('.plan-current').forEach(node=>node.classList.remove('plan-current'));
  const view = currentVerse();
  const assigned = view && highlighted.has(view.key);
  const currentRead = assigned && done.has(view.key);
  const button = get('planMarkVerse');
  button.disabled = !assigned;
  const keys = activeDay()?.keys;
  get('planNextVerse').disabled = !assigned || keys.at(-1) === view.key;
  button.textContent = currentRead ? 'Mark selected verse unread' : 'Mark selected verse read';
  if (!highlighted.size || !view) return;
  if (mode() === 'study' && highlighted.has(view.key)) get('verseCard').classList.add('plan-current');
  for (const node of document.querySelectorAll('.chapter-verse,.compact-verse,.chronology-verse')) {
   const key = node.dataset.rangeKey || (node.classList.contains('chronology-verse') ? node.id.slice(11)
    : `${view.slug}/${view.chapter}/${node.id.slice(node.id.lastIndexOf('v')+1)}`);
   if (highlighted.has(key)) node.classList.add('plan-current');
  }
 }

 function renderVerseList(data) {
  const list = get('planVerseList');
  list.replaceChildren();
  if (!get('planVerseDetails').open) return;
  const fragment = document.createDocumentFragment();
  for (const key of activeDay()?.keys || []) {
   const label = document.createElement('label');
   const check = document.createElement('input');
   check.type = 'checkbox';
   check.checked = done.has(key);
   check.onchange = () => update([key],check.checked);
   label.append(check,' ',data.byKey.get(key).label);
   fragment.append(label);
  }
  list.append(fragment);
 }

 function assignmentLabels(keys,data) {
  const groups = [];
  for (const key of keys) {
   const verse = data.byKey.get(key), last = groups.at(-1);
   const previous = last?.at(-1);
   if (previous?.slug === verse.slug && previous.chapter === verse.chapter && previous.verse+1 === verse.verse)
    last.push(verse);
   else groups.push([verse]);
  }
  return groups.map(group=>group.length>1 ? group[0].label+'–'+group.at(-1).verse : group[0].label).join(', ');
 }

 async function render() {
  if (!plan) return;
  const data = await corpus(), day = activeDay();
  if (!day) return;
  get('planDashboard').hidden = false;
  get('planTitle').textContent = `${plan.order === 'canonical'?'Canonical':'Chronological'} New Testament · day ${selected+1} of ${plan.assignments.length}`;
  totals(data);
  const select = get('planAssignment');
  select.replaceChildren(...plan.assignments.map((entry,i)=>{
   const status = entry.keys.every(key=>done.has(key)) ? 'Complete'
    : entry.date === readingToday() ? 'Today' : entry.date < readingToday() ? 'Past due' : 'Upcoming';
   return new Option(`Day ${i+1} · ${entry.date} · ${status}`,i);
  }));
  select.value = selected;
  const today = todayIndex();
  const overdue = plan.assignments.filter(day=>day.date<readingToday() && firstUnread(day)).length;
  const todayLabel = today < 0 ? 'No assignment scheduled for today' : `Today: day ${today+1} of ${plan.assignments.length}`;
  get('planTodayStatus').textContent = todayLabel + (overdue ? ` · ${overdue} overdue ${overdue===1?'assignment':'assignments'}` : '');
  get('planToday').disabled = today < 0;
  get('planEnd').value = get('planEnd').value || plan.assignments.at(-1).date;
  const words = day.keys.reduce((total,key)=>total+data.byKey.get(key).words,0);
  const remaining = day.keys.filter(key=>!done.has(key));
  get('planResume').disabled = !remaining.length;
  get('planDetail').textContent = `${assignmentLabels(day.keys,data)} · ${remaining.length} of ${day.keys.length} verses remaining · about ${Math.ceil(words/220)} min reading · about ${Math.ceil(words/150)} min listening (estimate)`;
  get('planComplete').disabled = !remaining.length;
  get('planListen').hidden = !plan.listening;
  get('activePlanNarratorLabel').hidden = !plan.listening;
  if(get('activePlanNarrator').value!==plan.narrator)narratorOptions();
  get('planListen').disabled = !remaining.length;
  highlighted = new Set(day.keys);
  mark();
  renderVerseList(data);
 }

 function update(keys, completed = true) {
  for (const key of keys) completed ? done.add(key) : done.delete(key);
  plan.completed = [...done];
  save();
  void render();
 }

 function install(next, rescheduling = false) {
  if (!rescheduling) planSession++;
  get('planSetup').open = false;
  plan = next;
  done = new Set(plan.completed);
  selected = currentIndex();
  get('planEnd').value = plan.assignments.at(-1).date;
  save();
  return render();
 }

 function handle(action) {
  return async event => {
   event?.preventDefault();
   setMessage('');
   try { await action(event); } catch (error) { setMessage(error.message); }
  };
 }

 get('planStart').value = readingToday();
 get('planDays').onchange = () => { get('customDaysLabel').hidden = get('planDays').value !== 'custom'; };
 function narratorOptions(){
  const select=get('planNarrator'), preferred=select.value||localStorage.getItem('dgt-audio-narrator');
  select.replaceChildren(...registry.list().map(({id,name})=>new Option(name,id)));
  select.value=registry.get(preferred)?preferred:'02';
  const current=get('activePlanNarrator');
  current.replaceChildren(...registry.list().map(({id,name})=>new Option(name,id)));
  if(plan&&!registry.get(plan.narrator))current.append(new Option('Unavailable on this device',plan.narrator));
  if(plan)current.value=plan.narrator;
 }
 narratorOptions();
 document.addEventListener('narrators-changed',narratorOptions);
 get('activePlanNarrator').onchange=handle(()=>{
  const chosen=get('activePlanNarrator').value;
  if(!plan||!registry.get(chosen))return;
  stopAssignment();
  plan.narrator=chosen;
  save();
 });
 get('planForm').onsubmit = handle(async () => {
  if (plan && !confirm('Replace the active plan and its progress? Export it first to keep a backup.')) return;
  const input = get('planDays').value;
  await install(makeReadingPlan(await corpus(),get('planOrder').value,Number(input==='custom'?get('planCustomDays').value:input),
   get('planStart').value,get('planFormat').value==='listen',get('planNarrator').value));
 });
 get('planAssignment').onchange = () => { selected = +get('planAssignment').value; void render(); };
 get('planToday').onclick = () => { selected = todayIndex(); void render(); };
 get('planComplete').onclick = () => update(activeDay().keys);
 get('planVerseDetails').ontoggle = handle(async () => renderVerseList(await corpus()));
 const firstUnread = day => day.keys.find(key=>!done.has(key));
 async function openAssigned(key) {
  if (!key) return;
  const data = await corpus();
  await openVerse(data.byKey.get(key),plan.order==='chronological'?'chronological':'study');
 }
 get('planRead').onclick = handle(() => openAssigned(activeDay().keys[0]));
 get('planResume').onclick = handle(() => openAssigned(firstUnread(activeDay())));
 get('planMarkVerse').onclick = () => {
  const key = currentVerse()?.key;
  if (activeDay()?.keys.includes(key)) update([key],!done.has(key));
 };
 get('planNextVerse').onclick = handle(() => {
  const keys = activeDay().keys;
  const offset = keys.indexOf(currentVerse()?.key);
  if (offset >= 0) return openAssigned(keys[offset+1]);
 });
 get('openTodayReading').onclick = handle(async () => {
  get('readingPlan').open = true;
  if (!plan) {
   get('planSetup').open = true;
   get('planOrder').focus();
   return;
  }
  const today = todayIndex();
  const overdue = plan.assignments.findIndex(day=>day.date<readingToday() && firstUnread(day));
  selected = today >= 0 ? today : overdue >= 0 ? overdue : currentIndex();
  await render();
  if (today < 0 && overdue < 0) {
   get('planAssignment').focus();
   return;
  }
  await openAssigned(firstUnread(activeDay()) || activeDay().keys[0]);
 });
 get('planListen').onclick = handle(async () => {
  const session = planSession, data = await corpus();
  if (session !== planSession) return;
  const verses = activeDay().keys.filter(key=>!done.has(key)).map(key=>data.byKey.get(key));
  playAssignment(verses,plan.narrator,verse=>{ if (planSession===session && !done.has(verse.key)) update([verse.key]); });
 });
 get('planReschedule').onsubmit = handle(async () => {
  await install(rescheduleReading(plan,await corpus(),readingToday(),get('planEnd').value),true);
 });
 get('planRemove').onclick = handle(() => {
  if (!plan || !confirm('Remove this reading plan and its progress from this browser? Export progress first if you want a backup.')) return;
  localStorage.removeItem(storage);
  planSession++;
  plan = null;
  selected = -1;
  done.clear();
  highlighted.clear();
  stopAssignment();
  get('planDashboard').hidden = true;
  get('planVerseDetails').open = false;
  get('planVerseList').replaceChildren();
  get('planSetup').open = true;
  mark();
  setMessage('Reading plan removed.');
  get('planOrder').focus();
 });
 get('planExport').onclick = () => {
  const href = URL.createObjectURL(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}));
  const a = document.createElement('a');
  a.href = href;
  a.download = 'dgtbible-reading-plan.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
 };
 get('planImport').onchange = handle(async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const imported = validateReadingPlan(JSON.parse(await file.text()),await corpus(),HOSTED_NARRATORS.map(({id})=>id));
  if (!plan || confirm('Replace the active plan with this backup?')) await install(imported);
 });
 const saved = localStorage.getItem(storage);
 const restore = saved ? handle(async () => {
  await install(validateReadingPlan(JSON.parse(saved),await corpus(),HOSTED_NARRATORS.map(({id})=>id)));
 })() : Promise.resolve();
 function assignmentKeys(days){
  const start=readingToday(), end=readingDate(start,days);
  return plan?.assignments.filter(day=>day.date>=start&&day.date<end).flatMap(day=>day.keys)||[];
 }
 return {mark,ready:restore,assignmentKeys};
}
