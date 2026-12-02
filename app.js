(() => {
  const STORAGE_KEY = 'daylight.tasks.v1';
  const NOTIFY_KEY = 'daylight.notifications.v1';
  const $ = id => document.getElementById(id);
  const state = {tasks: [], filter: 'all', toastTimer: null, sent: new Set()};
  const date = new Date();
  const dateLabel = new Intl.DateTimeFormat(undefined, {weekday:'long', month:'long', day:'numeric', year:'numeric'}).format(date);
  $('dateLabel').textContent = dateLabel;
  $('stampDay').textContent = date.getDate();
  $('stampMonth').textContent = new Intl.DateTimeFormat(undefined,{month:'short'}).format(date);
  const hour = date.getHours();
  $('greeting').firstChild.textContent = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  $('taskDue').value = toLocalInput(new Date(Date.now() + 60 * 60 * 1000));

  function toLocalInput(d) {
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0,16);
  }
  function load() {
    try { const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); state.tasks = Array.isArray(data) ? data.filter(t => t && typeof t.title === 'string' && t.due) : []; }
    catch { state.tasks = []; }
  }
  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks)); render(); }
  function sameDay(a,b) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }
  function displayDue(value) {
    const d = new Date(value), now = new Date();
    if (sameDay(d,now)) return `Today, ${new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(d)}`;
    const tomorrow = new Date(now); tomorrow.setDate(now.getDate()+1);
    if (sameDay(d,tomorrow)) return `Tomorrow, ${new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(d)}`;
    return new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(d);
  }
  function isToday(t) { return sameDay(new Date(t.due),new Date()); }
  function getVisible() {
    let tasks = state.tasks.filter(t => {
      if (state.filter==='today') return isToday(t) && !t.done;
      if (state.filter==='upcoming') return !t.done && new Date(t.due).getTime()>Date.now() && !isToday(t);
      if (state.filter==='done') return !!t.done;
      return state.filter==='all' ? !t.done : false;
    });
    const mode = $('sortSelect').value;
    tasks.sort((a,b) => mode==='priority' ? ({high:0,medium:1,low:2}[a.priority]-{high:0,medium:1,low:2}[b.priority]) || new Date(a.due)-new Date(b.due) : mode==='created' ? b.created-a.created : new Date(a.due)-new Date(b.due));
    return tasks;
  }
  function render() {
    const open = state.tasks.filter(t=>!t.done), done = state.tasks.filter(t=>t.done).length;
    $('allCount').textContent = open.length;
    $('todayCount').textContent = open.filter(isToday).length;
    const todays = open.filter(isToday), todaysDone = state.tasks.filter(t=>t.done&&isToday(t)).length;
    const percent = todays.length+todaysDone ? Math.round(todaysDone/(todays.length+todaysDone)*100) : 0;
    $('progressBar').style.width = `${percent}%`; $('progressPercent').textContent = `${percent}%`;
    $('progressTitle').textContent = percent===100 && (todays.length+todaysDone)>0 ? 'Look at you, all done!' : 'Your day is yours to shape';
    $('progressText').textContent = todays.length+todaysDone ? `${todaysDone} of ${todays.length+todaysDone} tasks done today` : 'Add a task and make a little progress.';
    const titles = {all:['MAKE IT HAPPEN','Your tasks'],today:['ONE DAY AT A TIME','Today'],upcoming:['AHEAD OF THE DAY','Upcoming'],done:['LOOK HOW FAR YOU’VE COME','Completed']};
    $('sectionEyebrow').textContent=titles[state.filter][0]; $('sectionTitle').childNodes[0].textContent=titles[state.filter][1]+' ';
    const visible = getVisible(); $('taskTotal').textContent=visible.length;
    const list=$('taskList'); list.replaceChildren();
    for(const task of visible) {
      const card=document.createElement('article'); card.className=`task-card${task.done?' completed':''}`;
      const check=document.createElement('button'); check.className='check-button'; check.type='button'; check.setAttribute('aria-label',task.done?'Mark task incomplete':'Complete task'); check.textContent=task.done?'✓':''; check.onclick=()=>{task.done=!task.done;save();};
      const body=document.createElement('div'); body.className='task-body';
      const title=document.createElement('div'); title.className='task-title'; title.textContent=task.title;
      const meta=document.createElement('div'); meta.className='task-meta';
      const deadline=document.createElement('span'); deadline.className='task-deadline'; deadline.textContent=`◷  ${displayDue(task.due)}`;
      if(!task.done && new Date(task.due)<new Date()) deadline.classList.add('overdue'); else if(!task.done && new Date(task.due)-Date.now()<3600000) deadline.classList.add('soon');
      const priority=document.createElement('span'); priority.className='task-priority'; priority.innerHTML=`<i class="priority-dot ${task.priority}"></i>${task.priority} priority`;
      meta.append(deadline,priority); body.append(title,meta);
      const del=document.createElement('button'); del.className='delete-button'; del.type='button'; del.setAttribute('aria-label',`Delete ${task.title}`); del.textContent='×'; del.onclick=()=>{state.tasks=state.tasks.filter(t=>t.id!==task.id); save(); toast('Task removed');};
      card.append(check,body,del); list.append(card);
    }
    $('emptyState').hidden=visible.length>0;
    const emptyCopy={all:'Nothing on your list yet. Add a task above and make today yours.',today:'No tasks due today. Enjoy a little breathing room.',upcoming:'Nothing coming up yet. Add a task whenever you’re ready.',done:'Your completed tasks will find a home here.'};
    $('emptyCopy').textContent=emptyCopy[state.filter];
  }
  function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('visible'); clearTimeout(state.toastTimer); state.toastTimer=setTimeout(()=>el.classList.remove('visible'),2600); }
  $('taskForm').addEventListener('submit',e=>{
    e.preventDefault(); const title=$('taskTitle').value.trim(), due=$('taskDue').value;
    if(!title) return;
    if(!due || new Date(due).getTime()<Date.now()-60000){ toast('Choose a future due date and time.'); $('taskDue').focus(); return; }
    state.tasks.push({id:crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`,title,due:new Date(due).toISOString(),priority:$('taskPriority').value,done:false,created:Date.now()});
    state.filter='all'; document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));
    $('taskTitle').value=''; $('taskDue').value=toLocalInput(new Date(Date.now()+3600000)); save(); $('taskTitle').focus(); toast('Task added to your day');
  });
  document.querySelectorAll('.nav-item').forEach(button=>button.addEventListener('click',()=>{state.filter=button.dataset.filter;document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b===button));render();}));
  $('sortSelect').addEventListener('change',render);
  $('notifyButton').addEventListener('click',async()=>{
    if(!('Notification' in window)){toast('Notifications are not supported in this browser.');return;}
    if(Notification.permission==='granted'){toast('Reminders are already turned on.');return;}
    const permission=await Notification.requestPermission();
    if(permission==='granted'){localStorage.setItem(NOTIFY_KEY,'on');toast('Reminders are on while Daylight is open.');}
    else toast('Notifications were not enabled. You can change this in browser settings.');
    updateNotifyButton();
  });
  function updateNotifyButton(){const b=$('notifyButton'); if(!('Notification'in window)){b.innerHTML='<span>♧</span> Reminders unavailable';b.disabled=true;} else if(Notification.permission==='granted'){b.innerHTML='<span>✓</span> Reminders are on';} }
  function checkReminders(){
    if(!('Notification'in window)||Notification.permission!=='granted')return;
    const now=Date.now();
    for(const t of state.tasks){const due=new Date(t.due).getTime();if(!t.done&&due>now&&due-now<60000&&!state.sent.has(t.id)){new Notification('Due soon · Daylight',{body:t.title,tag:t.id});state.sent.add(t.id);} }
  }
  load(); updateNotifyButton(); render(); setInterval(checkReminders,15000);
})();
