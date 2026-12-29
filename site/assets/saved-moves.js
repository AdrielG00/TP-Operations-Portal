(function(root){
'use strict';
const el=id=>document.getElementById(id);
const host=el('tp-saved-moves');
if(!host)return;
const move=el('ers-move');
const department=move?'ers':'specialty';
const key='tp.portal.saved-moves.v1.'+department;
host.innerHTML='<h2>Saved moves</h2><p>Moves save automatically on this browser after you enter a move number. Reconfirm payment and external approvals after reopening.</p><div class="tp-save-grid"><label>Move number<input id="tp-save-number" maxlength="80" autocomplete="off" placeholder="Enter move number"></label><label>Search saved moves<input id="tp-save-search" autocomplete="off" placeholder="Search by move number"></label><label>Saved drafts<select id="tp-save-list" size="3" aria-label="Saved drafts"></select></label></div><div class="tp-save-actions"><button type="button" id="tp-save-write">Save move now</button><button type="button" id="tp-save-load">Open selected move</button><button type="button" id="tp-save-delete">Delete selected move</button></div><p id="tp-save-status" role="status" aria-live="polite"></p>';
const number=el('tp-save-number'),search=el('tp-save-search'),list=el('tp-save-list'),status=el('tp-save-status');
const numberInput=move||number;
if(move)number.closest('label').hidden=true;
let baseline=null,active='',deleted='',busy=false,timer;
const message=value=>{status.textContent=value;};
function records(){
  const raw=localStorage.getItem(key);
  if(raw===null)return [];
  const items=JSON.parse(raw);
  if(!Array.isArray(items)||items.some(item=>!item||item.version!==1||typeof item.id!=='string'||!item.snapshot)){
    throw Error('Saved moves could not be read. Existing storage was not overwritten.');
  }
  return items;
}
function snapshot(){
  return {
    number:numberInput.value.trim(),kind:el('tp-unit-kind').value,
    native:root.TPSavedNative.read(),boat:root.TPSavedBoat.read(),
    workspace:root.TPSavedWorkspace.read(),stage:root.TPGuided?.stage()??0,...(department==='ers'?{sceneStageVersion:14}:{})
  };
}
function nativeAnswers(data){
  const fields=data.workspace.fields||{};
  const fromManual=department==='ers'?fields['ers-input-source']==='manual':data.workspace.manual===true;
  if(data.kind!=='standard'||!fromManual||data.native.vehicleType)return data.native;
  const ids=department==='ers'
    ? {unitDescription:'ers-m-unit',serviceType:'ers-m-service',vehicleType:'ers-m-type',miles:'ers-m-miles',hitchType:'ers-m-hitch',length:'ers-m-length'}
    : {unitDescription:'sq-manual-unit',serviceType:'sq-service',vehicleType:'sq-type',miles:'sq-miles',hitchType:'sq-hitch',length:'sq-length'};
  const answers={...data.native};
  for(const [name,id] of Object.entries(ids)){
    if(!answers[name]&&typeof fields[id]==='string')answers[name]=fields[id];
  }
  // Legacy calculator fields are intake details only and do not confirm vehicle safety.
  if(!['tow','split-tow'].includes(answers.serviceType))answers.serviceType='';
  return answers;
}
function refresh(selected=list.value){
  const query=search.value.trim().toLowerCase();
  list.replaceChildren();
  for(const record of records().filter(item=>item.id.toLowerCase().includes(query)).sort((a,b)=>String(b.updated).localeCompare(String(a.updated)))){
    const option=document.createElement('option');
    option.value=record.id;
    option.textContent=record.id+' | '+new Date(record.updated).toLocaleString();
    list.append(option);
  }
  list.value=selected;
  updateButtons();
}
function updateButtons(){
  el('tp-save-load').disabled=busy||!list.value;
  el('tp-save-delete').disabled=busy||!list.value;
  el('tp-save-write').disabled=busy;
}
function save(explicit=false){
  clearTimeout(timer);
  if(busy||!root.TPSavedNative||!root.TPSavedBoat||!root.TPSavedWorkspace)return;
  const data=snapshot(),id=data.number;
  if(!id){
    if(explicit){message('Enter a move number before saving.');numberInput.focus();}
    return;
  }
  if(id===deleted&&!explicit)return;
  const signature=JSON.stringify(data);
  if(signature===baseline&&!explicit)return;
  const items=records();
  const index=items.findIndex(item=>item.id===id);
  if(index>=0&&active!==id){
    if(!explicit){message('Move '+id+' already exists. Open it from Saved moves to resume.');return;}
    if(!root.confirm('Replace the saved draft for move '+id+'?'))return;
  }
  const record={version:1,id,updated:new Date().toISOString(),snapshot:data};
  if(index>=0)items[index]=record;
  else items.push(record);
  localStorage.setItem(key,JSON.stringify(items));
  active=id;
  deleted='';
  baseline=signature;
  refresh(list.value||id);
  message('Saved move '+id+' on this browser.');
}
function guarded(action){
  return async()=>{
    try{await action();}
    catch(error){message('Unable to complete: '+error.message);}
  };
}
const auto=guarded(()=>save());
function schedule(){
  if(busy)return;
  clearTimeout(timer);
  timer=setTimeout(auto,200);
}
let oldNumber='';
function numberEdited(){
  const id=numberInput.value.trim();
  if(oldNumber!==id&&id!==active)active='';
  oldNumber=id;
  schedule();
}
numberInput.addEventListener('input',numberEdited);
numberInput.addEventListener('change',auto);
for(const event of ['input','change']){
  document.addEventListener(event,ev=>{if(ev.target!==numberInput&&!host.contains(ev.target))schedule();});
}
for(const event of ['tp-ers-unit','tp-specialty-unit','tp-unit-kind-change','tp-workflow-stage'])root.addEventListener(event,schedule);
document.addEventListener('click',ev=>{if(ev.target.closest('#tp-accident button, a[href="#tp-accident"]'))schedule();});
search.addEventListener('input',guarded(()=>refresh()));
list.addEventListener('change',updateButtons);
el('tp-save-write').addEventListener('click',guarded(()=>save(true)));
el('tp-save-load').addEventListener('click',guarded(async()=>{
  const id=list.value;
  if(!id||busy)return;
  save();
  const record=records().find(item=>item.id===id);
  if(!record)throw Error('Draft no longer exists.');
  const data=record.snapshot;
  if(!data.native||!data.boat||!data.workspace||!['standard','boat'].includes(data.kind))throw Error('Invalid draft.');
  busy=true;
  updateButtons();
  try{
    root.TPSavedWorkspace.prepare?.();
    root.TPSavedBoat.setKind(data.kind);
    await Promise.race([
      root.TPSavedNative.restore(nativeAnswers(data)),
      new Promise((_,reject)=>setTimeout(()=>reject(Error('VCR restore timed out. Reopen the page and try again.')),5000))
    ]);
    if(data.kind==='boat')root.TPSavedBoat.restore(data.boat);
    root.TPSavedWorkspace.restore(data.workspace);
    numberInput.value=id;
    oldNumber=id;
    active=id;
    deleted='';
    root.dispatchEvent(new CustomEvent('tp-move-opened',{detail:{stage:data.stage,sceneStageVersion:data.sceneStageVersion}}));
    baseline=JSON.stringify(snapshot());
    message('Opened move '+id+'. Reconfirm payment and external approvals as applicable.');
  }finally{
    busy=false;
    refresh(id);
  }
}));
el('tp-save-delete').addEventListener('click',guarded(()=>{
  const id=list.value;
  if(!id||busy||!root.confirm('Delete saved draft '+id+' from this browser?'))return;
  localStorage.setItem(key,JSON.stringify(records().filter(item=>item.id!==id)));
  if(numberInput.value.trim()===id){deleted=id;active='';baseline=null;}
  refresh('');
  message('Deleted saved move '+id+'.');
}));
root.TPSavedMoves={canReset:()=>{
  if(busy)return false;
  try{save();}
  catch(error){message('Unable to save before starting a new move: '+error.message);return false;}
  active='';
  oldNumber='';
  deleted='';
  numberInput.value='';
  baseline=null;
  message('New move. Enter a move number to save automatically.');
  return true;
}};
root.addEventListener('pagehide',auto);
root.addEventListener('storage',ev=>{
  if(ev.key!==key)return;
  guarded(()=>{
    if(active&&!records().some(item=>item.id===active)){deleted=active;active='';}
    refresh();
  })();
});
guarded(()=>refresh())();
})(window);

