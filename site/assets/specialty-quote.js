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
 if(typeof document==='undefined')return;
 const el=id=>document.getElementById(id), val=id=>el(id).value.trim(), num=id=>val(id)===''?NaN:Number(val(id));
 function renderNPA(context){
  const active=val('sq-npa-client')==='npa';el('sq-npa-panel').hidden=!active;set('sq-npa-warning','');set('sq-npa-allowance','');if(!active)return;
  const type=context?.vehicleType||val('sq-type');const rawLength=context?.length??val('sq-length');const length=rawLength===''?NaN:Number(rawLength);
  const cls=root.TPNPA.classify(type,length,!!context?.isBoat||val('sq-manual-kind').startsWith('boat-'));
  const miles=context?.miles??num('sq-miles');const allowance=root.TPNPA.rate(cls,miles);
  if(allowance===null){set('sq-npa-allowance',type==='travel-trailer'&&!cls?'Enter trailer length to determine MD / HD.':!cls?'No confirmed MD / HD rate for this unit.':miles>500?'Mileage exceeds the published 500-mile schedule. Confirm contracted rate.':'Enter valid loaded miles.');return;}
  set('sq-npa-allowance','NPA contracted rate ('+cls.toUpperCase()+'): '+money(allowance));
  const warnings=[];for(const [label,id] of [['Vendor 1','sq-p-cost'],['Vendor 2','sq-b-cost']]){const over=root.TPNPA.overage(num(id),allowance);if(over>0)warnings.push(label+': Quote is higher than NPA contracted rate by '+money(over));}set('sq-npa-warning',warnings.join('\n'));
 }
 const ids=['sq-miles','sq-type','sq-service','sq-hitch','sq-length','sq-special','sq-labor','sq-manual-unit','sq-manual-kind','sq-manual-confirm'];
 let verified=null, unitSeen=false, manualMode=true, boatMode=false, manualLocked=false, lastVCR=null;
 const readVendor=k=>({name:val(k+'-name'),cost:num(k+'-cost'),eta:val(k+'-eta'),equipment:val(k+'-equipment')});
 const complete=v=>v.name&&Number.isFinite(v.cost)&&v.cost>0;
 const set=(id,t)=>{el(id).textContent=t};
 const moneyLine=(label,n)=>`${label}: ${money(n)}`;
 function mode(){ids.forEach(id=>el(id).disabled=!!verified);el('sq-verified').hidden=!verified;el('sq-clear').hidden=false;el('sq-manual').hidden=!!verified||!manualMode;el('sq-manual-choice').hidden=!!verified||manualMode;el('sq-boat-primary').hidden=!boatMode;el('sq-boat-backup').hidden=!boatMode;el('sq-qualified-label').textContent=boatMode?'Backup vendor confirmed appropriate equipment, dimensions, hull / trailer condition, handling, legal route and all-in cost including any permits / escorts; availability confirmed':'Equipment and availability confirmed';el('sq-guide-panel').hidden=false;set('sq-source',verified?(verified.valid?'Verified VCR TPG — ':'VCR pricing estimate — verification pending: ')+verified.equipment:manualMode?'Manual inputs - not VCR verified':'Complete the Unit VCR above to populate equipment and TPG, or choose manual quick pricing.');}
 function importVCR(){if(!new URLSearchParams(location.search).has('verification'))return;try{const raw=sessionStorage.getItem('tp.portal.specialty.v1');sessionStorage.removeItem('tp.portal.specialty.v1');const x=JSON.parse(raw);if(!x||x.version!==1||Date.now()-x.createdAt>600000||Date.now()<x.createdAt||!['tow','split-tow'].includes(x.serviceType)||!Number.isFinite(x.miles)||x.miles<0||!Number.isFinite(x.tpg)||x.tpg<=0)throw Error('Invalid or expired verification.');if(x.vehicleType==='travel-trailer')throw Error('Use the current Unit VCR to confirm trailer towability.');verified={...x,valid:true};el('sq-equipment').value=x.equipment||'';el('sq-miles').value=x.miles;el('sq-type').value=x.vehicleType;el('sq-service').value=x.serviceType;set('sq-verified-info',`${x.vehicleType} • ${x.miles} loaded miles • ${money(x.tpg)} TPG`);}catch(e){set('sq-status','VCR transfer expired or unavailable. Use manual VCR pricing.');}history.replaceState(null,'',location.pathname);}
 function calculateTPG(){if(verified)return verified.tpg;if(!manualMode)return 0;const m=num('sq-miles'), l=0, length=num('sq-length');if(!Number.isFinite(m)||m<0||!Number.isInteger(l)||l<0||!val('sq-type'))return 0;if(val('sq-type')==='travel-trailer'||val('sq-manual-kind')!=='standard')return 0;return root.TPSharedTPG.getTPG(val('sq-type'),m,{serviceType:val('sq-service'),specialty:el('sq-special').checked,laborCount:l,hitchType:val('sq-hitch'),length:Number.isFinite(length)?length:0});}
 let current=null,internal='',client='';
 function render(){if(!verified&&manualMode){boatMode=val('sq-manual-kind').startsWith('boat-');mode();}el('sq-travel-policy').hidden=true;el('sq-fallback-check-row').hidden=true;current=null;root.TPSpecialty.current=null;el('sq-boat-over-row').hidden=true;internal='';client='';el('sq-copy-note').disabled=true;el('sq-copy-client').disabled=true;el('sq-note').value='';el('sq-client').value='';el('sq-results').hidden=true;el('sq-trailer').hidden=val('sq-type')!=='travel-trailer';const baseTPG=calculateTPG();const laborResult=root.TPLabor.update(verified||{vehicleType:val('sq-type'),serviceType:val('sq-service'),hitch:val('sq-hitch'),length:num('sq-length'),isBoat:boatMode,tpg:baseTPG});const tpg=baseTPG>0?baseTPG+laborResult.total:baseTPG;set('sq-tpg',tpg>0?money(tpg):'—');
 const kind=val('sq-manual-kind'),m=num('sq-miles');
 const context=verified?{...verified,tpg}:(!manualMode?null:{manual:true,vehicleType:kind==='pullable'?'travel-trailer':val('sq-type'),serviceType:val('sq-service'),miles:m,tpg,unit:val('sq-manual-unit')||val('sq-type')||'unit',equipment:val('sq-equipment'),isBoat:kind.startsWith('boat-'),specializedBoat:kind==='boat-specialized',damageGate:kind==='pullable'?'no':'yes',towConfirmed:kind==='pullable'});
 renderNPA(context);
 el('sq-guide').value=context&&tpg>0?`Hello I’m calling with Transit Pros - I have a move in your area you might be interested in. It’s a ${context.unit||context.vehicleType} going from ${root.TPZip?.location('sq-guide-pickup')||val('sq-guide-pickup')||'[pickup]'} to ${root.TPZip?.location('sq-guide-dropoff')||val('sq-guide-dropoff')||'[drop off]'} - a total of ${context.miles} loaded miles. ${context.provisional?'The preliminary pricing estimate is':'I have a preapproved rate of'} ${money(context.tpg)}${context.provisional?' (equipment verification pending)':' from my client'} - wondering if you’d be interested in transporting this unit?\n\nIf yes:\nHow soon after approval would you be able to pick up the unit, and when would you be able to deliver?\n\nADDITIONAL DETAILS TO CONFIRM WITH VENDOR\nEquipment: ${context.equipment}${context.logistics?'\n'+context.logistics:context.description?'\n'+context.description:''}`:'';
 el('sq-copy-guide').disabled=!(context&&tpg>0&&Number.isFinite(context.miles)&&context.miles>=0);
 if(!context){set('sq-status','Choose manual entry or complete VCR.');return;}
 if(!verified&&(!Number.isFinite(m)||m<0||!val('sq-type')&&kind==='standard')){set('sq-status','Enter loaded mileage and vehicle class.');return;}
 if(!verified&&kind==='pullable'&&val('sq-service')!=='tow'){set('sq-status','Pullable trailer policy applies to tow only.');return;}
 if(!verified&&val('sq-type')==='travel-trailer'&&kind==='standard'){set('sq-status','Use Unit VCR for travel trailer equipment and TPG.');return;}
 if(!verified&&kind!=='standard'){set('sq-status','Use the applicable Unit VCR to calculate TPG for this transport category.');return;}
 const pullable=root.TPPortalPolicy.isPullable(context);
 el('sq-travel-policy').hidden=!pullable;el('sq-lead').closest('label').hidden=true;
 const policy=pullable?root.TPPortalPolicy.trailer(context.miles):null;
 if(policy){set('sq-travel-instructions',`Post immediately to Central Dispatch at ${money(policy.rate)}/loaded mile (${money(policy.rate*context.miles)} total). ${context.miles<=1000?'List availability 48-72 hours; monitor 24-hour bidding period. ': 'Review market offers as received. '}${context.miles>=200&&context.miles<=1000?'Bump within 6 hours. ':''}Bid locally in parallel and log offers in dispatch system. ${policy.localLimit!==null?'Check local bids at or below '+money(policy.localLimit)+' before fallback. ':''}${policy.fallback!==null?'Fallback estimate: '+money(policy.fallback)+' (no carrier secured).':context.miles<200?'After 24 hours, source local ERS vendor pricing.':'Market-based quote; escalate significant exceptions.'}`);}
 const fallback=pullable&&val('sq-travel-source')==='fallback';
 el('sq-fallback-check-row').hidden=!fallback;
 if(fallback){
  if(policy.fallback===null){set('sq-status','No fixed fallback for this mileage. Obtain a qualified vendor quote.');return;}
  el('sq-lead').closest('label').hidden=false;const price=policy.fallback+laborResult.total, po=val('sq-po'), equipment=val('sq-equipment');
  client=`Hello,\n\nPlease see below and advise if approved:\n\nPO/Unit #${po||'[enter PO]'}: ${money(price)}\nMileage: ${context.miles}\n${root.TPZip?.lines()?root.TPZip.lines()+"\n":""}Equipment: ${equipment||'[confirm equipment]'}\n\nLet us know if this is approved and we will plan accordingly.`;
  internal=`ESTIMATED FALLBACK - no vendor secured\nClient quote: ${money(price)}\nEstimated carrier allowance: ${money(price-root.TPPortalPolicy.pullable(context.miles))}\nTarget profit: ${money(root.TPPortalPolicy.pullable(context.miles))} (not confirmed)\nQuoted client: ${val('sq-method')||'Not yet quoted'}`;
  if(laborResult.total)internal+='\n'+root.TPLabor.note(laborResult);el('sq-client').value=client;el('sq-note').value=internal;el('sq-copy-note').disabled=false;
  el('sq-copy-client').disabled=!(po&&equipment);const fallbackReady=!!(el('sq-fallback-check').checked&&el('sq-lead').checked&&(verified?verified.valid:el('sq-manual-confirm').checked));
  set('sq-status',!po||!equipment?'Enter PO and equipment for quote paperwork.':!fallbackReady?'Draft ready to copy. Before sending: confirm bidding period, local bids, verification and lead approval.':'Fallback estimate ready; vendor not secured.');return;
 }
 const p=readVendor('sq-p'), s=readVendor('sq-b');const pricingContext=context?{...context,central:pullable&&val('sq-travel-source')==='central'}:null;const qualified=el('sq-qualified').checked&&!!s.name&&!!s.equipment&&Number.isFinite(s.cost)&&s.cost>0&&s.name.toLowerCase()!==p.name.toLowerCase()&&(!boatMode||!!val('sq-boat-backup-plan'));let r;try{r=calculate(context.miles,tpg,p.cost,s.cost,qualified,pricingContext);}catch(e){set('sq-status',e.message);return;}current=r;el('sq-results').hidden=false;set('sq-price',money(r.quote));set('sq-primary',money(r.profit));set('sq-backup',r.eligible?money(r.backupProfit):'Not protected');set('sq-breakdown',[moneyLine('Pricing vendor cost',r.basis),moneyLine(verified?.specializedBoat?'Boat minimum profit':'Standard profit',r.base),moneyLine('Under-TPG surplus',r.surplus),moneyLine('Backup cost protection',r.protection),`Primary profit margin: ${r.margin.toFixed(1)}%`,`Backup pricing ceiling: ${money(r.ceiling)}`,`Recommended primary: ${(r.swap?s:p).name||'Enter vendor name'}`].join('\n'));set('sq-warning',r.overTPG?'Primary vendor exceeds TPG + $200 - lead approval required.':r.primary>=tpg+150?'Check vendors at pickup and delivery; follow up on callbacks; recruit outside vendors.':'');el('sq-lead').closest('label').hidden=!r.overTPG;el('sq-boat-over-row').hidden=true;set('sq-backup-status',r.eligible?'Qualified backup within the backup tolerance — quote protects at least $100 backup profit.':r.excluded?'Vendor price difference exceeds the backup tolerance — lower qualified vendor used, backup not protected.':'No qualified backup vendor.');el('sq-reason-row').hidden=r.eligible;
 const reason=val('sq-reason'), method=val('sq-method');
 const missing=[];if(verified&&!verified.valid)missing.push('VCR verification: '+(verified.missingVerification||[]).join(', '));if(!verified&&!el('sq-manual-confirm').checked)missing.push('independent unit, equipment and pricing verification');if(boatMode&&(!val('sq-boat-primary-plan')||!el('sq-boat-primary-ok').checked))missing.push('Vendor 1 boat equipment / logistics verification'); if(!p.name)missing.push('Vendor 1 name');if(!p.equipment)missing.push('Vendor 1 actual equipment');if(pullable&&!['central','local'].includes(val('sq-travel-source')))missing.push('carrier sourcing method');
 const backupMissing=[];if(boatMode&&!val('sq-boat-backup-plan'))backupMissing.push('boat equipment / handling plan');if(!s.name)backupMissing.push('name');if(!s.equipment)backupMissing.push('actual equipment');if(!(s.cost>0))backupMissing.push('cost');if(!el('sq-qualified').checked)backupMissing.push('equipment/availability confirmation');if(s.name&&s.name.toLowerCase()===p.name.toLowerCase())backupMissing.push('a different vendor');
 if(!r.eligible&&!r.excluded){
   let preview='';if(Number.isFinite(s.cost)&&s.cost>0){const draft=calculate(milesForPreview(),tpg,p.cost,s.cost,true,pricingContext);preview=draft.eligible?'Backup cost is within the backup tolerance; potential protected quote '+money(draft.quote)+'. ': 'Backup cost is outside the backup tolerance. ';}
   set('sq-backup-status',preview+'Backup not yet qualified: '+backupMissing.join(', ')+'.');
 }
 function milesForPreview(){return context.miles;}
 const first=r.swap?s:p, second=r.swap?p:s, miles=context.miles;
 root.TPSpecialty.current={result:r,primary:first,backup:r.eligible?second:null,miles,vehicleType:verified?verified.vehicleType:val('sq-type'),equipment:val('sq-equipment'),po:val('sq-po')};
 client=`Hello,\n\nPlease see below and advise if approved:\n\nPO/Unit #${val('sq-po')||'[enter PO]'}: ${money(r.quote)}\nMileage: ${miles}\n${root.TPZip?.lines()?root.TPZip.lines()+"\n":""}Equipment: ${val('sq-equipment')||'[confirm equipment]'}\n\nLet us know if this is approved and we will plan accordingly.`;
 internal=note(r,{...p,name:p.name||'[vendor name]'},{...s},method||'Not yet quoted',reason||'Not confirmed');if(laborResult.total)internal+='\n- '+root.TPLabor.note(laborResult);
 el('sq-client').value=client;const basisVendor=first;
           internal+='\n- Vendor quoted off: '+(basisVendor.name||'[vendor name]')+' / '+money(r.basis);
           
           if(boatMode)internal+='\nVendor 1 equipment / logistics: '+(val('sq-boat-primary-plan')||'Pending')+'\nVendor 1 verification: '+(el('sq-boat-primary-ok').checked&&val('sq-boat-primary-plan')?'Agent confirmed with vendor':'Pending')+(r.eligible?'\nBackup equipment / logistics: '+val('sq-boat-backup-plan')+'\nBackup verification: Agent confirmed with vendor':'')+(r.overTPG?'\nOver TPG + $200 approval: '+(el('sq-lead').checked?'Confirmed externally':'Pending'):'');
           
           if(!val('sq-po'))missing.push('PO / Unit #');if(!val('sq-equipment'))missing.push('equipment');
           const finalized=!missing.length&&!!method&&(!r.overTPG||el('sq-lead').checked);
           internal=finalized?internal+'\n- Status: HOLD - PENDING APPROVAL': 'DRAFT - incomplete, not approved or not yet quoted\n'+internal;
           if(!verified)internal='MANUAL INPUT - not VCR verified\n'+internal;el('sq-note').value=internal;
 el('sq-copy-note').disabled=false;
 const sendMissing=[...missing];if(r.overTPG&&!el('sq-lead').checked)sendMissing.push('lead approval for primary vendor over TPG + $200');
 el('sq-copy-client').disabled=!(val('sq-po')&&val('sq-equipment')); 
 set('sq-status',sendMissing.length?'Draft paperwork available. Before sending client quote: '+sendMissing.join(', ')+'.':(method?'Quote note ready. Update Details and set Hold / Pending Approval.':'Client quote ready to copy. Select how the client was quoted to finalize internal notes.'));}

 async function copy(value){try{await navigator.clipboard.writeText(value);set('sq-copy-status','Copied.');}catch{set('sq-copy-status','Clipboard unavailable. Select and copy the text manually.');}}
 el('sq-copy-guide').addEventListener('click',()=>copy(el('sq-guide').value));el('sq-copy-client').addEventListener('click',()=>{render();if(!el('sq-copy-client').disabled)copy(client);});el('sq-copy-note').addEventListener('click',()=>copy(internal));el('sq-clear').addEventListener('click',()=>{if(verified){el('sq-special').checked=false;el('sq-labor').value='0';el('sq-manual-unit').value=verified.unit||'';el('sq-manual-kind').value=verified.isBoat?(verified.specializedBoat?'boat-specialized':'boat-pullable'):verified.vehicleType==='travel-trailer'&&verified.damageGate==='no'&&verified.towConfirmed?'pullable':'standard';el('sq-manual-confirm').checked=false;}verified=null;manualMode=true;manualLocked=true;clearBoatConfirmations(false);el('sq-lead').checked=false;mode();render();});el('sq-reset').addEventListener('click',()=>{if(window.TPSavedMoves&&!window.TPSavedMoves.canReset())return;verified=null;unitSeen=false;manualMode=true;manualLocked=false;lastVCR=null;boatMode=false;el('sq-form').reset();root.TPLabor.reset();window.dispatchEvent(new Event('tp-specialty-reset'));mode();render();set('sq-copy-status','');});el('sq-form').addEventListener('input',()=>{set('sq-copy-status','');render();});el('sq-form').addEventListener('change',render);el('sq-form').addEventListener('submit',e=>e.preventDefault());function clearBoatConfirmations(clearPlans=false){for(const id of ['sq-boat-primary-ok','sq-qualified','sq-boat-over-ok','sq-lead'])el(id).checked=false;if(clearPlans)for(const id of ['sq-boat-primary-plan','sq-boat-backup-plan'])el(id).value='';}
