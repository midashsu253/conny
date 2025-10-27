// Cony no-auth minimal app
const STORAGE_KEY = 'cony_noauth_v1';
let clients = [];
const VERSION_META = {
  pre:{key:'pre',code:'60107',name:'學前版',color:getComputedStyle(document.documentElement).getPropertyValue('--pre').trim(),perMonth:1,remindAt:5,baseDate:'2025-10-01',basePeriod:154},
  basic:{key:'basic',code:'60108',name:'初階版',color:getComputedStyle(document.documentElement).getPropertyValue('--basic').trim(),perMonth:2,remindAt:10,baseDate:'2025-10-01',basePeriod:549},
  adv:{key:'adv',code:'60109',name:'進階版',color:getComputedStyle(document.documentElement).getPropertyValue('--adv').trim(),perMonth:2,remindAt:10,baseDate:'2025-10-01',basePeriod:534}
};

function uid(){ return 'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function todayStr(){ return new Date().toISOString().split('T')[0]; }
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(clients)); }
function load(){ const raw = localStorage.getItem(STORAGE_KEY); if(raw) clients = JSON.parse(raw); else clients = []; render(); }

function periodFor(versionKey,dateStr){ const v=VERSION_META[versionKey]; const d=new Date(dateStr+'T00:00:00'); const base=new Date(v.baseDate+'T00:00:00'); if(v.perMonth===1){ const months=(d.getFullYear()-base.getFullYear())*12 + (d.getMonth()-base.getMonth()); return v.basePeriod + months; } else { const months=(d.getFullYear()-base.getFullYear())*12 + (d.getMonth()-base.getMonth()); const half=(d.getDate()>=15)?1:0; return v.basePeriod + months*2 + half; } }

function monthsRemaining(versionKey,clientVersion){ const endP = clientVersion.startPeriod + (clientVersion.periodCount-1); const nowP = periodFor(versionKey, todayStr()); return endP - nowP; }

function render(){
  const grid = document.getElementById('grid'); grid.innerHTML='';
  if(clients.length===0){ document.getElementById('empty').style.display='block'; return; } document.getElementById('empty').style.display='none';
  clients.forEach(c=>{
    const el = document.createElement('div'); el.className='cardItem'; el.dataset.id=c.id;
    el.innerHTML = `<div class="name">${escape(c.name)}</div><div class="phone">${escape(c.phone)}</div>`;
    const verDiv = document.createElement('div'); verDiv.className='versions';
    if(c.versions && c.versions.length>0){
      const slices = c.versions.length;
      c.versions.forEach(v=>{ const s=document.createElement('div'); s.className='slice'; s.style.width=(100/slices)+'%'; s.style.background=v.color; verDiv.appendChild(s); });
    }
    el.appendChild(verDiv);
    if(c.notes){ const n=document.createElement('div'); n.className='notes'; n.textContent=c.notes; el.appendChild(n); }
    // reminders
    if(c.versions){ c.versions.forEach(v=>{ const rem = monthsRemaining(v.key,v); if(rem <= v.remindAt){ const r=document.createElement('div'); r.className='reminder'; r.textContent=`🔔 ${v.name} 剩 ${rem} 期`; el.appendChild(r); } }); }
    el.addEventListener('click', ()=> openModal(c.id));
    el.draggable=true; el.addEventListener('dragstart', e=> e.dataTransfer.setData('text/plain', c.id));
    grid.appendChild(el);
  });
  makeDroppable();
}

