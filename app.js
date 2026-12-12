(() => {
  'use strict';
  const STORE = 'daylight.command.v2';
  const OLD_STORE = 'daylight.tasks.v1';
  const $ = id => document.getElementById(id);
  const categories = ['Work', 'Personal', 'Ideas', 'System', 'Urgent'];
  const priorities = {critical: 0, medium: 1, low: 2};
  const state = {tasks: [], status: 'all', category: 'All', sort: 'custom', search: '', focus: false, sound: true, undo: null, toastTimer: 0};
  const today = new Date();
  const localDate = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const future = mins => localDate(new Date(Date.now() + mins * 60000));
  const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const samples = [
    {title:'Calibrate neural interface', category:'System', priority:'critical', due:future(95)},
    {title:'Deploy Q4 quantum architecture', category:'Work', priority:'critical', due:future(210)},
    {title:'Sync personal orbit with mission control', category:'Personal', priority:'medium', due:future(390)},
    {title:'Run deep-space diagnostics', category:'System', priority:'low', due:future(1440)}
  ];
  // Existing Daylight tasks are migrated in place; first visit gets a lively sample stream.
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (saved && Array.isArray(saved.tasks)) {
        state.tasks = saved.tasks; Object.assign(state, saved.preferences || {});
      } else {
        const old = JSON.parse(localStorage.getItem(OLD_STORE) || 'null');
        state.tasks = Array.isArray(old) && old.length ? old.map((t, i) => ({...t, category:t.category || 'Work', priority:t.priority === 'high' ? 'critical' : t.priority === 'low' ? 'low' : 'medium', order:t.order ?? i})) : samples.map((t, i) => ({...t, id:uid(), due:new Date(t.due).toISOString(), done:false, order:i, created:Date.now()+i}));
      }
    } catch { state.tasks = samples.map((t, i) => ({...t, id:uid(), due:new Date(t.due).toISOString(), done:false, order:i, created:Date.now()+i})); }
    if (!['all','active','completed'].includes(state.status)) state.status = 'all';
    if (!['custom','priority','due'].includes(state.sort)) state.sort = 'custom';
    if (!categories.includes(state.category) && state.category !== 'All') state.category = 'All';
  }
  function persist() {
    const preferences = {status:state.status, category:state.category, sort:state.sort, search:state.search, focus:state.focus, sound:state.sound};
    try { localStorage.setItem(STORE, JSON.stringify({tasks:state.tasks, preferences})); } catch { toast('Storage is full. Remove a few missions to save changes.'); }
  }
  function toast(message, undoAction) {
    const el = $('toast'); el.replaceChildren(document.createTextNode(message));
    if (undoAction) { const btn = document.createElement('button'); btn.className = 'undo-button'; btn.textContent = 'UNDO'; btn.onclick = () => { undoAction(); el.classList.remove('show'); render(); persist(); }; el.append(' ', btn); }
    el.classList.add('show'); clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => el.classList.remove('show'), 5000);
  }
  function clock() {
    const now = new Date(); $('clock').textContent = new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(now);
    $('liveDate').textContent = new Intl.DateTimeFormat(undefined,{weekday:'short',month:'short',day:'2-digit',year:'numeric'}).format(now).toUpperCase();
    document.querySelector('.hero .kicker').textContent = `${new Intl.DateTimeFormat(undefined,{weekday:'long'}).format(now).toUpperCase()} / EXECUTION WINDOW OPEN`;
  }
  function dateLabel(value) { const d = new Date(value); return Number.isNaN(+d) ? 'NO DEADLINE' : new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(d).toUpperCase(); }
  function visibleTasks() {
    let list = state.tasks.filter(t => (state.status === 'all' || (state.status === 'active' ? !t.done : t.done)) && (state.category === 'All' || t.category === state.category) && (!state.search || t.title.toLowerCase().includes(state.search.toLowerCase())));
    if (state.sort === 'priority') list.sort((a,b) => priorities[a.priority]-priorities[b.priority] || (+new Date(a.due)-+new Date(b.due)));
    else if (state.sort === 'due') list.sort((a,b) => +new Date(a.due)-+new Date(b.due));
    else list.sort((a,b) => a.order-b.order);
    if (state.focus) { const top = state.tasks.filter(t => !t.done).sort((a,b) => priorities[a.priority]-priorities[b.priority])[0]; list = top && list.includes(top) ? [top] : []; }
    return list;
  }
  function highlight(node, value, query) {
    const lower = value.toLowerCase(), q = query.toLowerCase(), at = lower.indexOf(q);
    if (!q || at < 0) { node.textContent = value; return; }
    node.append(document.createTextNode(value.slice(0, at))); const mark = document.createElement('mark'); mark.textContent = value.slice(at, at+query.length); node.append(mark, document.createTextNode(value.slice(at+query.length)));
  }
  function burst(button) {
    const r = button.getBoundingClientRect(), layer = $('particleLayer');
    for (let i=0;i<12;i++) { const p=document.createElement('i'), a=(Math.PI*2*i)/12, dist=25+Math.random()*35; p.className='particle'; p.style.left=`${r.left+r.width/2}px`; p.style.top=`${r.top+r.height/2}px`; p.style.setProperty('--dx',`${Math.cos(a)*dist}px`); p.style.setProperty('--dy',`${Math.sin(a)*dist}px`); layer.append(p); setTimeout(()=>p.remove(),800); }
  }
  function setBotMood(mood, duration=0) {
    document.querySelectorAll('.bot').forEach(bot => { bot.classList.remove('happy','excited','curious','sleepy'); bot.classList.add(mood); });
    if (setBotMood.timer) clearTimeout(setBotMood.timer);
    if (duration) setBotMood.timer=setTimeout(()=>document.querySelectorAll('.bot').forEach(bot=>bot.classList.remove(mood)),duration);
    setBotMood.last=Date.now();
  }
  function animateButton(button) {
    const motion = button.matches('.deploy-button') ? 'motion-deploy'
      : button.matches('.mission-check') ? 'motion-complete'
      : button.matches('.delete') ? 'motion-delete'
      : button.matches('.undo-button') ? 'motion-undo'
      : button.matches('.small') ? 'motion-edit'
      : button.matches('.tab') ? 'motion-filter'
      : button.matches('.category-pill') ? 'motion-category'
      : button.matches('#clearCompleted') ? 'motion-clear'
      : button.matches('#focusToggle') ? 'motion-focus'
      : button.matches('#soundToggle') ? 'motion-sound' : 'motion-tap';
    button.classList.remove('button-feedback', ...['motion-deploy','motion-complete','motion-delete','motion-undo','motion-edit','motion-filter','motion-category','motion-clear','motion-focus','motion-sound','motion-tap']);
    void button.offsetWidth;
    button.classList.add('button-feedback',motion);
    clearTimeout(button.feedbackTimer);
    button.feedbackTimer=setTimeout(()=>button.classList.remove('button-feedback',motion),650);
  }
  function playChime(kind) {
    if (!state.sound) return;
    try { const Audio=window.AudioContext||window.webkitAudioContext; if(!Audio)return; const ctx=new Audio(),osc=ctx.createOscillator(),gain=ctx.createGain(); osc.type='sine'; osc.frequency.value=kind==='complete'?880:620; gain.gain.setValueAtTime(.04,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.16); osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime+.17); osc.onended=()=>ctx.close(); } catch {}
  }
  function sparkleDeploy() {
    const button=document.querySelector('.deploy-button'), rect=button.getBoundingClientRect(), layer=$('particleLayer');
    for(let i=0;i<9;i++){const p=document.createElement('i'),a=Math.PI*2*i/9,d=22+Math.random()*25;p.className='particle blue-particle';p.style.left=`${rect.left+rect.width/2}px`;p.style.top=`${rect.top+rect.height/2}px`;p.style.setProperty('--dx',`${Math.cos(a)*d}px`);p.style.setProperty('--dy',`${Math.sin(a)*d}px`);layer.append(p);setTimeout(()=>p.remove(),800);}
    const composer=$('composer');composer.classList.remove('deployed');void composer.offsetWidth;composer.classList.add('deployed');setTimeout(()=>composer.classList.remove('deployed'),900);
  }
  function followCursor() {
    const point=followCursor.point||{x:innerWidth*.5,y:innerHeight*.5}, scene=$('botScene');
    if(scene){
      const rect=scene.getBoundingClientRect(), centerX=rect.left+rect.width/2, centerY=rect.top+rect.height*.45;
      const vx=point.x-centerX, vy=point.y-centerY, distance=Math.hypot(vx,vy)||1;
      const gazeX=Math.max(-3.8,Math.min(3.8,vx/distance*3.8)), gazeY=Math.max(-3.8,Math.min(3.8,vy/distance*3.8));
      scene.querySelectorAll('.bot-pupil').forEach(pupil=>{pupil.style.transform=`translate(${gazeX}px,${gazeY}px)`;});
      const leanX=Math.max(-1,Math.min(1,(point.x/innerWidth-.5)*2)), leanY=Math.max(-1,Math.min(1,(point.y/innerHeight-.5)*2));
      scene.style.transform=`translate3d(${leanX*11}px,${leanY*8}px,0) rotate(${leanX*3.5}deg)`;
    }
    if(Date.now()-(setBotMood.last||Date.now())>15000&&!document.querySelector('.bot.sleepy'))setBotMood('sleepy');
    requestAnimationFrame(followCursor);
  }
  function renderCategories() {
    const host = $('categoryFilters'); host.replaceChildren();
    ['All',...categories].forEach(c => { const b=document.createElement('button'); b.className=`category-pill${state.category===c?' selected':''}`; b.textContent=c; b.setAttribute('aria-pressed',String(state.category===c)); b.onclick=()=>{state.category=c;persist();render();}; host.append(b); });
  }
  function startEdit(task, title) {
    const input=document.createElement('input'); input.className='inline-editor'; input.value=task.title; input.maxLength=120; input.setAttribute('aria-label','Edit task title'); title.replaceWith(input); input.focus(); input.select();
    const finish = save => { if (save && input.value.trim()) task.title=input.value.trim(); render(); persist(); };
    input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finish(true);} if(e.key==='Escape')finish(false);});
    input.addEventListener('blur',()=>finish(true),{once:true});
  }
  function makeCard(task) {
    const card=document.createElement('article'); card.className=`task-card glass priority-${task.priority}${task.done?' completed':''}`; card.draggable=state.sort==='custom'; card.dataset.id=task.id; card.setAttribute('aria-label',`${task.title}, ${task.done?'completed':'active'}, ${task.priority} priority`);
    card.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',task.id); e.dataTransfer.effectAllowed='move'; card.classList.add('dragging');});
    card.addEventListener('dragend',()=>card.classList.remove('dragging'));
    card.addEventListener('dragover',e=>{e.preventDefault();card.classList.add('drop-target');}); card.addEventListener('dragleave',()=>card.classList.remove('drop-target'));
    card.addEventListener('drop',e=>{e.preventDefault();card.classList.remove('drop-target');const from=state.tasks.find(t=>t.id===e.dataTransfer.getData('text/plain')), to=state.tasks.find(t=>t.id===task.id);if(!from||!to||from===to)return;const ordered=state.tasks.slice().sort((a,b)=>a.order-b.order), old=ordered.indexOf(from), next=ordered.indexOf(to);ordered.splice(old,1);ordered.splice(next,0,from);ordered.forEach((t,i)=>t.order=i);persist();render();});
    const check=document.createElement('button');check.className='mission-check';check.type='button';check.setAttribute('aria-label',task.done?'Mark active':'Complete task');check.setAttribute('aria-pressed',String(task.done));check.textContent=task.done?'✓':'';check.onclick=()=>{task.done=!task.done;if(task.done){burst(check);setBotMood('happy',1100);playChime('complete');card.classList.add('ripple');setTimeout(()=>{persist();render();},240);}else{persist();render();}};
    const body=document.createElement('div');body.className='task-content';const title=document.createElement('div');title.className='task-title';highlight(title,task.title,state.search);title.title='Double-click to edit';title.ondblclick=()=>startEdit(task,title);
    const meta=document.createElement('div');meta.className='task-meta';const cat=document.createElement('span');cat.className=`tag tag-${String(task.category||'Work').toLowerCase()}`;cat.textContent=task.category||'Work';const due=document.createElement('time');due.className='deadline';due.dateTime=task.due||'';due.textContent=`◷ ${dateLabel(task.due)}`;const pr=document.createElement('span');pr.className=`priority-tag ${task.priority||'medium'}`;pr.textContent=task.priority==='critical'?'✦ CRITICAL':task.priority==='low'?'◉ CHILL':'◉ FOCUS';meta.append(cat,due,pr);body.append(title,meta);
    const actions=document.createElement('div');actions.className='task-actions';const edit=document.createElement('button');edit.className='icon-button small';edit.type='button';edit.textContent='✎';edit.setAttribute('aria-label',`Edit ${task.title}`);edit.onclick=()=>startEdit(task,title);const del=document.createElement('button');del.className='icon-button small delete';del.type='button';del.textContent='×';del.setAttribute('aria-label',`Delete ${task.title}`);del.onclick=()=>{const index=state.tasks.indexOf(task);del.disabled=true;card.classList.add('leaving');setTimeout(()=>{state.tasks.splice(state.tasks.indexOf(task),1);persist();render();toast('Mission deleted.',()=>{state.tasks.splice(Math.max(0,index),0,task);});},420);};actions.append(edit,del);card.append(check,body,actions);return card;
  }
  function render() {
    $('taskList').replaceChildren(); const open=state.tasks.filter(t=>!t.done).length, done=state.tasks.length-open, matched=visibleTasks();
    $('countAll').textContent=state.tasks.length; $('countActive').textContent=open; $('countCompleted').textContent=done; $('visibleCount').textContent=matched.length; $('taskList').append(...matched.map(makeCard));
    $('emptyState').hidden=matched.length>0; $('streamTitle').childNodes[0].textContent=state.focus?'Focus target ':state.status==='completed'?'Completed stream ':state.status==='active'?'Active stream ':'Mission stream ';
    const todayTasks=state.tasks.filter(t=>{const d=new Date(t.due), n=new Date();return t.due&&d.toDateString()===n.toDateString();}), finished=todayTasks.filter(t=>t.done).length, pct=todayTasks.length?Math.round(finished/todayTasks.length*100):0;
    $('ringValue').textContent=`${pct}%`; $('ringCount').textContent=`${finished} / ${todayTasks.length}`; $('progressRing').style.strokeDashoffset=String(150.8-(150.8*pct/100));
    document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.status===state.status)); $('focusToggle').setAttribute('aria-pressed',String(state.focus)); document.body.classList.toggle('focus-mode',state.focus); renderCategories();
    $('clearCompleted').disabled=!done;
  }
  $('taskForm').addEventListener('submit',e=>{e.preventDefault();const title=$('taskTitle').value.trim();if(!title)return;state.tasks.push({id:uid(),title,category:$('taskCategory').value,priority:$('taskPriority').value,due:$('taskDue').value?new Date($('taskDue').value).toISOString():'',done:false,order:Math.max(-1,...state.tasks.map(t=>t.order??0))+1,created:Date.now()});$('taskTitle').value='';$('taskTitle').focus();persist();render();toast('Mission deployed.');sparkleDeploy();setBotMood('excited',1000);playChime('deploy');});
  document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{state.status=b.dataset.status;persist();render();});
  $('searchInput').addEventListener('input',e=>{state.search=e.target.value;persist();render();$('searchInput').focus();});
  $('sortSelect').onchange=e=>{state.sort=e.target.value;persist();render();}; $('focusToggle').onclick=()=>{state.focus=!state.focus;persist();render();};
  $('soundToggle').onclick=()=>{state.sound=!state.sound;$('soundToggle').setAttribute('aria-pressed',String(state.sound));persist();toast(state.sound?'UI sound enabled.':'UI sound muted.');};
  $('taskTitle').addEventListener('input',()=>{if($('taskTitle').value)setBotMood('excited');});
  document.querySelector('.priority-select').addEventListener('mouseenter',()=>setBotMood('curious',900));
  document.addEventListener('dragstart',()=>setBotMood('curious',1000),true);
  document.addEventListener('click',e=>{const button=e.target.closest('button');if(button&&!button.disabled)animateButton(button);},true);
  $('clearCompleted').onclick=()=>{const removed=state.tasks.filter(t=>t.done);if(!removed.length)return;$('clearCompleted').disabled=true;document.querySelectorAll('.task-card.completed').forEach((el,i)=>{el.style.animationDelay=`${i*55}ms`;el.classList.add('leaving');});setTimeout(()=>{state.tasks=state.tasks.filter(t=>!t.done);persist();render();toast(`${removed.length} completed mission${removed.length===1?'':'s'} cleared.`,()=>{state.tasks=[...state.tasks,...removed];});},Math.min(900,420+removed.length*55));};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.activeElement.blur?.();return;}if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='/'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();$('searchInput').focus();}if(e.key.toLowerCase()==='n'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName))$('taskTitle').focus();if(e.key.toLowerCase()==='f'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName))$('focusToggle').click();if(e.key.toLowerCase()==='m'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName))$('soundToggle').click();});
  document.addEventListener('pointermove',e=>{followCursor.point={x:e.clientX,y:e.clientY};setBotMood.last=Date.now();document.documentElement.style.setProperty('--mx',`${e.clientX/innerWidth*100}%`);document.documentElement.style.setProperty('--my',`${e.clientY/innerHeight*100}%`);},{passive:true});
  document.addEventListener('pointerdown',e=>{followCursor.point={x:e.clientX,y:e.clientY};setBotMood.last=Date.now();},{passive:true});
  const glassKey = $('glassKey');
  if (glassKey && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.addEventListener('pointermove',e=>{
      const r=glassKey.getBoundingClientRect(), dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2), near=Math.max(0,1-Math.hypot(dx,dy)/440);
      glassKey.style.setProperty('--rx',`${12-Math.max(-1,Math.min(1,dy/170))*13}deg`);
      glassKey.style.setProperty('--ry',`${-18+Math.max(-1,Math.min(1,dx/190))*18}deg`);
      glassKey.style.setProperty('--dx',`${Math.max(-8,Math.min(8,dx/46))*near}px`);
      glassKey.style.setProperty('--dy',`${Math.max(-7,Math.min(7,dy/52))*near}px`);
      glassKey.style.setProperty('--lx',`${Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100))}%`);
      glassKey.style.setProperty('--ly',`${Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))}%`);
    },{passive:true});
    document.addEventListener('pointerdown',e=>{const r=glassKey.getBoundingClientRect();if(e.clientX>=r.left-35&&e.clientX<=r.right+35&&e.clientY>=r.top-35&&e.clientY<=r.bottom+35){glassKey.classList.add('pressed');setTimeout(()=>glassKey.classList.remove('pressed'),190);}},{passive:true});
  }
  load(); $('sortSelect').value=state.sort; $('searchInput').value=state.search; $('focusToggle').setAttribute('aria-pressed',String(state.focus)); $('soundToggle').setAttribute('aria-pressed',String(state.sound)); $('taskDue').value=future(60); clock(); setInterval(clock,1000); render(); persist(); requestAnimationFrame(followCursor);
})();
