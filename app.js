const STORAGE_KEY = 'any-planner-gh-ready-v1';
const state = {
  selected: isoDate(new Date()),
  monthCursor: startOfMonth(new Date()),
  settings: { tonightTime: '20:00', morningTime: '09:00', weekStart: '1' },
  tasks: [],
  editor: null,
};

const el = id => document.getElementById(id);
const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];

function isoDate(d){ return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString().slice(0,10); }
function startOfMonth(d){ return new Date(d.getFullYear(), d.getMonth(), 1); }
function parseDate(s){ const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d); }
function formatJP(s){ const d=parseDate(s); return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日(${['日','月','火','水','木','金','土'][d.getDay()]})`; }
function plusDays(s,n){ const d=parseDate(s); d.setDate(d.getDate()+n); return isoDate(d); }
function monthTitle(d){ return `${d.getFullYear()} ${d.getMonth()+1}月`; }
function uid(){ return Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4); }
function cmp(a,b){
  if ((a.isLater?1:0)!==(b.isLater?1:0)) return (a.isLater?1:0)-(b.isLater?1:0);
  if ((a.date||'') !== (b.date||'')) return (a.date||'').localeCompare(b.date||'');
  if ((a.time||'99:99') !== (b.time||'99:99')) return (a.time||'99:99').localeCompare(b.time||'99:99');
  return (a.order||0)-(b.order||0);
}
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify({tasks:state.tasks,settings:state.settings,selected:state.selected})); }
function load(){ try{ const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}'); if (Array.isArray(raw.tasks)) state.tasks=raw.tasks; if(raw.settings) Object.assign(state.settings,raw.settings); if(raw.selected) state.selected=raw.selected; }catch{} }
function seed(){
 if(state.tasks.length) return;
 state.tasks = [
  {id:uid(), title:'17日資料作成', note:'', date:state.selected, time:'12:15', done:false, isLater:false, order:1},
  {id:uid(), title:'ランチ予約', note:'', date:state.selected, time:'12:30', done:false, isLater:false, order:2},
  {id:uid(), title:'依頼者へメール返信', note:'15分', isLater:true, done:false, order:1},
 ]; save();
}
function selectedTasks(){ return state.tasks.filter(t=>!t.isLater && t.date===state.selected).sort(cmp); }
function laterTasks(){ return state.tasks.filter(t=>t.isLater).sort(cmp); }
function renderTop(){
  const d=parseDate(state.selected); el('dayNumber').textContent=d.getDate();
  el('dayCaption').textContent=formatJP(state.selected);
  el('monthTitle').textContent=monthTitle(d);
  const sel=selectedTasks();
  el('unfinishedCount').textContent=`未完了 ${sel.filter(t=>!t.done).length}件`;
  el('finishedCount').textContent=`完了 ${sel.filter(t=>t.done).length}件`;
}
function renderWeek(){
 const base=parseDate(state.selected); const start = new Date(base); const weekStart=Number(state.settings.weekStart); const diff=(base.getDay()-weekStart+7)%7; start.setDate(base.getDate()-diff);
 el('weekStrip').innerHTML='';
 for(let i=0;i<7;i++){
  const d=new Date(start); d.setDate(start.getDate()+i); const iso=isoDate(d); const item=document.createElement('button'); item.className='week-day'+(iso===state.selected?' active':''); item.innerHTML=`<div class="wlabel">${['日','月','火','水','木','金','土'][d.getDay()]}</div><div class="wnum">${d.getDate()}</div>`; item.onclick=()=>{state.selected=iso; render(); save();}; el('weekStrip').appendChild(item);
 }
}
function renderFocus(){
 const pending=selectedTasks().filter(t=>!t.done);
 if(!pending.length){ el('focusCard').innerHTML='<div><strong>今やることなし</strong><div class="muted">あとでやる に入れて、必要なものだけ今日に置きます。</div></div>'; return; }
 const first=pending[0]; el('focusCard').innerHTML=`<div><strong>${first.title}</strong><div class="muted">${first.time||'時間未定'} ・ 次にやること</div></div>`;
}
function renderTimeline(){
 const list=el('timelineList'); list.innerHTML=''; const items=selectedTasks();
 if(!items.length){ list.innerHTML='<div class="empty-card">今日の予定はまだありません。右上の「＋ 予定」から追加できます。</div>'; return; }
 items.forEach(t=>{
   const row=document.createElement('div'); row.className='time-row';
   row.innerHTML=`<div class="time-label">${t.time||'--:--'}</div><div class="task-card"><div><div class="task-title">${escapeHtml(t.title)}</div><div class="task-meta">${t.note?escapeHtml(t.note)+' ・ ':''}${t.done?'完了済み':'未完了'}</div></div><div class="task-actions"></div></div>`;
   const actions=row.querySelector('.task-actions');
   actions.append(btn(t.done?'未完了':'完了',()=>{t.done=!t.done; save(); render();}));
   actions.append(btn('編集',()=>openEditor(t.id)));
   actions.append(btn('あとで',()=>{t.isLater=true; delete t.date; delete t.time; save(); render();}));
   actions.append(btn('削除',()=>{state.tasks=state.tasks.filter(x=>x.id!==t.id); save(); render();}));
   list.appendChild(row);
 });
}
function renderLater(){
 const q=el('laterSearch').value.trim().toLowerCase();
 const list=el('laterList'); list.innerHTML='';
 const items=laterTasks().filter(t => !q || t.title.toLowerCase().includes(q) || (t.note||'').toLowerCase().includes(q));
 if(!items.length){ list.innerHTML='<div class="empty-card">あとでやるは空です。</div>'; return; }
 items.forEach(t=>{
   const card=document.createElement('div'); card.className='later-item';
   card.innerHTML=`<div><div class="task-title">${escapeHtml(t.title)}</div><div class="task-meta">${t.note?escapeHtml(t.note):'時間未定'}</div></div><div class="later-actions"></div>`;
   const actions=card.querySelector('.later-actions');
   actions.append(btn('今日',()=>placeLater(t,'today')));
   actions.append(btn('明日',()=>placeLater(t,'tomorrow')));
   actions.append(btn('今夜',()=>placeLater(t,'tonight')));
   actions.append(btn('編集',()=>openEditor(t.id)));
   actions.append(btn('削除',()=>{state.tasks=state.tasks.filter(x=>x.id!==t.id); save(); render();}));
   list.appendChild(card);
 });
}
function placeLater(task, mode){
  task.isLater=false; task.date = mode==='today'? state.selected : mode==='tomorrow' ? plusDays(state.selected,1) : state.selected;
  task.time = mode==='tonight' ? state.settings.tonightTime : state.settings.morningTime;
  task.order = (selectedTasks().length+1)*10; save(); render();
}
function renderCalendar(){
  const grid=el('calendarGrid'); grid.innerHTML=''; el('calendarTitle').textContent=monthTitle(state.monthCursor);
  const first=startOfMonth(state.monthCursor); const weekStart=Number(state.settings.weekStart); const start=new Date(first); start.setDate(1-((first.getDay()-weekStart+7)%7));
  for(let i=0;i<42;i++){
    const d=new Date(start); d.setDate(start.getDate()+i); const iso=isoDate(d); const c=document.createElement('button'); c.className='calendar-cell'+(iso===state.selected?' active':'');
    const has = state.tasks.some(t=>!t.isLater && t.date===iso);
    c.innerHTML=`<div>${d.getDate()}</div>${has?'<span class="dot"></span>':''}`;
    c.onclick=()=>{state.selected=iso; $('#monthPanel').classList.add('hidden'); render(); save();}; grid.appendChild(c);
  }
}
function openEditor(id=null, preset={}){
  const t=id? state.tasks.find(x=>x.id===id) : null; state.editor = { id, isLater: t?.isLater ?? preset.isLater ?? false };
  el('editorTitle').textContent=id?'タスクを編集':'タスクを追加';
  el('editorStatus').textContent=(t?.isLater ?? preset.isLater)?'あとで':'予定';
  el('taskTitle').value=t?.title||preset.title||''; el('taskNote').value=t?.note||preset.note||'';
  el('taskDate').value=t?.date||preset.date||state.selected; el('taskTime').value=t?.time||preset.time||state.settings.morningTime; el('taskIsLater').checked=t?.isLater ?? preset.isLater ?? false;
  $('#taskPanel').classList.remove('hidden');
}
function saveTask(){
  const id=state.editor?.id; const isLater=el('taskIsLater').checked;
  const payload={ id:id||uid(), title:el('taskTitle').value.trim()||'無題', note:el('taskNote').value.trim(), isLater, done:false, order:Date.now() };
  if(!isLater){ payload.date=el('taskDate').value||state.selected; payload.time=el('taskTime').value||state.settings.morningTime; }
  if(id){ const old=state.tasks.find(x=>x.id===id); payload.done=old?.done||false; payload.order=old?.order||payload.order; state.tasks=state.tasks.map(x=>x.id===id?{...old,...payload}:x); }
  else state.tasks.push(payload);
  save(); render(); $('#taskPanel').classList.add('hidden');
}
function btn(label, fn){ const b=document.createElement('button'); b.className='mini-btn'; b.textContent=label; b.onclick=fn; return b; }
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[m])); }
function wire(){
  el('prevDay').onclick=()=>{state.selected=plusDays(state.selected,-1); render(); save();};
  el('nextDay').onclick=()=>{state.selected=plusDays(state.selected,1); render(); save();};
  el('todayJump').onclick=el('todayPill').onclick=()=>{state.selected=isoDate(new Date()); render(); save();};
  el('addScheduled').onclick=()=>openEditor(null,{date:state.selected,time:state.settings.morningTime,isLater:false});
  el('addLater').onclick=()=>openEditor(null,{isLater:true});
  el('saveTask').onclick=saveTask;
  el('laterSearch').oninput=renderLater;
  el('monthToggle').onclick=()=>{$('#monthPanel').classList.remove('hidden'); renderCalendar();};
  el('settingsToggle').onclick=()=>{$('#settingsPanel').classList.remove('hidden');};
  $$('[data-close]').forEach(b=>b.onclick=()=>$('#'+b.dataset.close).classList.add('hidden'));
  el('prevMonth').onclick=()=>{state.monthCursor=new Date(state.monthCursor.getFullYear(),state.monthCursor.getMonth()-1,1); renderCalendar();};
  el('nextMonth').onclick=()=>{state.monthCursor=new Date(state.monthCursor.getFullYear(),state.monthCursor.getMonth()+1,1); renderCalendar();};
  el('tonightTime').onchange=e=>{state.settings.tonightTime=e.target.value; save();};
  el('morningTime').onchange=e=>{state.settings.morningTime=e.target.value; save();};
  el('weekStart').onchange=e=>{state.settings.weekStart=e.target.value; render(); save();};
  $$('.chip').forEach(ch=>ch.onclick=()=>{ el('taskTime').value = ch.dataset.time; $$('.chip').forEach(x=>x.classList.toggle('active',x===ch)); });
  el('taskIsLater').onchange=e=>{el('editorStatus').textContent=e.target.checked?'あとで':'予定';};
}
function render(){ renderTop(); renderWeek(); renderFocus(); renderTimeline(); renderLater(); renderCalendar(); el('tonightTime').value=state.settings.tonightTime; el('morningTime').value=state.settings.morningTime; el('weekStart').value=state.settings.weekStart; }
load(); seed(); wire(); render();
if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