function escape(s){ return (s||'').toString().replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

document.getElementById('addBtn').addEventListener('click', ()=> openModal());
document.getElementById('cancelBtn').addEventListener('click', closeModal);
document.getElementById('saveBtn').addEventListener('click', saveModal);
document.getElementById('importBtn').addEventListener('click', ()=>{ const inp=document.createElement('input'); inp.type='file'; inp.accept='.json'; inp.onchange=async e=>{ const f=e.target.files[0]; if(!f) return; const txt=await f.text(); try{ const arr=JSON.parse(txt); if(Array.isArray(arr)){ arr.forEach(item=>{ const idx=clients.findIndex(c=>c.phone===item.phone); if(idx>=0){ const t=clients[idx]; t.notes = (t.notes||'') + ' | ' + (item.notes||''); } else clients.unshift(item); }); save(); render(); alert('匯入完成'); } else alert('格式錯誤'); } catch(e){ alert('匯入失敗'); } }; inp.click(); });
document.getElementById('exportBtn').addEventListener('click', ()=>{ const blob=new Blob([JSON.stringify(clients)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='cony_export.json'; a.click(); URL.revokeObjectURL(a.href); });

function openModal(id){
  document.getElementById('modal').classList.remove('hidden');
  document.getElementById('modalTitle').textContent = id ? '編輯客戶' : '新增客戶';
  document.getElementById('name').value=''; document.getElementById('phone').value=''; document.getElementById('bday').value=''; document.getElementById('notes').value='';
  document.getElementById('v_pre').checked=false; document.getElementById('v_basic').checked=false; document.getElementById('v_adv').checked=false;
  document.getElementById('modal').dataset.edit = id||'';
  if(id){ const c = clients.find(x=>x.id===id); if(c){ document.getElementById('name').value=c.name; document.getElementById('phone').value=c.phone; document.getElementById('bday').value=c.bday||''; document.getElementById('notes').value=c.notes||''; if(c.versions){ c.versions.forEach(v=> document.getElementById('v_'+v.key).checked=true); } } }
}

function closeModal(){ document.getElementById('modal').classList.add('hidden'); }

function saveModal(){
  const edit = document.getElementById('modal').dataset.edit;
  const name = document.getElementById('name').value.trim();
  const phone = document.getElementById('phone').value.trim();
  if(!name || !phone){ alert('請輸入名字與電話'); return; }
  const notes = document.getElementById('notes').value.trim();
  const bday = document.getElementById('bday').value.trim();
  const highlight = document.querySelector('.color.active') ? document.querySelector('.color.active').dataset.color : '';
  let client;
  if(edit){ client = clients.find(c=>c.id===edit); } else { client = { id: uid(), created: todayStr(), versions:[] }; clients.unshift(client); }
  // merge by phone
  const dup = clients.find(c=>c.phone===phone && c.id!==client.id);
  if(dup){ dup.name = dup.name || name; if(name && dup.name!==name) dup.name = dup.name + ' / ' + name; dup.notes = (dup.notes||'') + (notes? ' | '+notes : ''); save(); render(); closeModal(); alert('已合併相同電話資料'); return; }
  client.name = name; client.phone = phone; client.notes = notes; client.bday = bday; client.highlight = highlight;
  client.versions = [];
  if(document.getElementById('v_pre').checked){ const start=document.getElementById('bday').value||todayStr(); client.versions.push({key:'pre',startDate:start,startPeriod:periodFor('pre',start),periodCount:12,color:VERSION_META.pre.color,remindAt:VERSION_META.pre.remindAt}); }
  if(document.getElementById('v_basic').checked){ const start=document.getElementById('bday').value||todayStr(); client.versions.push({key:'basic',startDate:start,startPeriod:periodFor('basic',start),periodCount:24,color:VERSION_META.basic.color,remindAt:VERSION_META.basic.remindAt}); }
  if(document.getElementById('v_adv').checked){ const start=document.getElementById('bday').value||todayStr(); client.versions.push({key:'adv',startDate:start,startPeriod:periodFor('adv',start),periodCount:24,color:VERSION_META.adv.color,remindAt:VERSION_META.adv.remindAt}); }
  save(); closeModal(); render();
}

function makeDroppable(){
  const trash = document.getElementById('trash');
  trash.addEventListener('dragover', e=> e.preventDefault());
  trash.addEventListener('drop', e=>{ e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); const idx = clients.findIndex(c=>c.id===id); if(idx>=0){ const [r]=clients.splice(idx,1); save(); render(); alert('已移至回收桶'); } });
  const grid = document.getElementById('grid');
  grid.addEventListener('dragover', e=> e.preventDefault());
  grid.addEventListener('drop', e=>{ e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); const after = getDropAfter(grid, e.clientY); const item = clients.find(c=>c.id===id); if(!item) return; const oldIdx = clients.findIndex(c=>c.id===id); if(oldIdx>=0) clients.splice(oldIdx,1); const insertAt = after? clients.findIndex(c=>c.id===after.dataset.id) : clients.length; if(insertAt<0) clients.push(item); else clients.splice(insertAt,0,item); save(); render(); });
}

function getDropAfter(container, y){
  const els = [...container.querySelectorAll('.cardItem:not(.dragging)')];
  return els.reduce((closest, child)=>{ const box = child.getBoundingClientRect(); const offset = y - box.top - box.height/2; if(offset<0 && offset>closest.offset) return {offset:offset, element:child}; else return closest; }, {offset:-Infinity}).element;
}

function init(){ load(); document.getElementById('search').addEventListener('input', ()=> render()); }

window.addEventListener('DOMContentLoaded', init);
