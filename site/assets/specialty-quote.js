/* Specialty quote policy. TPG is provided by the VCR engine or explicit verified handoff. */
(function(root){
 const cents=n=>Math.round(Number(n)*100);
 function calculate(miles,tpg,primary,secondary,qualified,boat=null){
  if(!Number.isFinite(miles)||miles<0||!Number.isFinite(tpg)||tpg<=0||!Number.isFinite(primary)||primary<=0)throw Error('Enter valid mileage, VCR TPG and vendor cost.');
  const a=cents(primary), b=qualified&&Number.isFinite(secondary)&&secondary>0?cents(secondary):0;
  if(a<=0||cents(tpg)<=0)throw Error('Costs and TPG must be positive.');
  const swap=b>0&&b<a, low=swap?b:a, high=b>0?Math.max(a,b):0;
  const ceiling=low<cents(tpg)?cents(tpg)+15000:low+25000;
  const eligible=b>0&&high<=ceiling;
  const basis=low, pullable=root.TPPortalPolicy.isPullable(boat);
  const base=cents(root.TPPortalPolicy.target(miles,NaN,tpg,{specializedBoat:!!boat?.specializedBoat,pullableUnit:pullable,specialty:true}));
  const surplus=cents(root.TPPortalPolicy.target(miles,low/100,tpg,{specializedBoat:!!boat?.specializedBoat,pullableUnit:pullable,specialty:true}))-base;
  const primaryQuote=pullable?cents(root.TPPortalPolicy.trailerQuote(tpg,low/100,!!boat.central,miles)):low+base+surplus;
  const quote=Math.max(primaryQuote,eligible?high+10000:0);
  return {swap,eligible,excluded:b>0&&!eligible,basis:basis/100,primary:low/100,backup:eligible?high/100:null,base:base/100,surplus:surplus/100,protection:(quote-primaryQuote)/100,quote:quote/100,profit:(quote-low)/100,backupProfit:eligible?(quote-high)/100:null,margin:(quote-low)/quote*100,backupMargin:eligible?(quote-high)/quote*100:null,overTPG:root.TPPortalPolicy.over(low/100,tpg),ceiling:ceiling/100};
 }
 const money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'});
 function note(r,p,s,method,reason){const first=r.swap?s:p, second=r.swap?p:s;return [`- Vendor name: ${first.name}` ,`- Equipment: ${first.equipment||'Pending'}`,`- Vendor quote: ${money(r.primary)}`, ...(first.eta?[`- Availability / ETA: ${first.eta}`]:[]), ...(r.eligible?[`- Backup vendor: ${second.name}`,`- Backup equipment: ${second.equipment||'Pending'}`,`- Backup vendor quote: ${money(r.backup)}`,...(second.eta?[`- Backup availability / ETA: ${second.eta}`]:[])]:[`- Backup vendor: ${reason}`]),`- Client quote amount: ${money(r.quote)}`,`- TP Profit: ${money(r.profit)}`,`- TP Profit Margin: ${r.margin.toFixed(2)}%`,...(r.eligible?[`- Backup Profit: ${money(r.backupProfit)}`,`- Backup Profit Margin: ${r.backupMargin.toFixed(2)}%`]:[]),`- Quoted client: // ${method}`].join('\n');}
 root.TPSpecialty={calculate,note};
 if(typeof document==='undefined'||!document.getElementById('sq-form'))return;
 const el=id=>document.getElementById(id);
 const val=id=>el(id).value.trim();
 const num=id=>val(id)===''?NaN:Number(val(id));
 const set=(id,text)=>{el(id).textContent=text;};
 const readVendor=prefix=>({name:val(prefix+'-name'),cost:num(prefix+'-cost'),eta:val(prefix+'-eta'),equipment:val(prefix+'-equipment')});
 const approvals=['sq-lead','sq-boat-over-ok','sq-fallback-check'];
 const vendorChecks=['sq-boat-primary-ok','sq-qualified'];
 const savedIds=['sq-travel-source','sq-guide-pickup','sq-guide-dropoff','sq-p-eta','sq-b-eta','sq-p-name','sq-p-equipment','sq-p-cost','sq-boat-primary-plan','sq-b-name','sq-b-equipment','sq-b-cost','sq-boat-backup-plan','sq-reason','sq-po','sq-equipment','sq-method'];
 let verified=null;
 function clear(ids){for(const id of ids)el(id).checked=false;}
 function resetConfirmations(){clear([...approvals,...vendorChecks,'sq-rate-confirm']);}
 function vendorEvidence(prefix,boatPlan){
  return JSON.stringify([verified?.fingerprint,root.TPZip?.lines(),readVendor(prefix),val(boatPlan),val('sq-equipment')]);
 }
 function renderNPA(context,p,s){
  const type=context?.vehicleType,length=context?.length;
  const cls=root.TPNPA.classify(type,length==null||length===''?NaN:Number(length),!!context?.isBoat);
  const allowance=root.TPNPA.rate(cls,context?.miles);
  el('sq-npa-panel').hidden=!context||(!cls&&type!=='travel-trailer');
  set('sq-npa-allowance',allowance===null?(context?.miles>500?'NPA rate: mileage exceeds the published schedule.':'NPA rate: confirm loaded mileage and applicable vehicle class.'):`NPA contracted rate (${cls.toUpperCase()}): ${money(allowance)}`);
  const above=[p,s].filter(v=>root.TPNPA.overage(v.cost,allowance)>0);
  set('sq-npa-warning',above.length?'Quote is higher than client billing allows. Team Lead approval required if no labor or specialty equipment is involved.':'');
 }
 function contingency(context,equipment,actualEquipment){
  if(context.vehicleType==='travel-trailer'&&root.TPPortalPolicy.isPullable(context))return '\n(Contingent on the unit being towable on its own tires/axles)';
  const types=[equipment,actualEquipment||equipment];
  const wheelLift=types.some(type=>/\bwheel[\s-]*lift\b/i.test(type))&&types.every(type=>!/flat[\s-]*bed|rollback|trailer|hauler|carrier/i.test(type));
  if(context.serviceType==='tow'&&!context.isBoat&&context.vehicleType!=='travel-trailer'&&wheelLift){
   return '\n(Driveline will be disconnected for tow if no access to the rear)\nCarrier must confirm the appropriate vehicle-specific towing method.';
  }
  return '';
 }
 function quoteEmail(context,price,equipment,actualEquipment){
  const route=root.TPZip?.lines();
  return `Hello,\n\nPlease see below and advise if approved:\n\nPO/Unit #${val('sq-po')||'[enter PO]'}: ${money(price)}\nMileage: ${context.miles}\n${route?route+'\n':''}Equipment: ${equipment||'[confirm equipment]'}${contingency(context,equipment,actualEquipment)}\n\nLet us know if this is approved and we will plan accordingly.`;
 }
 function activate(context){
  const changed=JSON.stringify(context)!==JSON.stringify(verified);
  verified=context;
  if(changed){
   resetConfirmations();
   el('sq-equipment').value=context?.equipment||'';
   el('sq-method').value='';
  }
  render();
 }
 function render(){
  root.TPSpecialty.current=null;
  for(const id of ['sq-results','sq-backup','sq-boat-over-row','sq-travel-policy','sq-fallback-check-row'])el(id).hidden=true;
  el('sq-lead').closest('label').hidden=true;
  for(const id of ['sq-client','sq-note'])el(id).value='';
  for(const id of ['sq-copy-client','sq-copy-note'])el(id).disabled=true;
  const boat=!!verified?.isBoat;
  el('sq-boat-primary').hidden=!boat;
  el('sq-boat-backup').hidden=!boat;
  set('sq-qualified-label',boat?'Carrier confirmed equipment, dimensions, hull / trailer condition, handling, legal route, permits, rate and availability':'Equipment and availability confirmed');
  const labor=root.TPLabor.update(verified);
  const context=verified?{...verified,tpg:verified.tpg+labor.total}:null;
  const p=readVendor('sq-p'),s=readVendor('sq-b');
  renderNPA(context,p,s);
  const priced=!!context&&context.tpg>0;
  const verifiedRate=priced&&context.valid&&!context.provisional;
  const pickup=root.TPZip?.location('sq-guide-pickup')||'[pickup]';
  const delivery=root.TPZip?.location('sq-guide-dropoff')||'[delivery]';
  el('sq-rate-confirm-row').hidden=!verifiedRate;
  const rate=verifiedRate&&el('sq-rate-confirm').checked?`I have a preapproved rate of ${money(context.tpg)} from my client.`:priced?`The ${verifiedRate?'opening':'estimated'} rate is ${money(context.tpg)}.`:'';
  set('sq-guide',priced?`Hello, I’m calling with Transit Pros. I have a move in your area. It’s a ${context.unit} going from ${pickup} to ${delivery} — ${context.miles} loaded miles. ${rate} Would you be interested?`:'Complete equipment and mileage in Intake & VCR to populate the script.');
  el('sq-copy-guide').disabled=!priced;
  set('sq-guide-warning',priced&&!verifiedRate?'Verification needed: '+(context.missingVerification||context.missing||[]).join(', '):'');
  const details=context?.carrierDetails||context?.logistics||'';
  set('sq-carrier-details',details?'Carrier details\n'+details:'');
  if(!priced){set('sq-status','Complete the VCR to calculate the client quote.');return;}
  const pullable=root.TPPortalPolicy.isPullable(context);
  const policy=pullable?root.TPPortalPolicy.trailer(context.miles):null;
  const sourcing=val('sq-travel-source');
  el('sq-travel-policy').hidden=!policy;
  if(policy){
   set('sq-travel-instructions',`Post immediately to Central Dispatch at ${money(policy.rate)}/loaded mile (${money(policy.rate*context.miles)} total). ${context.miles<=1000?'List availability 48–72 hours and monitor the 24-hour bidding period. ': 'Review market offers as received. '}${context.miles>=200&&context.miles<=1000?'Bump within 6 hours. ':''}Bid locally in parallel and log offers. ${policy.localLimit!==null?'Check local bids at or below '+money(policy.localLimit)+' before a CDC Quote. ':''}${policy.fallback!==null?'CDC Quote (No bites yet): '+money(policy.fallback)+' (no carrier secured).':context.miles<200?'After 24 hours, source local ERS vendor pricing.':'Market-based quote. Escalate significant exceptions.'}`);
  }
  const po=val('sq-po'),equipment=val('sq-equipment'),method=val('sq-method');
  if(policy&&sourcing==='fallback'){
   el('sq-fallback-check-row').hidden=false;
   if(policy.fallback===null){set('sq-status','Obtain a qualified vendor quote. No fixed CDC Quote applies to this mileage.');return;}
   el('sq-lead').closest('label').hidden=false;
   const price=policy.fallback+labor.total;
   el('sq-client').value=quoteEmail(context,price,equipment);
   const authorized=context.valid&&el('sq-fallback-check').checked&&el('sq-lead').checked;
   el('sq-note').value=[
    'CDC Quote (No bites yet) — no carrier secured',
    `Client Quote: ${money(price)}`,
    `Estimated carrier allowance: ${money(price-root.TPPortalPolicy.pullable(context.miles))}`,
    `Target profit: ${money(root.TPPortalPolicy.pullable(context.miles))} (not confirmed)`,
    `Quoted client: ${method||'Not yet quoted'}`,root.TPLabor.note(labor),
    authorized&&po&&equipment&&method?'Status: HOLD - PENDING APPROVAL':'Draft — verify bidding requirements and external approval before sending'
   ].filter(Boolean).join('\n');
   el('sq-copy-client').disabled=!(authorized&&po&&equipment);
   el('sq-copy-note').disabled=false;
   set('sq-status',authorized?'CDC Quote ready, no carrier secured.':'Confirm vehicle verification, bidding requirements and Team Lead approval before sending the CDC Quote.');
   return;
  }
  const qualified=el('sq-qualified').checked&&s.name&&s.equipment&&s.cost>0&&s.name.toLowerCase()!==p.name.toLowerCase()&&(!boat||!!val('sq-boat-backup-plan'));
  let r;
  try{r=calculate(context.miles,context.tpg,p.cost,s.cost,qualified,{...context,central:pullable&&sourcing==='central'});}
  catch(error){set('sq-status',error.message);return;}
  const first=r.swap?s:p,second=r.swap?p:s;
  el('sq-results').hidden=false;
  set('sq-price',money(r.quote));
  set('sq-primary',money(r.profit));
  set('sq-vendor',first.name||'Pending');
  set('sq-vq',money(r.primary));
  set('sq-margin',r.margin.toFixed(2)+'%');
  el('sq-backup').hidden=!r.eligible;
  set('sq-backup',r.eligible?`Backup: ${second.name} · VQ ${money(r.backup)} · TP Profit ${money(r.backupProfit)} (${r.backupMargin.toFixed(2)}%)${r.protection>0?' · Backup cost protection '+money(r.protection):''}`:'');
  set('sq-warning',r.overTPG?'Primary vendor exceeds TPG + $200 — lead approval required.':r.primary>=context.tpg+150?'Check vendors at pickup and delivery, follow up on callbacks and recruit outside vendors.':'');
  el('sq-lead').closest('label').hidden=!r.overTPG;
  set('sq-backup-status',r.eligible?'Qualified backup within tolerance. Quote protects at least $100 backup profit.':r.excluded?'Backup quote exceeds the existing tolerance.':'');
  el('sq-reason-row').hidden=r.eligible;
  root.TPSpecialty.current={result:r,primary:first,backup:r.eligible?second:null,miles:context.miles,vehicleType:context.vehicleType,equipment,po};
  el('sq-client').value=quoteEmail(context,r.quote,equipment,first.equipment);
  const missing=[];
  if(!context.valid)missing.push('resolve vehicle verification');
  if(root.TPPortalPolicy.ldFlatbedConflict(context,first.equipment)||root.TPPortalPolicy.ldFlatbedConflict(context,equipment))missing.push('resolve the LD flatbed and vendor equipment mismatch');
  if(!p.name||!p.equipment)missing.push('enter primary vendor name and equipment');
  if(boat&&(!val('sq-boat-primary-plan')||!el('sq-boat-primary-ok').checked))missing.push('confirm boat equipment and logistics');
  if(pullable&&!['central','local'].includes(sourcing))missing.push('select the carrier sourcing method');
  if(r.overTPG&&!el('sq-lead').checked)missing.push('record lead approval');
  if(!po||!equipment)missing.push('enter PO / Unit # and equipment');
  const internal=[
   note(r,{...p,name:p.name||'[vendor name]'},s,method||'Not yet quoted',val('sq-reason')||'Not confirmed'),
   root.TPLabor.note(labor),
   boat?`Vendor 1 equipment / logistics: ${val('sq-boat-primary-plan')||'Pending'}`:'',
   boat&&r.eligible?`Backup equipment / logistics: ${val('sq-boat-backup-plan')}`:'',
   r.overTPG?`Over TPG + $200 approval: ${el('sq-lead').checked?'Confirmed externally':'Pending'}`:'',
   !missing.length&&method?'Status: HOLD - PENDING APPROVAL':'Draft — quote, equipment or approvals pending'
  ];
  el('sq-note').value=internal.filter(Boolean).join('\n');
  el('sq-copy-note').disabled=false;
  el('sq-copy-client').disabled=missing.length>0;
  set('sq-status',missing.length?'Before sending: '+missing.join(' · ')+'.':method?'Update Details and set Hold / Pending Approval.':'Client quote ready. Select how the client was quoted to finalize the internal notes.');
 }
 async function copy(id){
  const target=el(id);
  try{await navigator.clipboard.writeText(target.value??target.textContent);set('sq-copy-status','Copied.');}
  catch{target.focus();target.select?.();set('sq-copy-status','Clipboard unavailable. Select and copy the text manually.');}
 }
 for(const [button,id] of [['sq-copy-guide','sq-guide'],['sq-copy-client','sq-client'],['sq-copy-note','sq-note']])el(button).addEventListener('click',()=>copy(id));
 function changed(event){
  const id=event.target.id;
  if(['sq-qualified','sq-boat-primary-ok','sq-fallback-check'].includes(id))clear(['sq-lead','sq-boat-over-ok']);
  if(savedIds.includes(id)&&!['sq-method','sq-po','sq-reason'].includes(id)){
   clear(['sq-lead','sq-boat-over-ok']);
   if(id==='sq-travel-source')clear(['sq-fallback-check']);
   if(id.startsWith('sq-b-')||id==='sq-boat-backup-plan')clear(['sq-qualified']);
   if(id.startsWith('sq-p-')||id==='sq-boat-primary-plan'||id==='sq-equipment')clear(['sq-boat-primary-ok']);
  }
  set('sq-copy-status','');render();
 }
 const form=el('sq-form');
 for(const event of ['input','change']){
  form.addEventListener(event,changed);
  for(const id of ['sq-guide-pickup','sq-guide-dropoff','sq-guide-pickup-zip','sq-guide-dropoff-zip'])el(id).addEventListener(event,()=>{resetConfirmations();render();});
 }
 form.addEventListener('submit',event=>event.preventDefault());
 el('sq-reset').addEventListener('click',()=>{
  if(root.TPSavedMoves&&!root.TPSavedMoves.canReset())return;
  verified=null;form.reset();root.TPLabor.reset();
  root.dispatchEvent(new Event('tp-specialty-reset'));render();set('sq-copy-status','');
 });
 root.addEventListener('tp-specialty-unit',event=>{
  const unit=event.detail;
  if(unit?.valid||unit?.pricingReady)activate(unit);
  else if(verified)activate(null);
 });
 root.addEventListener('tp-unit-kind-change',()=>activate(null));
 root.TPSavedWorkspace={
  read:()=>({labor:root.TPLabor.read(),vendorEvidence:{
   primary:el('sq-boat-primary-ok').checked?vendorEvidence('sq-p','sq-boat-primary-plan'):null,
   backup:el('sq-qualified').checked?vendorEvidence('sq-b','sq-boat-backup-plan'):null
  },fields:Object.fromEntries(savedIds.map(id=>[id,el(id).value]))}),
  prepare(){verified=null;root.TPLabor.reset();},
  restore(data){
   root.TPLabor.restore(data.labor);
   for(const id of savedIds)el(id).value=typeof data.fields?.[id]==='string'?data.fields[id]:'';
   // Use the restored native VCR recommendation, including the current LD policy.
   if(verified&&!val('sq-equipment'))el('sq-equipment').value=verified.equipment||'';
   resetConfirmations();
   const evidence=data.vendorEvidence;
   if(evidence?.primary&&evidence.primary===vendorEvidence('sq-p','sq-boat-primary-plan'))el('sq-boat-primary-ok').checked=true;
   if(evidence?.backup&&evidence.backup===vendorEvidence('sq-b','sq-boat-backup-plan'))el('sq-qualified').checked=true;
   render();
  }
 };
 root.TPLabor.mount(el('sq-travel-policy'),()=>{clear([...approvals,'sq-rate-confirm']);render();});
 if(new URLSearchParams(location.search).has('verification')){
  try{
   const key='tp.portal.specialty.v1',snapshot=JSON.parse(sessionStorage.getItem(key));
   sessionStorage.removeItem(key);
   if(snapshot?.version===1&&Date.now()>=snapshot.createdAt&&Date.now()-snapshot.createdAt<=600000&&['tow','split-tow'].includes(snapshot.serviceType)&&snapshot.vehicleType!=='travel-trailer'&&Number.isFinite(snapshot.tpg)&&snapshot.tpg>0&&Number.isFinite(snapshot.miles)&&snapshot.miles>=0){
    activate({...snapshot,valid:true,equipment:snapshot.vehicleType==='ld'?'Flatbed Tow Truck':snapshot.equipment});
   }
  }catch{}
  history.replaceState(null,'',location.pathname);
 }
 render();
})(typeof window==='undefined'?globalThis:window);
