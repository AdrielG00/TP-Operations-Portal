(function(root){
'use strict';
const labels={brakes:'Brake caging',air:'Supply air — no power',winch:'Winching',multi:'Multi-hook',recovery:'Verified recovery',tire:'Tire service',prep:'Road prep (tarps / binders / wraps)',swap:'Tire swap',slides:'Retract slides'};
const rv=t=>['travel-trailer','md-rv','hd-rv','diesel-pusher-rv'].includes(t);
const money=n=>'$'+Number(n).toFixed(2);
function options(u){
 const live=root.TPCallLabor?.();
 if(!live||u?.isBoat)return {};
 return live;
}
function calculate(u,state,engine){
 const call=options(u);
 const type=u?.vehicleType||'',service=u?.serviceType||'',selected=new Set(state?.selected||[]),count=Math.max(1,Math.min(100,Math.floor(Number(state?.tires)||1)));
 // Flat add-ons are independent of standalone service pricing and per-tire swaps.
 const winch=100,tire=50;
 const swapRate=100;
 const allowed={multi:call.winch&&call.feet>50?50:0,recovery:call.recovery||0,brakes:50,air:25,winch:service==='winch'?0:winch,tire:service==='tire'||selected.has('swap')?0:tire,prep:50,swap:swapRate*Math.max(0,count-(service==='tire'?1:0)),slides:rv(type)&&!u?.isBoat?50:0};
 const lines=Object.keys(labels).filter(k=>selected.has(k)&&allowed[k]>0).map(k=>({key:k,label:labels[k]+(k==='swap'?' ('+count+' tires; '+(service==='tire'?'first included':'labor only')+')':''),cost:allowed[k]}));
 return {lines,total:lines.reduce((a,b)=>a+b.cost,0),allowed};
}
function suggest(u){let f={};try{f=JSON.parse(u?.fingerprint||'{}')||{}}catch{};const out=[];
 const call=options(u);
 if(call.winch)out.push('winch');
 if(call.winch&&call.feet>50)out.push('multi');
 if(call.recovery)out.push('recovery');
 if(call.enabled){
  if((call.air||f.airBrakes==='Yes')&&(call.locked||f.brakesLocked==='Yes'||call.powerLoss))out.push('brakes');
  if(call.deflated||(call.air||f.airBrakes==='Yes')&&call.powerLoss)out.push('air');
  if(call.slides)out.push('slides');
  if(call.flat)out.push('tire');
 }if(f.brakesLocked==='Yes'&&f.axlesRolling==='No'&&f.airBrakes==='Yes')out.push('brakes');if(rv(u?.vehicleType)&&!u?.isBoat&&(f.trailerSlidesIn==='No'&&u.vehicleType==='travel-trailer'||f.motorhomeSlidesIn==='No'&&u.vehicleType!=='travel-trailer'))out.push('slides');if(f.offRoadRecovery==='Yes')out.push('winch');return [...new Set(out)];}
if(typeof module!=='undefined'&&module.exports)module.exports={calculate,suggest};
if(typeof document==='undefined')return;
let state={selected:[],tires:1},unit=null,host=null,notify=null,lastClass='',auto=new Set(),declined=new Set();
const e=id=>document.getElementById(id);
function mount(anchor,change){if(host)return;notify=change;host=document.createElement('details');host.id='tp-additional-labor';host.className='sq-panel';host.style.margin='10px 0';host.innerHTML='<summary style="cursor:pointer;font-weight:600">Additional labor <span id="tp-labor-total"></span></summary><p id="tp-labor-suggestion" role="status"></p><div id="tp-labor-options"></div><label id="tp-labor-qty-row" hidden>Number of tires replaced<input id="tp-labor-qty" type="number" min="1" max="100" step="1" value="1"></label><small>Driveshaft removal is included in the tow rate. Tire purchase cost is not included.</small>';
anchor.after(host);for(const [k,label] of Object.entries(labels)){const row=document.createElement('label');row.id='tp-labor-row-'+k;row.style.display='block';const input=document.createElement('input');input.type='checkbox';input.id='tp-labor-'+k;row.append(input,document.createTextNode(' '+label+' '));const amount=document.createElement('span');amount.id='tp-labor-amount-'+k;row.append(amount);e('tp-labor-options').append(row);input.addEventListener('input',()=>{state.selected=state.selected.filter(x=>x!==k);if(input.checked)declined.delete(k);else declined.add(k);if(input.checked){if(k==='swap')state.selected=state.selected.filter(x=>x!=='tire');if(k==='tire')state.selected=state.selected.filter(x=>x!=='swap');state.selected.push(k);}notify();});}e('tp-labor-qty').addEventListener('input',()=>{state.tires=e('tp-labor-qty').value;notify();});}
function update(u){unit=u||{};const type=unit.vehicleType||'',service=unit.serviceType||'';const key=type+'|'+service+'|'+!!unit.isBoat;if(lastClass&&lastClass!==key){state.selected=state.selected.filter(k=>k!=='slides'||rv(type)&&!unit.isBoat);if(service==='winch')state.selected=state.selected.filter(k=>k!=='winch');if(service==='tire')state.selected=state.selected.filter(k=>k!=='tire');}lastClass=key;
const call=options(unit);
 if(!call.winch||!(call.feet>50))state.selected=state.selected.filter(x=>x!=='multi');
 if(!call.recovery)state.selected=state.selected.filter(x=>x!=='recovery');
 const next=new Set(suggest(unit)); for(const k of auto)if(!next.has(k)){state.selected=state.selected.filter(x=>x!==k);declined.delete(k);} for(const k of next)if(!declined.has(k)&&!state.selected.includes(k)&&!(k==='tire'&&state.selected.includes('swap')))state.selected.push(k);auto=next;
 const valid=Number.isFinite(unit.tpg)&&unit.tpg>0;const result=calculate(unit,state,(...args)=>root.TPSharedTPG.getTPG(...args));if(host){host.hidden=!valid;e('tp-labor-total').textContent=result.total?' (+'+money(result.total)+')':' (none)';const suggestions=suggest(unit).filter(k=>!state.selected.includes(k)&&result.allowed[k]>0);e('tp-labor-suggestion').textContent=suggestions.length?'VCR suggests reviewing: '+suggestions.map(k=>labels[k]).join(', ')+'. Confirm before selecting.':'';if(suggestions.length&&!host.dataset.suggested){host.open=true;host.dataset.suggested='1';}if(!suggestions.length)delete host.dataset.suggested;for(const k of Object.keys(labels)){const visible=k==='swap'||result.allowed[k]>0;e('tp-labor-row-'+k).hidden=!visible;e('tp-labor-row-'+k).style.display=visible?'block':'none';e('tp-labor-'+k).checked=state.selected.includes(k);e('tp-labor-amount-'+k).textContent=k==='swap'?'($100/tire; first included if standalone tire service)':'('+money(result.allowed[k])+')';}e('tp-labor-qty-row').hidden=!state.selected.includes('swap');if(document.activeElement!==e('tp-labor-qty'))e('tp-labor-qty').value=state.tires;}
return valid?result:{lines:[],total:0};}
function reset(){state={selected:[],tires:1};lastClass='';auto.clear();declined.clear();if(host){host.open=false;delete host.dataset.suggested;}}
function restore(s){reset();if(s&&Array.isArray(s.selected)){state.selected=[...new Set(s.selected.filter(k=>Object.hasOwn(labels,k)))];state.tires=Math.max(1,Math.min(100,Math.floor(Number(s.tires)||1)));}}
function read(){return {selected:[...state.selected],tires:state.tires};}
function note(r){return r?.lines?.length?'Additional labor included in TPG: '+r.lines.map(x=>x.label+' '+money(x.cost)).join('; ')+' | Total '+money(r.total):'';}
root.TPLabor={refresh:()=>notify?.(),mount,update,reset,restore,read,note};
})(typeof window==='undefined'?globalThis:window);