function clearQuoteFields(){el('sq-fallback-check').checked=false;for(const id of ['sq-p-equipment','sq-b-equipment','sq-travel-source','sq-p-name','sq-p-cost','sq-b-name','sq-b-cost','sq-po','sq-method','sq-equipment','sq-reason','sq-guide-pickup','sq-guide-dropoff'])el(id).value='';clearBoatConfirmations(true);}
window.addEventListener('tp-unit-kind-change',event=>{boatMode=!!event.detail.boat;verified=null;lastVCR=null;unitSeen=true;manualMode=true;manualLocked=false;clearBoatConfirmations(false);el('sq-manual-confirm').checked=false;el('sq-manual-kind').value=boatMode?'boat-specialized':'standard';mode();render();});
window.addEventListener('tp-specialty-unit',event=>{
 const x=event.detail;lastVCR=x;
 if(manualLocked)return;
 if(!x||!(x.valid||x.pricingReady)){if(verified){verified=null;manualMode=true;clearBoatConfirmations(false);el('sq-manual-confirm').checked=false;el('sq-fallback-check').checked=false;mode();render();}return;}
 unitSeen=true;manualMode=false;boatMode=!!x.isBoat;
 const changed=!verified||['vehicleType','serviceType','miles','tpg','equipment','fingerprint','isBoat'].some(k=>verified[k]!==x[k]);
 if(changed){el('sq-manual-confirm').checked=false;clearBoatConfirmations(false);el('sq-fallback-check').checked=false;el('sq-method').value='';}
 verified=x;el('sq-miles').value=x.miles;el('sq-type').value=x.vehicleType;el('sq-service').value=x.serviceType;el('sq-equipment').value=x.equipment||'';
 set('sq-verified-info',`${x.isBoat?'Boat — '+(x.pullable?'pullable trailer':'specialized transport'):x.vehicleType} | ${x.miles} loaded miles | ${money(x.tpg)} TPG`);mode();render();
});
function quoteChanged(event){const id=event.target.id;if(!verified&&(ids.includes(id)||id==='sq-equipment')){manualLocked=true;if(id!=='sq-manual-confirm')el('sq-manual-confirm').checked=false;}if([ 'sq-manual-unit','sq-manual-kind','sq-manual-confirm','sq-p-equipment','sq-b-equipment','sq-travel-source','sq-fallback-check','sq-p-eta','sq-p-name','sq-p-cost','sq-b-eta','sq-b-name','sq-b-cost','sq-qualified','sq-miles','sq-type','sq-service','sq-hitch','sq-length','sq-special','sq-labor','sq-equipment','sq-po','sq-reason','sq-boat-primary-plan','sq-boat-backup-plan','sq-boat-primary-ok','sq-boat-over-ok','sq-guide-pickup','sq-guide-dropoff'].includes(id)){
 el('sq-lead').checked=false;
 if(['sq-b-equipment','sq-b-eta','sq-b-name','sq-b-cost'].includes(id))el('sq-qualified').checked=false;
 if(id==='sq-travel-source')el('sq-fallback-check').checked=false;
 if(id!=='sq-boat-over-ok')el('sq-boat-over-ok').checked=false;
 if(boatMode&&(['sq-p-eta','sq-p-name','sq-p-cost','sq-boat-primary-plan','sq-equipment','sq-guide-pickup','sq-guide-dropoff'].includes(id)))el('sq-boat-primary-ok').checked=false;
 if(boatMode&&(['sq-b-eta','sq-b-name','sq-b-cost','sq-boat-backup-plan','sq-equipment','sq-guide-pickup','sq-guide-dropoff'].includes(id)))el('sq-qualified').checked=false;
 render();}}
