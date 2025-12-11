// Simple client-side demo app
const SAMPLE = {
  users: [
    {username:'admin', password:'admin', role:'admin'},
    {username:'user1', password:'pass1', role:'user'}
  ],
  tasks: [
    {id:1, name:'Welcome task', assignedTo:'user1', status:'todo', editableByAssigned:true},
    {id:2, name:'Admin-only task', assignedTo:'user1', status:'inprogress', editableByAssigned:false}
  ],
  logs: []
};

function now(){ return new Date().toISOString(); }

// Storage helpers
function getState(){ return JSON.parse(localStorage.getItem('tm_state') || 'null') || null; }
function saveState(state){ localStorage.setItem('tm_state', JSON.stringify(state)); }

function resetSample(){
  const state = {...SAMPLE, logs:[{ts: now(), actor:'system', action:'reset', details:'sample data loaded'}]};
  saveState(state);
  renderLogin();
  alert('Sample data reset.');
}

function ensureState(){
  let s = getState();
  if(!s){
    resetSample();
    s = getState();
  }
  return s;
}

// Auth
function login(u,p){
  const s = ensureState();
  const user = s.users.find(x=>x.username===u && x.password===p);
  if(!user) return null;
  addLog(user.username, 'login', `user logged in`);
  return user;
}

function logout(){
  const cur = getCurrentUser();
  if(cur) addLog(cur.username,'logout','user logged out');
  localStorage.removeItem('tm_current_user');
  renderLogin();
}

function setCurrentUser(user){ localStorage.setItem('tm_current_user', JSON.stringify(user)); }
function getCurrentUser(){ return JSON.parse(localStorage.getItem('tm_current_user') || 'null'); }

function addLog(actor, action, details){
  const s = ensureState();
  s.logs = s.logs || [];
  s.logs.unshift({ts: now(), actor, action, details});
  saveState(s);
  renderLog();
}

// UI rendering
function renderLogin(){
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('login-section').classList.remove('hidden');
  document.getElementById('login-username').value='';
  document.getElementById('login-password').value='';
}

function renderDashboard(){
  const user = getCurrentUser();
  if(!user){ renderLogin(); return; }
  document.getElementById('login-section').classList.add('hidden');
  document.getElementById('dashboard').classList.remove('hidden');
  document.getElementById('welcome').innerText = `Signed in as ${user.username} (${user.role})`;

  if(user.role==='admin'){
    document.getElementById('admin-panels').classList.remove('hidden');
    document.getElementById('user-panel').classList.add('hidden');
    renderUsers();
    renderTasks();
    renderLog();
  }else{
    document.getElementById('admin-panels').classList.add('hidden');
    document.getElementById('user-panel').classList.remove('hidden');
    renderUserTasks(user.username);
  }
}

// Users management (admin)
function renderUsers(){
  const s = ensureState();
  const wrap = document.getElementById('users-wrap');
  wrap.innerHTML='';
  s.users.forEach(u=>{
    const el = document.createElement('div');
    el.innerHTML = `<div>${u.username} <span class="muted">(${u.role})</span></div>`;
    const actions = document.createElement('div');
    const btnDel = document.createElement('button'); btnDel.innerText='Delete'; btnDel.className='small-btn';
    btnDel.onclick = ()=>{ if(!confirm('Delete user '+u.username+'?')) return; s.users = s.users.filter(x=>x.username!==u.username); saveState(s); addLog('admin','delete_user',u.username); renderUsers(); renderTasks(); };
    actions.appendChild(btnDel);
    el.appendChild(actions);
    wrap.appendChild(el);
  });
}

// Tasks management (admin)
function renderTasks(){
  const s = ensureState();
  const wrap = document.getElementById('tasks-wrap');
  wrap.innerHTML='';
  s.tasks.forEach(t=>{
    const el = document.createElement('div');
    el.innerHTML = `<div>
      <strong>${t.name}</strong><br/>
      <span class="muted">Assigned: ${t.assignedTo || '(unassigned)'} — Status: ${t.status} — AssignedCanEdit: ${t.editableByAssigned ? 'yes' : 'no'}</span>
    </div>`;
    const actions = document.createElement('div');
    const btnEdit = document.createElement('button'); btnEdit.innerText='Edit'; btnEdit.className='small-btn'; btnEdit.onclick = ()=> editTask(t.id);
    const btnDel = document.createElement('button'); btnDel.innerText='Delete'; btnDel.className='small-btn'; btnDel.style.marginLeft='6px'; btnDel.onclick = ()=>{ if(!confirm('Delete task?')) return; s.tasks = s.tasks.filter(x=>x.id!==t.id); saveState(s); addLog('admin','delete_task',t.name); renderTasks(); renderUserTasks(); };
    actions.appendChild(btnEdit); actions.appendChild(btnDel);
    el.appendChild(actions);
    wrap.appendChild(el);
  });
}

