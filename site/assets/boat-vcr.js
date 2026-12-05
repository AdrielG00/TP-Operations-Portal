/* Shared conditional boat VCR. No session or local persistence. */
(function(root){
'use strict';
const e=id=>document.getElementById(id),esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options={position:[['trailer','On its own trailer'],['land','On land — no trailer'],['stands','On stands / blocks / cradle'],['water','In water']],yesNo:[['yes','Yes'],['no','No'],['unknown','Unknown / not confirmed']],assistance:[['yes','Yes — equipment and free assistance confirmed'],['no','No — vendor must perform service'],['unknown','Not confirmed — vendor must perform service']]};
const fields=[
 ['description','Boat type / description','text','e.g. 32-ft center console'],['position','Current boat position','select',options.position],['length','Boat length (ft)','number'],['beam','Boat beam / width (ft)','number'],['height','Boat height before adding vendor trailer (ft)','number'],['miles','Loaded miles','number'],['trailerLength','Overall combined boat and trailer length (ft)','number'],['towability','Can the existing trailer be safely pulled?','select',options.yesNo],['hitch','Hitch type','select',['Ball','Fifth Wheel','Pintle','Gooseneck'].map(x=>[x,x])],['towConfirmed',root.TPBoat.attestation,'checkbox'],['trailerDamage','Trailer disablement / damage affecting pulling','text'],['hullDamage','Hull or structural damage affecting lifting, loading or transport?','select',options.yesNo],['hullDetails','Hull / structural damage details','text'],['access','Pickup access, lifting or ramp / retrieval conditions','text','Describe access and required loading method'],['permits','Are route-specific oversized permits / escorts required?','select',options.yesNo],['loading','Pickup will provide appropriate equipment and free loading assistance?','select',options.assistance],['unloading','Delivery will provide appropriate equipment and free offloading assistance?','select',options.assistance]
];
const active=(id,f)=>{
 const trailer=f.position==='trailer',pullable=trailer&&f.towability==='yes';
 if(['trailerLength','towability'].includes(id))return trailer;
 if(['hitch','towConfirmed'].includes(id))return pullable;
 if(id==='trailerDamage')return trailer&&f.towability==='no';
 if(id==='hullDetails')return f.hullDamage==='yes';
 if(['loading','unloading'].includes(id))return !!f.position&&!pullable&&(!trailer||f.towability==='no');
 return true;
};
function mount(host,callback,{showPricing=true}={}){
 const prefix=host.id+'-',controls={},wrappers={};let last='';
 host.classList.add('tp-boat-panel');
 const heading=document.createElement('h3');heading.textContent='Boat transportation VCR';host.append(heading);
 const help=document.createElement('p');help.textContent='Record confirmed dimensions and transport condition. Boat height of 12 ft or more triggers oversized TPG; this is an internal pricing rule, not a legal clearance determination. Verify actual loaded dimensions and route requirements with the vendor.';host.append(help);
 const grid=document.createElement('div');grid.className='tp-boat-grid';host.append(grid);
 for(const [id,label,type,opts] of fields){
  const wrap=document.createElement('label');wrap.htmlFor=prefix+id;wrap.className=type==='checkbox'?'tp-boat-check':'tp-boat-field';
  const input=document.createElement(type==='select'?'select':'input');input.id=prefix+id;
  if(type==='select'){for(const [value,title] of [['','Select'],...opts]){const opt=document.createElement('option');opt.value=value;opt.textContent=title;input.append(opt);}}
  else{input.type=type;if(type==='number'){input.min='0';input.step='any';input.inputMode='decimal';}else if(opts)input.placeholder=opts;}
  if(type==='checkbox'){wrap.append(input,document.createTextNode(' '+label));}else{wrap.append(document.createTextNode(label),input);}
  grid.append(wrap);controls[id]=input;wrappers[id]=wrap;
 }
 const flag=document.createElement('p');flag.className='tp-boat-warning';flag.setAttribute('role','status');host.append(flag);
 const result=document.createElement('pre');result.className='tp-boat-result';host.append(result);
 const status=document.createElement('p');status.setAttribute('aria-live','polite');host.append(status);
 function read(){return Object.fromEntries(fields.map(([id,,type])=>[id,type==='checkbox'?controls[id].checked:controls[id].value.trim()]));}
 function render(notify=true){
   let f=read();
   for(const [id,,type] of fields){const show=active(id,f);wrappers[id].hidden=!show;controls[id].disabled=!show;if(!show){if(type==='checkbox')controls[id].checked=false;else controls[id].value='';}}
   f=read();let r;
   try{r=root.TPBoat.calculate(f,root.TPSharedTPG?.getTPG);}catch(err){r={valid:false,missing:[err.message]};}
   flag.textContent=r.oversize?'Oversized TPG applies. Confirm legal loaded dimensions, permits, escorts and all-in vendor cost.':r.pullable?'Pullable trailer: regular department profit rules, no $300 minimum and no $350 loading/offloading additions.':'';
   result.textContent=r.valid?(showPricing?[`Recommended equipment: ${r.equipment}`,...r.breakdown,`Internal TPG limit: ${formatMoney(r.tpg+200)}`,r.specializedBoat?`Boat profit minimum: ${formatMoney(root.TPBoat.profit(r.miles))}`:'Regular department profit rules'].join('\n'):`Recommended equipment: ${r.equipment}\nVerify these requirements against the approved scope and vendor rate.`):'';
   status.textContent=r.valid?'VCR ready for vendor verification.':'Complete: '+(r.missing||[]).join('; ')+'.';
   const state={...r,isBoat:true,boatData:f,fingerprint:JSON.stringify(f),serviceType:'tow',unit:f.description};
   const sig=JSON.stringify(state);if(notify&&sig!==last){last=sig;callback(state);}return state;
 }
 function change(ev){if(ev.target!==controls.towConfirmed)controls.towConfirmed.checked=false;render();}
 host.addEventListener('input',change);host.addEventListener('change',ev=>{if(ev.target.tagName==='SELECT')change(ev);});
 function reset(notify=true){for(const [id,,type] of fields){if(type==='checkbox')controls[id].checked=false;else controls[id].value='';}last='';return render(notify);}
 render(false);return {render,reset,controls};
}
const formatMoney=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'});
root.TPBoatVCR={mount};
// Standard VCR and boat VCR are mutually exclusive; old async events cannot overwrite boat state.
const kind=e('tp-unit-kind'),host=e('tp-boat-vcr');if(!kind||!host)return;
const ers=!!e('ers-vcr-root'),department=ers?'ers':'specialty';
const native=e(ers?'ers-vcr-root':'specialty-unit-root'),event='tp-'+department+'-unit',resetEvent='tp-'+department+'-reset';
function publish(x){if(kind.value==='boat')root.dispatchEvent(new CustomEvent(event,{detail:x}));}
root.addEventListener(event,ev=>{if(kind.value==='boat'&&!ev.detail?.isBoat)ev.stopImmediatePropagation();},true);
const form=mount(host,publish);
root.TPSavedBoat={read:()=>Object.fromEntries(Object.entries(form.controls).map(([k,c])=>[k,c.type==='checkbox'?c.checked:c.value])),restore:data=>{for(const [k,c] of Object.entries(form.controls)){if(c.type==='checkbox')c.checked=!!root.TPGuided&&data[k]===true;else c.value=typeof data[k]==='string'?data[k]:'';}return form.render();}};
root.TPSavedBoat.setKind=value=>{const boat=value==='boat';kind.value=boat?'boat':'standard';native.hidden=boat;host.hidden=!boat;root.dispatchEvent(new CustomEvent('tp-unit-kind-change',{detail:{boat}}));form.reset(false);};
let changing=false;
function switchMode(){
 if(changing)return;changing=true;const boat=kind.value==='boat';native.hidden=boat;host.hidden=!boat;
 root.dispatchEvent(new CustomEvent('tp-unit-kind-change',{detail:{boat}}));
 form.reset(false);
 if(boat){form.render();}else{root.dispatchEvent(new CustomEvent(event,{detail:ers?{valid:false}:null}));root.dispatchEvent(new Event(resetEvent));}
 changing=false;
}
kind.addEventListener('change',switchMode);
root.addEventListener(resetEvent,()=>{if(changing)return;kind.value='standard';native.hidden=false;host.hidden=true;form.reset(false);root.dispatchEvent(new CustomEvent('tp-unit-kind-change',{detail:{boat:false,reset:true}}));});
})(window);