root.TPSpecialty.pricingChanged=quoteChanged;
el('sq-form').addEventListener('input',quoteChanged);el('sq-form').addEventListener('change',quoteChanged);
// TP intake location listeners: controls now live above the form but remain associated with it.
for(const id of ['sq-guide-pickup','sq-guide-dropoff','sq-guide-pickup-zip','sq-guide-dropoff-zip']){for(const event of ['input','change'])el(id).addEventListener(event,()=>{el('sq-copy-status').textContent='';if(id.endsWith('-zip')){el('sq-lead').checked=false;el('sq-fallback-check').checked=false;if(boatMode){el('sq-boat-primary-ok').checked=false;el('sq-qualified').checked=false;}}else quoteChanged({target:el(id)});render();});}

el('sq-manual-open').addEventListener('click',()=>{manualMode=true;manualLocked=true;mode();render();});
el('sq-manual-close').addEventListener('click',()=>{manualMode=true;manualLocked=false;el('sq-lead').checked=false;if(lastVCR?.valid||lastVCR?.pricingReady)window.dispatchEvent(new CustomEvent('tp-specialty-unit',{detail:lastVCR}));else{mode();render();document.getElementById('unit-vcr').scrollIntoView();}});
 const savedIds=['sq-npa-client','sq-miles','sq-type','sq-service','sq-hitch','sq-length','sq-special','sq-labor','sq-manual-unit','sq-manual-kind','sq-travel-source','sq-guide-pickup','sq-guide-dropoff','sq-p-eta','sq-b-eta','sq-p-name','sq-p-equipment','sq-p-cost','sq-boat-primary-plan','sq-b-name','sq-b-equipment','sq-b-cost','sq-boat-backup-plan','sq-reason','sq-po','sq-equipment','sq-method'];
 root.TPSavedWorkspace={read:()=>({labor:root.TPLabor.read(),manual:!verified,fields:Object.fromEntries(savedIds.map(id=>[id,el(id).type==='checkbox'?el(id).checked:el(id).value]))}),prepare:()=>{root.TPLabor.reset();verified=null;lastVCR=null;manualLocked=false;manualMode=true;},restore:data=>{root.TPLabor.restore(data.labor);if(data.manual){verified=null;manualMode=true;manualLocked=true;}else{manualMode=false;manualLocked=false;}for(const id of savedIds){const c=el(id),x=data.fields?.[id];if(c.type==='checkbox')c.checked=x===true;else c.value=typeof x==='string'?x:'';}if(verified){el('sq-miles').value=verified.miles;el('sq-type').value=verified.vehicleType;el('sq-service').value=verified.serviceType;el('sq-equipment').value=verified.equipment||'';}clearBoatConfirmations(false);el('sq-manual-confirm').checked=false;el('sq-fallback-check').checked=false;mode();render();}};
 root.TPLabor.mount(el('sq-tpg').closest('p'),()=>{el('sq-lead').checked=false;el('sq-fallback-check').checked=false;render();});
 importVCR();mode();render();
})(typeof window==='undefined'?globalThis:window);
