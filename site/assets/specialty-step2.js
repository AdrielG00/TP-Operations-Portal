(function(){
const e=id=>document.getElementById(id), v=id=>e(id).value.trim(), checked=id=>e(id).checked;
let boatResult=null,lastType='';
const fields=[
['contact','Spoke To','text'],['address','Pickup Address Verified?','yn'],['ready','Unit is ready?','yn'],['balance','No balance due?','yn'],['hours','Hours of Operation?','text'],['ahead','Call ahead needed?','yn'],['keys','Has Keys?','yn'],['keyloc','Are keys in the unit or in the office?','text'],['operable','Operable?','yn'],['tires','Tires are up and holding air?','yn'],['axles','Axles are rolling freely?','yn'],['damage','Listed Damages verified?','yn'],['access','Is the unit accessible with HD equipment or will any winching be needed?','text'],['shaft','Driveshaft connected?','yn'],['instructions','Any special instructions for pickup?','text'],['slides','Are the slides in?','yn'],['hitch','Confirm Hitch Type','text'],['ball','Ball Hitch Size?','text']];
for(const [id,label,kind] of fields){const l=document.createElement('label');l.textContent=label; l.id='sv-row-'+id; const f=document.createElement(kind==='yn'?'select':'input');f.id='sv-'+id;if(kind==='yn')for(const x of ['','Yes','No','N/A','Unknown']){const o=document.createElement('option');o.value=x;o.textContent=x||'Select';f.append(o);}else f.placeholder='Enter details / N/A';l.append(f);e('sv-fields').append(l);}
const money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'});
function active(id){const type=v('sv-type');if(type==='boat')return ['contact','address','ready','balance','hours','ahead','damage','access','instructions'].includes(id);if(id==='keyloc')return v('sv-keys')==='Yes';if(id==='slides')return ['motorhome','trailer'].includes(type);if(id==='hitch')return type==='trailer';if(id==='ball')return type==='trailer'&&/ball/i.test(v('sv-hitch'));return true;}
const boatChecks=['sv-boat-confirm','sv-boat-match'];const boatInputs=['sv-boat-equipment','sv-boat-dims','sv-boat-plan'];
 function resetBoatChecks(clearPlan=false){boatChecks.forEach(id=>e(id).checked=false);if(clearPlan)boatInputs.forEach(id=>e(id).value='');}
 const boatForm=window.TPBoatVCR.mount(e('sv-boat-vcr'),result=>{boatResult=result;resetBoatChecks(true);render();},{showPricing:false});
function render(){
 const type=v('sv-type');if(type!==lastType){lastType=type;boatResult=null;boatForm.reset(false);resetBoatChecks(true);}
 const answered=v('sv-outcome')==='answered'; e('sv-fields').hidden=!answered;e('sv-boat-section').hidden=!(answered&&type==='boat');
 for(const [id] of fields)e('sv-row-'+id).hidden=!active(id);
 const required=fields.filter(([id])=>active(id));
 const boatReady=type!=='boat'||(!!boatResult?.valid&&boatInputs.every(id=>!!v(id))&&boatChecks.every(checked));const completed=answered&&!!v('sv-type')&&required.every(([id])=>v('sv-'+id)&&v('sv-'+id)!=='Unknown')&&boatReady;
 const clear=completed&&['address','ready','balance','damage'].every(id=>v('sv-'+id)==='Yes');
 const attempt=v('sv-attempt'), detail=v('sv-attempt-note');
 let note='';
 if(v('sv-outcome')==='no-answer'&&attempt&&detail){const dt=new Date(attempt);if(Number.isFinite(dt.getTime()))note=`Specialty Step 2 Attempt - No Answer\nAttempt: ${dt.toLocaleString()}\nDetails: ${detail}\nNext attempt: ${new Date(dt.getTime()+10800000).toLocaleString()}`;}
 if(answered&&!completed)note=['Specialty Step 2 INCOMPLETE - NOT READY FOR DISPATCH:',...required.map(([id,label])=>`${label} ${v('sv-'+id)||'[pending]'}`)].join('\n');
 if(completed)note=['Specialty Step 2 Complete:',...required.map(([id,label])=>`${label} ${v('sv-'+id)}`), '',clear?'***PENDING DISPATCH AND UPDATE TO CLIENT***':'***HOLD - PICKUP VERIFICATION EXCEPTION; RESOLVE BEFORE DISPATCH***'].join('\n');
 if(answered&&type==='boat'){note+='\n\nBOAT VERIFICATION\n'+(boatResult?.valid?boatResult.notes:'Boat VCR incomplete: '+(boatResult?.missing||[]).join('; '))+'\nActual vendor equipment: '+(v('sv-boat-equipment')||'Pending')+'\nVerified loaded dimensions / weight: '+(v('sv-boat-dims')||'Pending')+'\nHandling / permit plan: '+(v('sv-boat-plan')||'Pending')+'\nVendor equipment and logistics: '+(checked('sv-boat-confirm')?'Agent confirmed with vendor':'Pending')+'\nApproved scope and rate: '+(checked('sv-boat-match')?'Confirmed / externally reapproved':'Pending');}
 e('sv-client-update').value=clear&&v('sv-po')&&checked('sv-approved')?`Hello,\n\nPO/Unit #${v('sv-po')}: Pickup verification is complete. We are coordinating dispatch and will provide an ETA once confirmed.\n\nThank you.`:'';e('sv-copy-update').disabled=!e('sv-client-update').value;e('sv-note').value=note;e('sv-copy').disabled=!note;
 e('sv-status').textContent=completed?(clear?'Step 2 complete. Confirm scheduling and approval before dispatch.':'Verification exception: resolve before dispatch.'):'Complete the applicable questions or document a no-answer attempt.';
}
async function copy(id){try{await navigator.clipboard.writeText(e(id).value);e('sv-copy-status').textContent='Copied.';}catch{e('sv-copy-status').textContent='Select and copy the text manually.';}}
for(const [button,out] of [['sv-copy','sv-note'],['sv-copy-update','sv-client-update']])e(button).addEventListener('click',()=>copy(out));
function onEdit(event){if(v('sv-type')==='boat'&&!boatChecks.includes(event.target.id)&&!event.target.closest('#sv-boat-vcr'))resetBoatChecks();render();}e('sv-form').addEventListener('input',onEdit);e('sv-form').addEventListener('change',onEdit);e('sv-form').addEventListener('submit',x=>x.preventDefault());e('sv-reset').addEventListener('click',()=>{e('sv-form').reset();boatResult=null;boatForm.reset(false);resetBoatChecks(true);e('sv-copy-status').textContent='';render();});render();})();