function editTask(id){
  const s = ensureState();
  const t = s.tasks.find(x=>x.id===id);
  const newName = prompt('Task name', t.name);
  if(newName===null) return;
  const newAssigned = prompt('Assign to (username, empty for unassigned)', t.assignedTo || '');
  if(newAssigned===null) return;
  const newStatus = prompt('Status (todo, inprogress, done)', t.status);
  if(newStatus===null) return;
  const newEditable = confirm('Allow assigned user to change status? (OK = yes)');
  t.name = newName.trim() || t.name;
  t.assignedTo = newAssigned.trim() || '';
  t.status = newStatus.trim() || t.status;
  t.editableByAssigned = !!newEditable;
  saveState(s);
  addLog('admin','edit_task', `Edited ${t.name}`);
  renderTasks();
  renderUserTasks();
}

// User tasks view
function renderUserTasks(username){
  const s = ensureState();
  const wrap = document.getElementById('user-tasks-wrap');
  wrap.innerHTML='';
  const tasks = s.tasks.filter(t=>t.assignedTo===username);
  if(tasks.length===0){ wrap.innerHTML='<p class="muted">No tasks assigned.</p>'; return; }
  tasks.forEach(t=>{
    const el = document.createElement('div');
    el.className='user-task';
    const left = document.createElement('div');
    left.innerHTML = `<div><strong>${t.name}</strong></div><div class="muted">Status: ${t.status}</div>`;
    const right = document.createElement('div');
    if(t.editableByAssigned){
      const sel = document.createElement('select');
      ['todo','inprogress','done'].forEach(opt=>{ const o=document.createElement('option'); o.value=o.innerText=opt; if(opt===t.status) o.selected=true; sel.appendChild(o); });
      const btn = document.createElement('button'); btn.innerText='Save'; btn.className='small-btn'; btn.onclick = ()=>{
        const old = t.status;
        t.status = sel.value;
        saveState(s);
        addLog(username,'change_status', `${t.name}: ${old} -> ${t.status}`);
        renderUserTasks(username);
      };
      right.appendChild(sel); right.appendChild(btn);
    }else{
      right.innerHTML = `<span class="muted">No permission to change</span>`;
    }
    el.appendChild(left); el.appendChild(right);
    wrap.appendChild(el);
  });
}

// Logs
function renderLog(){
  const s = ensureState();
  const wrap = document.getElementById('log-wrap');
  wrap.innerHTML='';
  (s.logs || []).slice(0,200).forEach(l=>{
    const line = document.createElement('div');
    line.innerHTML = `<div><strong>${l.actor}</strong> — <span class="muted">${l.action}</span></div><div class="muted">${new Date(l.ts).toLocaleString()}</div><div>${l.details || ''}</div>`;
    line.style.padding = '.4rem 0'; line.style.borderBottom = '1px dashed #eee';
    wrap.appendChild(line);
  });
}

// Buttons
document.addEventListener('DOMContentLoaded', ()=>{
  ensureState();
  const cur = getCurrentUser();
  if(cur) renderDashboard(); else renderLogin();

  document.getElementById('btn-login').onclick = ()=>{
    const u = document.getElementById('login-username').value.trim();
    const p = document.getElementById('login-password').value.trim();
    const user = login(u,p);
    if(!user){ alert('Invalid credentials'); return; }
    setCurrentUser(user);
    renderDashboard();
  };

  document.getElementById('btn-logout').onclick = ()=>{ logout(); };

  document.getElementById('btn-reset-sample').onclick = ()=>{ if(confirm('Reset sample data? This will overwrite current saved data.')) resetSample(); };

  document.getElementById('btn-add-user').onclick = ()=>{
    const s = ensureState();
    const u = document.getElementById('new-username').value.trim();
    const p = document.getElementById('new-password').value;
    const r = document.getElementById('new-role').value;
    if(!u || !p){ alert('username and password required'); return; }
    if(s.users.find(x=>x.username===u)){ alert('username exists'); return; }
    s.users.push({username:u,password:p,role:r});
    saveState(s);
    addLog('admin','add_user', u);
    renderUsers();
    document.getElementById('new-username').value=''; document.getElementById('new-password').value='';
  };

  document.getElementById('btn-add-task').onclick = ()=>{
    const s = ensureState();
    const name = document.getElementById('new-task-name').value.trim();
    const assigned = document.getElementById('new-task-assigned').value.trim();
    const status = document.getElementById('new-task-status').value;
    const editable = document.getElementById('new-task-editable').checked;
    if(!name){ alert('task name required'); return; }
    const id = (s.tasks.reduce((m,t)=>Math.max(m,t.id),0) || 0) + 1;
    s.tasks.push({id, name, assignedTo: assigned || '', status, editableByAssigned: !!editable});
    saveState(s);
    addLog('admin','add_task', name);
    document.getElementById('new-task-name').value=''; document.getElementById('new-task-assigned').value=''; document.getElementById('new-task-editable').checked=false;
    renderTasks(); renderUserTasks(assigned);
  };

  document.getElementById('btn-clear-log').onclick = ()=>{ if(!confirm('Clear log?')) return; const s=ensureState(); s.logs=[]; saveState(s); renderLog(); };
});
