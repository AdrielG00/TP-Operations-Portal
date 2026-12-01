(function(){
const e=id=>document.getElementById(id), v=id=>e(id).value.trim(), checked=id=>e(id).checked;
const fields=[
['contact','Spoke To','text'],['address','Pickup Address Verified?','yn'],['ready','Unit is ready?','yn'],['balance','No balance due?','yn'],['hours','Hours of Operation?','text'],['ahead','Call ahead needed?','yn'],['keys','Has Keys?','yn'],['keyloc','Are keys in the unit or in the office?','text'],['operable','Operable?','yn'],['tires','Tires are up and holding air?','yn'],['axles','Axles are rolling freely?','yn'],['damage','Listed Damages verified?','yn'],['access','Is the unit accessible with HD equipment or will any winching be needed?','text'],['shaft','Driveshaft connected?','yn'],['instructions','Any special instructions for pickup?','text'],['slides','Are the slides in?','yn'],['hitch','Confirm Hitch Type','text'],['ball','Ball Hitch Size?','text']];
for(const [id,label,kind] of fields){const l=document.createElement('label');l.textContent=label; l.id='sv-row-'+id; const f=document.createElement(kind==='yn'?'select':'input');f.id='sv-'+id;if(kind==='yn')for(const x of ['','Yes','No','N/A','Unknown']){const o=document.createElement('option');o.value=x;o.textContent=x||'Select';f.append(o);}else f.placeholder='Enter details / N/A';l.append(f);e('sv-fields').append(l);}
const money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'});
function active(id){const type=v('sv-type');if(id==='keyloc')return v('sv-keys')==='Yes';if(id==='slides')return ['motorhome','trailer'].includes(type);if(id==='hitch')return type==='trailer';if(id==='ball')return type==='trailer'&&/ball/i.test(v('sv-hitch'));return true;}
function render(){
 const answered=v('sv-outcome')==='answered'; e('sv-fields').hidden=!answered;
 for(const [id] of fields)e('sv-row-'+id).hidden=!active(id);
 const required=fields.filter(([id])=>active(id));
 const completed=answered&&!!v('sv-type')&&required.every(([id])=>v('sv-'+id)&&v('sv-'+id)!=='Unknown');
 const clear=completed&&['address','ready','balance','damage'].every(id=>v('sv-'+id)==='Yes');
 const attempt=v('sv-attempt'), detail=v('sv-attempt-note');
 let note='';
 if(v('sv-outcome')==='no-answer'&&attempt&&detail){const dt=new Date(attempt);if(Number.isFinite(dt.getTime()))note=`Specialty Step 2 Attempt - No Answer\nAttempt: ${dt.toLocaleString()}\nDetails: ${detail}\nNext attempt: ${new Date(dt.getTime()+10800000).toLocaleString()}`;}
 if(answered&&!completed)note=['Specialty Step 2 INCOMPLETE - NOT READY FOR DISPATCH:',...required.map(([id,label])=>`${label} ${v('sv-'+id)||'[pending]'}`)].join('\n');
 if(completed)note=['Specialty Step 2 Complete:',...required.map(([id,label])=>`${label} ${v('sv-'+id)}`), '',clear?'***PENDING DISPATCH AND UPDATE TO CLIENT***':'***HOLD - PICKUP VERIFICATION EXCEPTION; RESOLVE BEFORE DISPATCH***'].join('\n');
 e('sv-client-update').value=clear&&v('sv-po')&&checked('sv-approved')?`Hello,\n\nPO/Unit #${v('sv-po')}: Pickup verification is complete. We are coordinating dispatch and will provide an ETA once confirmed.\n\nThank you.`:'';e('sv-copy-update').disabled=!e('sv-client-update').value;e('sv-note').value=note;e('sv-copy').disabled=!note;
 const vendor=v('sv-vendor'), cost=Number(v('sv-cost')), eta=v('sv-eta');
 const released=clear&&checked('sv-approved')&&checked('sv-scheduled')&&checked('sv-relayed')&&!!vendor&&!!v('sv-cost')&&Number.isFinite(cost)&&cost>0&&!!eta;
 const disclaimer=`We are dispatching this tow for ${money(cost)} all-inclusive with an ETA of ${eta} as discussed. Pre-Approval is required for all additional funds requests - If anything is other than described, additional services requested or any other changes that would affect cost, please call for prior approval.
*All GOA requests require notification while the driver is on scene along with photos of equipment on scene submitted to specialty@transitpros.com.
*No payment will be issued without the following 4 requirements*
1- Photos of where the keys were left. If there are no keys with the unit - Transit Pros must be notified prior to pickup for authorization. A rekey fee of $150 will be deducted from total pay if this is not provided.
2- Photos of the driveshaft and all bolts on the floorboard(if driveshaft required removal).
3- A detailed condition report with a minimum of 4 corner supporting photos.
4- Signed or Stamped release document provided in dispatch email.`;
 e('sv-disclaimer').value=vendor&&cost>0&&eta?disclaimer:'';e('sv-copy-disclaimer').disabled=!e('sv-disclaimer').value;
 e('sv-dispatch').value=released&&checked('sv-verbal')?`Specialty Dispatch:\nVendor: ${vendor}\nVendor quote: ${money(cost)}\nETA: ${eta}\n${note.replace('***PENDING DISPATCH AND UPDATE TO CLIENT***','***DISPATCH CONFIRMED — UPDATE CLIENT***')}\n\nSpecialty Disclaimer read verbally prior to paperwork.\n${disclaimer}`:'';
 e('sv-copy-dispatch').disabled=!e('sv-dispatch').value;
 e('sv-status').textContent=completed?(clear?'Step 2 complete. Confirm scheduling and approval before dispatch.':'Verification exception: resolve before dispatch.'):'Complete the applicable questions or document a no-answer attempt.';
}
async function copy(id){try{await navigator.clipboard.writeText(e(id).value);e('sv-copy-status').textContent='Copied.';}catch{e('sv-copy-status').textContent='Select and copy the text manually.';}}
for(const [button,out] of [['sv-copy','sv-note'],['sv-copy-update','sv-client-update'],['sv-copy-disclaimer','sv-disclaimer'],['sv-copy-dispatch','sv-dispatch']])e(button).addEventListener('click',()=>copy(out));
e('sv-form').addEventListener('input',event=>{if(event.target.id!=='sv-verbal')e('sv-verbal').checked=false;if(event.target.type!=='checkbox'){const id=event.target.id;if(id==='sv-po')e('sv-approved').checked=false;if(['sv-vendor','sv-cost','sv-eta'].includes(id)){e('sv-scheduled').checked=false;e('sv-relayed').checked=false;}else if(id!=='sv-po'){e('sv-relayed').checked=false;}}render();});e('sv-form').addEventListener('change',render);e('sv-form').addEventListener('submit',x=>x.preventDefault());e('sv-reset').addEventListener('click',()=>{e('sv-form').reset();render();});window.addEventListener('tp-specialty-reset-step2',()=>{e('sv-form').reset();render();});window.addEventListener('tp-specialty-quote-changed',()=>{for(const id of ['sv-approved','sv-scheduled','sv-relayed','sv-verbal'])e(id).checked=false;render();});
e('sv-import').addEventListener('click',()=>{const q=window.TPSpecialty?.current;if(!q){e('sv-copy-status').textContent='Complete the Quote Builder first.';return;}e('sv-po').value=q.po;e('sv-vendor').value=q.primary.name;e('sv-cost').value=q.result.primary;const type=q.vehicleType;e('sv-type').value=type==='travel-trailer'?'trailer':type.includes('rv')?'motorhome':type?'other':'';for(const id of ['sv-approved','sv-scheduled','sv-relayed','sv-verbal'])e(id).checked=false;render();});
render();
})();
