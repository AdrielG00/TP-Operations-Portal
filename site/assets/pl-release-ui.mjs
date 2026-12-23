import {parseRelease,readPdfPages} from './pl-release-parser.mjs';
const $=id=>document.getElementById('pl-'+id),val=id=>$(id).value.trim();
const dataFields=['client','stock','vin','year','make','model','unit','pickupName','pickupAddress','pickupContact','pickupPhone','alternate','deliveryName','deliveryAddress','deliveryContact','deliveryPhone','damage','pickupNotes','comments','requirements','identificationNote'];
const yn=['Yes','No','N/A','Unknown'],yesno=['Yes','No','Unknown'];
let releaseConflict='',extractionWarnings=[],revision=0,loaded=false;
const groups=[
 {title:'Pickup readiness',questions:[
  {id:'ready',script:()=> 'I wanted to coordinate and ensure this was ready for a pickup - no balance due or holds on the unit?',fields:[['ready','Unit ready?',yesno],['balance','No balance due?',yesno],['holds','No holds on the unit?',yesno]]},
  {id:'address',script:()=> 'I have the pickup address listed as '+(val('pickupAddress')||'[pickup address]')+' - does that sound right?',fields:[['address','Pickup address verified?',yesno],['addressCorrection','Confirmed pickup address / discrepancy','text']]},
  {id:'appointment',script:()=> 'Do you require an appointment for pickup?',reference:()=>val('pickupNotes'),fields:[['appointment','Appointment required?',yesno],['appointmentDetails','Appointment / scheduling instructions (if provided)','text']]},
  {id:'hours',script:()=> 'What hours are you available for a pickup?',fields:[['hours','Hours of operation','text']]},
  {id:'notice',script:()=> 'What kind of advance notice will you need on the day of pickup? Does 1 hour suffice?',fields:[['notice','Advance notice required','text']]},
 ]},
 {title:'Keys',questions:[
  {id:'keys',script:()=> 'Wanted to confirm the unit has keys?',fields:[['keys','Has keys?',yn]]},
  {id:'keyloc',script:()=> 'Will they be in the unit or in the office?',fields:[['keyloc','Key location',['In the unit','In the office','Other location','Unknown']],['keylocOther','Other key location','text']]},
 ]},
 {title:'Unit condition and accessibility',questions:[
  {id:'damage',script:()=> val('damage') ? (/^(?:no\s+(?:dmg|damage)|none)\b/i.test(val('damage'))?'Based on my release I am showing no reported damage. Does this sound correct?':'Based on my release I am showing the unit has '+val('damage')+' - does this sound correct?') : 'Are there any known damages to the unit that we should be aware of?',reference:()=>val('damage')?'Release condition: '+val('damage'):'No specific damage was extracted. Review the release instructions and comments.',fields:[['damageVerified','Listed damage / condition confirmed?',yesno],['damageDetails','Confirmed damage details / differences','text']]},
  {id:'operable',script:()=> 'Does the unit run and drive?',fields:[['operable','Operable?',yn]]},
  {id:'tires',script:()=> 'Are the tires holding air and axles rolling freely?',fields:[['tires','Tires holding air?',yn],['axles','Axles rolling freely?',yn]]},
  {id:'access',script:()=> 'Will the unit be accessible with HD equipment or will we need to winch it out of its current location?',fields:[['access','Accessibility / winching requirements','text']]},
  {id:'shaft',script:()=> 'Do you know if the driveshaft is connected?',reference:()=>val('client')==='NPA'&&/driveshaft/i.test(val('requirements'))?val('requirements'):'',fields:[['shaft','Driveshaft connected?',yn]]},
  {id:'instructions',script:()=> 'Any specific instructions we should give our driver for the pickup?',fields:[['instructions','Special pickup instructions (enter None if none)','textarea']]},
 ]},
 {title:'Motorhomes / travel trailers',questions:[
  {id:'slides',script:()=> 'Are the slides in on the unit?',fields:[['slides','Slides in?',yn]]},
  {id:'hitch',script:()=> 'Can you confirm the hitch type?',fields:[['hitch','Hitch type',['Ball Hitch','Fifth Wheel','Gooseneck','Pintle','Other','Unknown']],['hitchOther','Other hitch type','text']]},
  {id:'ball',script:()=> 'What is the ball hitch size?',fields:[['ball','Ball hitch size','text']]},
 ]}
];
const fieldMap=new Map();
for(const group of groups){
 const section=document.createElement('section');section.className='pl-group';section.id='pl-group-'+group.title.split(' ')[0].toLowerCase();
 const h=document.createElement('h3');h.textContent=group.title;section.append(h);
 for(const q of group.questions){
  const box=document.createElement('div');box.className='pl-question';box.id='pl-q-'+q.id;
  const p=document.createElement('p');p.className='pl-script';p.id='pl-script-'+q.id;box.append(p);
  if(q.reference){const ref=document.createElement('p');ref.className='pl-ref';ref.id='pl-ref-'+q.id;box.append(ref);}
  const grid=document.createElement('div');grid.className='pl-meta-grid';
  for(const [id,label,kind] of q.fields){
   const wrap=document.createElement('label');wrap.id='pl-row-'+id;wrap.textContent=label;
   const input=document.createElement(Array.isArray(kind)?'select':kind==='textarea'?'textarea':'input');
   input.id='pl-'+id;
   if(Array.isArray(kind)){for(const choice of ['',...kind]){const opt=document.createElement('option');opt.value=choice;opt.textContent=choice||'Select';input.append(opt);}}
   if(kind==='textarea')input.rows=2;
   wrap.append(input);grid.append(wrap);fieldMap.set(id,{q,wrap,input});
  }
  box.append(grid);section.append(box);
 }
 $('questions').append(section);
}
function applicable(id){
 const type=val('unit');
 if(id==='keyloc')return val('keys')==='Yes';
 if(id==='keylocOther')return val('keys')==='Yes'&&val('keyloc')==='Other location';
 if(id==='addressCorrection')return val('address')==='No';
 if(id==='appointmentDetails')return val('appointment')==='Yes';
 if(id==='damageDetails')return val('damage')?val('damageVerified')==='No':val('damageVerified')==='Yes';
 if(id==='shaft')return type!=='trailer';
 if(id==='slides')return ['motorhome','trailer'].includes(type);
 if(id==='hitch')return type==='trailer';
 if(id==='hitchOther')return type==='trailer'&&val('hitch')==='Other';
 if(id==='ball')return type==='trailer'&&val('hitch')==='Ball Hitch';
 return true;
}
function showField(id,show){const f=fieldMap.get(id);f.wrap.hidden=!show;f.input.disabled=!show;}
const displayTime=d=>d.toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const description=()=>[val('year'),val('make'),val('model')].filter(Boolean).join(' ');
const fieldText=id=>val(id)||'[pending]';
function moveHeader(){
 const details=[];
 if(val('client'))details.push('Client: '+val('client'));
 if(val('stock'))details.push('Stock / PO #: '+val('stock'));
 if(description())details.push('Unit: '+description());
 if(val('vin'))details.push('VIN: '+val('vin'));
 if(val('pickupName'))details.push('Pickup location: '+val('pickupName'));
 return details;
}
function render(){
 const answered=val('outcome')==='answered',identified=val('identified')==='Yes';
 const fld=val('client')==='FLD',conflictOpen=releaseConflict&&!$('conflictResolved').checked;
 $('attempt-section').hidden=answered;$('answered').hidden=!answered;
 $('questions').hidden=!identified;$('identification-exception').hidden=val('identified')!=='No';
 $('conflict-check').hidden=!releaseConflict||!identified;$('vin-verify').hidden=!fld||!identified;
 $('opening').textContent="Hello, I’m calling with Transit Pros in regard to a pickup order we received from "+(val('client')||'[client]')+" for a "+(description()||'[year make and model]')+" - are you familiar with this unit or do you need a VIN?";
 $('dial').textContent=[val('pickupContact')?'Release contact: '+val('pickupContact'):'',val('pickupPhone')?'Phone: '+val('pickupPhone'):'',val('alternate')?'Alternate: '+val('alternate'):'','VIN: '+(val('vin')||'[not provided]'),fld?'FLD requires VIN verification.':''].filter(Boolean).join('  |  ');
 $('alerts').textContent=[...extractionWarnings,releaseConflict].filter(Boolean).join('\n');$('alerts').hidden=!$('alerts').textContent;
 for(const group of groups){
  let count=0;
  for(const q of group.questions){
   const visible=q.fields.some(([id])=>applicable(id));
   $('q-'+q.id).hidden=!visible;if(visible)count++;
   $('script-'+q.id).textContent=q.script();
   if(q.reference){const ref=$('ref-'+q.id);ref.textContent=q.reference();ref.hidden=!ref.textContent;}
   for(const [id] of q.fields)showField(id,applicable(id));
  }
  $('group-'+group.title.split(' ')[0].toLowerCase()).hidden=count===0;
 }
 let note=[],canCopy=false,status='',style='',complete=false;
 fieldMap.get('damageVerified').wrap.firstChild.textContent=val('damage')?'Listed damage / condition confirmed?':'Any known damages?';
 const header=moveHeader();
 if(!answered){
  const dt=new Date(val('attempt'));canCopy=Number.isFinite(dt.getTime())&&!!val('attemptDetails');
  note=['Specialty Step 2 Attempt - No Answer:',...header,'Attempt: '+(Number.isFinite(dt.getTime())?displayTime(dt):'[pending]'),'Details: '+fieldText('attemptDetails'),'Next attempt: '+(Number.isFinite(dt.getTime())?displayTime(new Date(dt.getTime()+10800000)):'[pending]')];
  status=canCopy?'No-answer note ready to copy.':'Enter the attempt date/time and details.';style=canCopy?'ready':'';
 }else if(val('identified')==='No'){
  canCopy=!!val('contact')&&!!val('identificationReason');
  note=['Specialty Step 2 INCOMPLETE - UNIT NOT IDENTIFIED:',...header,'Spoke To: '+fieldText('contact'),'Details: '+fieldText('identificationReason')]; 
  note.push('***HOLD - RESOLVE UNIT IDENTIFICATION BEFORE DISPATCH***');
  status=canCopy?'Unit identification exception ready to copy.':'Enter the contact and reason.';style='hold';
 }else{
  const active=[...fieldMap.keys()].filter(applicable);
  const required=active.filter(id=>id!=='appointmentDetails');
  complete=identified&&!!val('contact')&&!!val('unit')&&required.every(id=>val(id)&&val(id)!=='Unknown')&&(!fld||!!val('vinConfirmed'));
  const hold=complete&&(['ready','balance','holds','address'].some(id=>val(id)!=='Yes')||(val('damage')?val('damageVerified')!=='Yes':val('damageVerified')!=='No')||conflictOpen||(fld&&(val('vinConfirmed')!=='Yes'||val('keys')!=='Yes')));
  note=[complete?'Specialty Step 2 Complete:':'Specialty Step 2 INCOMPLETE:',...header,'Spoke To: '+fieldText('contact'),'Unit identified? '+fieldText('identified')];
  if(identified){
   if(fld)note.push('VIN verified? '+fieldText('vinConfirmed'));
   if(releaseConflict)note.push('Release discrepancy: '+($('conflictResolved').checked?'Resolved by agent':'UNRESOLVED')+' - '+releaseConflict);
   note.push('Unit is ready? '+fieldText('ready')+' No balance due? '+fieldText('balance')+' No holds? '+fieldText('holds'),'Pickup Address Verified? '+fieldText('address'));
   if(applicable('addressCorrection'))note.push('Confirmed address / discrepancy: '+fieldText('addressCorrection'));
   note.push('Appointment required? '+fieldText('appointment'));
   if(applicable('appointmentDetails')&&val('appointmentDetails'))note.push('Appointment instructions: '+val('appointmentDetails'));
   note.push('Hours of Operation? '+fieldText('hours'),'Advance notice needed? '+fieldText('notice'),'Has Keys? '+fieldText('keys'));
   if(applicable('keyloc'))note.push('Are keys in the unit or in the office? '+fieldText('keyloc')+(applicable('keylocOther')?' - '+fieldText('keylocOther'):''));
   note.push((val('damage')?'Listed Damages verified? ':'Any known damages? ')+fieldText('damageVerified'));
   if(val('damage'))note.push('Release condition: '+val('damage'));
   if(applicable('damageDetails'))note.push('Verified damage / condition: '+fieldText('damageDetails'));
   if(!val('damage')&&val('damageVerified')==='No')note.push('Verified damage / condition: None reported.');
   if(applicable('operable'))note.push('Operable? '+fieldText('operable'));
   note.push('Tires are up and holding air? '+fieldText('tires'),'Axles are rolling freely? '+fieldText('axles'),'Is the unit accessible with HD equipment or will any winching be needed? '+fieldText('access'));
   if(applicable('shaft'))note.push('Driveshaft connected? '+fieldText('shaft'));
   note.push('Any special instructions for pickup? '+fieldText('instructions'));
   if(applicable('slides'))note.push('**Motorhomes / Travel Trailers**','Are the slides in? '+fieldText('slides'));
   if(applicable('hitch'))note.push('Confirm Hitch Type: '+fieldText('hitch')+(applicable('hitchOther')?' - '+fieldText('hitchOther'):''));
   if(applicable('ball'))note.push('Ball Hitch Size? '+fieldText('ball'));
  }
  if(complete){note.push('',hold?'***HOLD - PICKUP VERIFICATION EXCEPTION; RESOLVE BEFORE DISPATCH***':'***PENDING DISPATCH AND UPDATE TO CLIENT***');}
  canCopy=complete;
  status=complete?(hold?'Completed note - resolve pickup discrepancy before dispatch.':'Completed note ready to copy.'):'Complete the applicable questions to enable copying.';
  style=complete?(hold?'hold':'ready'):'';
 }
 $('closing').hidden=!(answered&&complete);
 $('note').value=note.join('\n');$('copy').disabled=!canCopy;$('status').textContent=status;$('status').className='pl-status '+style;$('feedback').textContent='';
}
function resetState(){revision++;releaseConflict='';extractionWarnings=[];loaded=false;$('upload-status').textContent='PDFs are read in this browser. Manual entry is also available.';}
function wipeCall(){for(const {input} of fieldMap.values())input.value='';for(const id of ['contact','identified','vinConfirmed','identificationReason','attempt','attemptDetails'])$(id).value='';$('outcome').value='answered';$('conflictResolved').checked=false;}
function hasCall(){return !!val('contact')||!!val('identified')||!!val('attemptDetails')||[...fieldMap.values()].some(f=>f.input.value);}
async function upload(file){
 if(!file)return;
 if((loaded||hasCall()||dataFields.some(id=>val(id)))&&!window.confirm('Load a new release and clear existing release information and call responses?')){$('pdf').value='';return;}
 const thisRev=++revision;wipeCall();for(const id of dataFields)$(id).value='';releaseConflict='';extractionWarnings=[];loaded=false;render();
 $('upload-status').textContent='Reading PDF locally...';
 try{
  if(file.size>25*1024*1024)throw new Error('PDF exceeds 25 MB. Enter information manually.');
  const pdfjs=await import('./pl-pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('./pl-pdfjs/pdf.worker.min.mjs',import.meta.url).href;
  const pages=await readPdfPages(pdfjs,file, {standardFontDataUrl:new URL('./pl-pdfjs/standard_fonts/',import.meta.url).href,cMapUrl:new URL('./pl-pdfjs/cmaps/',import.meta.url).href,cMapPacked:true});
  const r=parseRelease(pages);
  if(thisRev!==revision)return;
  for(const id of dataFields)$(id).value=(id==='unit'?r.unitType:r[id])||'';
  releaseConflict=r.conflict||'';
  extractionWarnings=[r.missing.length?'Review missing fields: '+r.missing.join(', ')+'.':'',r.multiPage?'Multiple pages detected. Review all pages for any additional units or instructions.':''].filter(Boolean);
  loaded=true;$('release-details').open=true;$('upload-status').textContent=r.client+' release recognized. Review and edit extracted information before calling.';
 }catch(e){
  if(thisRev!==revision)return;
  $('upload-status').textContent='Could not read the release: '+e.message+' Enter details manually.';
 }
 render();
}
$('pdf').addEventListener('change',()=>upload($('pdf').files[0]));
$('clear-release').addEventListener('click',()=>{if((loaded||hasCall()||dataFields.some(id=>val(id)))&&!window.confirm('Clear the release and all call responses?'))return;$('form').reset();});
$('form').addEventListener('input',e=>{if(e.target!==$('pdf'))render();});
$('form').addEventListener('change',e=>{if(e.target!==$('pdf'))render();});
$('form').addEventListener('submit',e=>e.preventDefault());
$('form').addEventListener('reset',()=>{resetState();setTimeout(render,0);});
$('copy').addEventListener('click',async()=>{if($('copy').disabled)return;try{await navigator.clipboard.writeText($('note').value);$('feedback').textContent='Move note copied.';}catch{$('note').focus();$('note').select();try{if(document.execCommand('copy')){$('feedback').textContent='Move note copied.';return;}}catch{}$('feedback').textContent='Note selected. Copy it manually.';}});
render();
