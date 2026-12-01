/* Specialty quote policy. TPG is provided by the VCR engine or explicit verified handoff. */
(function(root){
 const cents=n=>Math.round(Number(n)*100);
 function calculate(miles,tpg,primary,secondary,qualified,boat=null){
  if(!Number.isFinite(miles)||miles<0||!Number.isFinite(tpg)||tpg<=0||!Number.isFinite(primary)||primary<=0)throw Error('Enter valid mileage, VCR TPG and vendor cost.');
  const a=cents(primary), b=qualified&&Number.isFinite(secondary)&&secondary>0?cents(secondary):0;
  if(a<=0||cents(tpg)<=0)throw Error('Costs and TPG must be positive.');
  const swap=b>0&&b<a, low=swap?b:a, high=b>0?Math.max(a,b):0;
  const eligible=b>0&&high*100<=low*115;
  const basis=eligible?high:low, base=boat?.specializedBoat?cents(root.TPBoat.profit(miles)):miles<=20?7500:miles<=50?15000:miles<=150?20000:25000;
  const surplus=basis<cents(tpg)?(miles<=20?5000:10000):0;
  const quote=basis+base+surplus;
  return {swap,eligible,excluded:b>0&&!eligible,basis:basis/100,primary:low/100,backup:eligible?high/100:null,base:base/100,surplus:surplus/100,protection:(basis-low)/100,quote:quote/100,profit:(quote-low)/100,backupProfit:eligible?(quote-high)/100:null,margin:(quote-low)/quote*100,backupMargin:eligible?(quote-high)/quote*100:null,overTPG:boat?.isBoat?basis>cents(tpg)+20000:basis*100>cents(tpg)*110,ceiling:Math.floor(low*115/100)/100};
 }
 const money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'});
 function note(r,p,s,method,reason){const first=r.swap?s:p, second=r.swap?p:s;return [`- Vendor name: ${first.name}` ,`- Vendor quote: ${money(r.primary)}`,`- Availability PU & delivery // ${first.pickup} / ${first.delivery}`, ...(r.eligible?[`- Backup vendor: ${second.name}`,`- Backup vendor quote: ${money(r.backup)}`,`- Backup availability PU & delivery // ${second.pickup} / ${second.delivery}`]:[`- Backup vendor: ${reason}`]),`- Client quote amount: ${money(r.quote)}`,`- Quoted client: // ${method}`].join('\n');}
 root.TPSpecialty={calculate,note};
 if(typeof document==='undefined')return;
 const el=id=>document.getElementById(id), val=id=>el(id).value.trim(), num=id=>val(id)===''?NaN:Number(val(id));
 const ids=['sq-miles','sq-type','sq-service','sq-hitch','sq-length','sq-special','sq-labor'];
 let verified=null, unitSeen=false, manualMode=false, boatMode=false;
 const readVendor=k=>({name:val(k+'-name'),cost:num(k+'-cost'),pickup:val(k+'-pickup'),delivery:val(k+'-delivery')});
 const complete=v=>v.name&&Number.isFinite(v.cost)&&v.cost>0&&v.pickup&&v.delivery;
 const set=(id,t)=>{el(id).textContent=t};
 const moneyLine=(label,n)=>`${label}: ${money(n)}`;
 function mode(){ids.forEach(id=>el(id).disabled=!!verified||boatMode);el('sq-verified').hidden=!verified;el('sq-clear').hidden=boatMode;el('sq-manual').hidden=boatMode||!!verified||!manualMode;el('sq-manual-choice').hidden=boatMode||!!verified||manualMode;el('sq-boat-primary').hidden=!boatMode;el('sq-boat-backup').hidden=!boatMode;el('sq-qualified-label').textContent=boatMode?'Backup vendor confirmed appropriate equipment, dimensions, hull / trailer condition, handling, legal route and all-in cost including any permits / escorts; availability confirmed':'Equipment and availability confirmed';el('sq-guide-panel').hidden=!verified;set('sq-source',verified?'Verified VCR TPG — '+verified.equipment:boatMode?'Complete the boat VCR before sourcing.':manualMode?'Calculated using the shared VCR pricing engine':'Complete the Unit VCR above to populate equipment and TPG, or choose manual quick pricing.');}
 function importVCR(){if(!new URLSearchParams(location.search).has('verification'))return;try{const raw=sessionStorage.getItem('tp.portal.specialty.v1');sessionStorage.removeItem('tp.portal.specialty.v1');const x=JSON.parse(raw);if(!x||x.version!==1||Date.now()-x.createdAt>600000||Date.now()<x.createdAt||!['tow','split-tow'].includes(x.serviceType)||!Number.isFinite(x.miles)||x.miles<0||!Number.isFinite(x.tpg)||x.tpg<=0)throw Error('Invalid or expired verification.');if(x.vehicleType==='travel-trailer')throw Error('Use the current Unit VCR to confirm trailer towability.');verified=x;el('sq-equipment').value=x.equipment||'';el('sq-miles').value=x.miles;el('sq-type').value=x.vehicleType;el('sq-service').value=x.serviceType;set('sq-verified-info',`${x.vehicleType} • ${x.miles} loaded miles • ${money(x.tpg)} TPG`);}catch(e){set('sq-status','VCR transfer expired or unavailable. Use manual VCR pricing.');}history.replaceState(null,'',location.pathname);}
 function calculateTPG(){if(verified)return verified.tpg;if(boatMode||!manualMode)return 0;const m=num('sq-miles'), l=num('sq-labor'), length=num('sq-length');if(!Number.isFinite(m)||m<0||!Number.isInteger(l)||l<0||!val('sq-type'))return 0;if(val('sq-type')==='travel-trailer')return 0;return root.TPSharedTPG.getTPG(val('sq-type'),m,{serviceType:val('sq-service'),specialty:el('sq-special').checked,laborCount:l,hitchType:val('sq-hitch'),length:Number.isFinite(length)?length:0});}
 let current=null,internal='',client='';
 function render(){current=null;root.TPSpecialty.current=null;el('sq-boat-over-row').hidden=true;internal='';client='';el('sq-copy-note').disabled=true;el('sq-copy-client').disabled=true;el('sq-note').value='';el('sq-client').value='';el('sq-results').hidden=true;el('sq-trailer').hidden=val('sq-type')!=='travel-trailer';const tpg=calculateTPG();set('sq-tpg',tpg>0?money(tpg):'—');
 el('sq-guide').value=verified?`I have a ${verified.unit||verified.vehicleType} going from ${val('sq-guide-pickup')||'[pickup]'} to ${val('sq-guide-dropoff')||'[delivery]'} — ${verified.miles} loaded miles.\nEquipment: ${verified.equipment}\n${verified.logistics||[verified.description,verified.length?'Length: '+verified.length+' ft':'',verified.dimensions?.[1]?'Hauling height: '+verified.dimensions[1]+' ft':''].filter(Boolean).join('\n')}\nThe job pays ${money(verified.tpg)} all-in. What is your pickup and delivery availability?`:'';
 el('sq-copy-guide').disabled=!verified;
 if(boatMode&&!verified){set('sq-status','Complete boat verification first; manual pricing is disabled for boat moves.');return;}
 if(!verified&&manualMode&&val('sq-type')==='travel-trailer'){set('sq-status','Use the Unit VCR to confirm trailer towability and Ball Hitch pricing.');return;}
 const p=readVendor('sq-p'), s=readVendor('sq-b');const qualified=el('sq-qualified').checked&&!!s.name&&Number.isFinite(s.cost)&&s.cost>0&&s.name.toLowerCase()!==p.name.toLowerCase()&&(!boatMode||!!val('sq-boat-backup-plan'));let r;try{r=calculate(verified?verified.miles:num('sq-miles'),tpg,p.cost,s.cost,qualified,verified);}catch(e){set('sq-status',e.message);return;}current=r;el('sq-results').hidden=false;set('sq-price',money(r.quote));set('sq-primary',money(r.profit));set('sq-backup',r.eligible?money(r.backupProfit):'Not protected');set('sq-breakdown',[moneyLine('Pricing vendor cost',r.basis),moneyLine(verified?.specializedBoat?'Boat minimum profit':'Standard profit',r.base),moneyLine('Under-TPG surplus',r.surplus),moneyLine('Backup cost protection',r.protection),`Primary profit margin: ${r.margin.toFixed(1)}%`,`Backup pricing ceiling: ${money(r.ceiling)}`,`Recommended primary: ${(r.swap?s:p).name||'Enter vendor name'}`].join('\n'));set('sq-warning',r.overTPG?(boatMode?'Pricing vendor exceeds VCR TPG + $200 — external leadership approval required.':'Pricing vendor exceeds 110% of VCR TPG — review before quoting. Specialty approval policy not configured.'):'');el('sq-boat-over-row').hidden=!(boatMode&&r.overTPG);set('sq-backup-status',r.eligible?'Qualified backup within 15% — quote uses higher cost.':r.excluded?'Vendor price difference exceeds 15% — lower qualified vendor used, backup not protected.':'No qualified backup vendor.');el('sq-reason-row').hidden=r.eligible;
 const reason=val('sq-reason'), method=val('sq-method');
 const missing=[];if(boatMode&&(!val('sq-boat-primary-plan')||!el('sq-boat-primary-ok').checked))missing.push('Vendor 1 boat equipment / logistics verification');if(boatMode&&r.overTPG&&!el('sq-boat-over-ok').checked)missing.push('external leadership approval for over-TPG boat quote'); if(!p.name)missing.push('Vendor 1 name');if(!p.pickup)missing.push('Vendor 1 pickup availability');if(!p.delivery)missing.push('Vendor 1 delivery availability');if(!r.eligible&&!reason)missing.push('reason for quoting without backup');
 const backupMissing=[];if(boatMode&&!val('sq-boat-backup-plan'))backupMissing.push('boat equipment / handling plan');if(!s.name)backupMissing.push('name');if(!(s.cost>0))backupMissing.push('cost');if(!s.pickup)backupMissing.push('pickup availability');if(!s.delivery)backupMissing.push('delivery availability');if(!el('sq-qualified').checked)backupMissing.push('equipment/availability confirmation');if(s.name&&s.name.toLowerCase()===p.name.toLowerCase())backupMissing.push('a different vendor');
 if(!r.eligible&&!r.excluded){
   let preview='';if(Number.isFinite(s.cost)&&s.cost>0){const draft=calculate(milesForPreview(),tpg,p.cost,s.cost,true,verified);preview=draft.eligible?'Backup cost is within 15%; potential protected quote '+money(draft.quote)+'. ': 'Backup cost is outside 15% tolerance. ';}
   set('sq-backup-status',preview+'Backup not yet qualified: '+backupMissing.join(', ')+'.');
 }
 function milesForPreview(){return verified?verified.miles:num('sq-miles');}
 const first=r.swap?s:p, second=r.swap?p:s, miles=verified?verified.miles:num('sq-miles');
 root.TPSpecialty.current={result:r,primary:first,backup:r.eligible?second:null,miles,vehicleType:verified?verified.vehicleType:val('sq-type'),equipment:val('sq-equipment'),po:val('sq-po')};
 client=`Hello,\n\nPlease see below and advise if approved:\n\nPO/Unit #${val('sq-po')||'[enter PO]'}: ${money(r.quote)}\nMileage: ${miles}\nEquipment: ${val('sq-equipment')||'[confirm equipment]'}\n\nLet us know if this is approved and we will plan accordingly.`;
 internal=note(r,{...p,name:p.name||'[vendor name]',pickup:p.pickup||'[pending]',delivery:p.delivery||'[pending]'},{...s,pickup:s.pickup||'[pending]',delivery:s.delivery||'[pending]'},method||'Not yet quoted',reason||'Not confirmed');
 el('sq-client').value=client;if(!r.eligible&&s.name)internal+='\n- Additional vendor (not qualified for backup pricing): '+s.name+(Number.isFinite(s.cost)?' / '+money(s.cost):'');const basisVendor=r.eligible?second:first;
           internal+='\n- Vendor quoted off: '+(basisVendor.name||'[vendor name]')+' / '+money(r.basis);
           if(verified?.notes)internal+='\n\nVCR VERIFICATION\n'+verified.notes;
           if(boatMode)internal+='\nVendor 1 equipment / logistics: '+(val('sq-boat-primary-plan')||'Pending')+'\nVendor 1 verification: '+(el('sq-boat-primary-ok').checked&&val('sq-boat-primary-plan')?'Agent confirmed with vendor':'Pending')+(r.eligible?'\nBackup equipment / logistics: '+val('sq-boat-backup-plan')+'\nBackup verification: Agent confirmed with vendor':'')+(r.overTPG?'\nOver TPG + $200 approval: '+(el('sq-boat-over-ok').checked?'Confirmed externally':'Pending'):'');
           if(r.eligible&&(!second.pickup||!second.delivery))missing.push('backup pickup/delivery availability');
           if(!val('sq-po'))missing.push('PO / Unit #');if(!val('sq-equipment'))missing.push('equipment');
           const finalized=!missing.length&&!!method&&el('sq-lead').checked;
           internal=finalized?internal+'\n- Status: HOLD - PENDING APPROVAL': 'DRAFT - incomplete, not approved or not yet quoted\n'+internal;
           el('sq-note').value=internal;
 el('sq-copy-note').disabled=false;
 const sendMissing=[...missing];if(!el('sq-lead').checked)sendMissing.push('lead approval');
 el('sq-copy-client').disabled=sendMissing.length>0;
 set('sq-status',sendMissing.length?'Draft previews available. Before sending client quote: '+sendMissing.join(', ')+'.':(method?'Quote note ready. Update Details and set Hold / Pending Approval.':'Client quote ready to copy. Select how the client was quoted to finalize internal notes.'));}

 async function copy(value){try{await navigator.clipboard.writeText(value);set('sq-copy-status','Copied.');}catch{set('sq-copy-status','Clipboard unavailable. Select and copy the text manually.');}}
 el('sq-copy-guide').addEventListener('click',()=>copy(el('sq-guide').value));el('sq-copy-client').addEventListener('click',()=>{render();if(!el('sq-copy-client').disabled)copy(client);});el('sq-copy-note').addEventListener('click',()=>copy(internal));el('sq-clear').addEventListener('click',()=>{if(boatMode)return;verified=null;manualMode=true;el('sq-lead').checked=false;mode();render();});el('sq-reset').addEventListener('click',()=>{verified=null;unitSeen=false;manualMode=false;boatMode=false;el('sq-form').reset();window.dispatchEvent(new Event('tp-specialty-reset'));mode();render();set('sq-copy-status','');});el('sq-form').addEventListener('input',()=>{set('sq-copy-status','');render();});el('sq-form').addEventListener('change',render);el('sq-form').addEventListener('submit',e=>e.preventDefault());function clearBoatConfirmations(clearPlans=false){for(const id of ['sq-boat-primary-ok','sq-qualified','sq-boat-over-ok','sq-lead'])el(id).checked=false;if(clearPlans)for(const id of ['sq-boat-primary-plan','sq-boat-backup-plan'])el(id).value='';}
function clearQuoteFields(){for(const id of ['sq-p-name','sq-p-cost','sq-p-pickup','sq-p-delivery','sq-b-name','sq-b-cost','sq-b-pickup','sq-b-delivery','sq-po','sq-method','sq-equipment','sq-reason','sq-guide-pickup','sq-guide-dropoff'])el(id).value='';clearBoatConfirmations(true);}
window.addEventListener('tp-unit-kind-change',event=>{boatMode=!!event.detail.boat;verified=null;unitSeen=true;manualMode=false;clearQuoteFields();mode();render();});
window.addEventListener('tp-specialty-unit',event=>{
 const x=event.detail;
 if(!x||(x.isBoat&&!x.valid)){if(x?.isBoat)boatMode=true;if(unitSeen||boatMode){verified=null;el('sq-equipment').value='';el('sq-type').value='';el('sq-miles').value='';clearBoatConfirmations(true);mode();render();}return;}
 unitSeen=true;manualMode=false;boatMode=!!x.isBoat;
 const changed=!verified||['vehicleType','serviceType','miles','tpg','equipment','fingerprint','isBoat'].some(k=>verified[k]!==x[k]);
 if(changed){clearBoatConfirmations(boatMode);}
 verified=x;el('sq-miles').value=x.miles;el('sq-type').value=x.vehicleType;el('sq-service').value=x.serviceType;el('sq-equipment').value=x.equipment||'';
 set('sq-verified-info',`${x.isBoat?'Boat — '+(x.pullable?'pullable trailer':'specialized transport'):x.vehicleType} | ${x.miles} loaded miles | ${money(x.tpg)} TPG`);mode();render();
});
function quoteChanged(event){const id=event.target.id;if(['sq-p-name','sq-p-cost','sq-b-name','sq-b-cost','sq-qualified','sq-miles','sq-type','sq-service','sq-hitch','sq-length','sq-special','sq-labor','sq-equipment','sq-po','sq-reason','sq-p-pickup','sq-p-delivery','sq-b-pickup','sq-b-delivery','sq-boat-primary-plan','sq-boat-backup-plan','sq-boat-primary-ok','sq-boat-over-ok','sq-guide-pickup','sq-guide-dropoff'].includes(id)){
 el('sq-lead').checked=false;
 if(id!=='sq-boat-over-ok')el('sq-boat-over-ok').checked=false;
 if(boatMode&&(['sq-p-name','sq-p-cost','sq-p-pickup','sq-p-delivery','sq-boat-primary-plan','sq-equipment','sq-guide-pickup','sq-guide-dropoff'].includes(id)))el('sq-boat-primary-ok').checked=false;
 if(boatMode&&(['sq-b-name','sq-b-cost','sq-b-pickup','sq-b-delivery','sq-boat-backup-plan','sq-equipment','sq-guide-pickup','sq-guide-dropoff'].includes(id)))el('sq-qualified').checked=false;
 render();}}
el('sq-form').addEventListener('input',quoteChanged);el('sq-form').addEventListener('change',quoteChanged);
el('sq-manual-open').addEventListener('click',()=>{if(boatMode)return;manualMode=true;mode();render();});
el('sq-manual-close').addEventListener('click',()=>{manualMode=false;el('sq-lead').checked=false;mode();render();document.getElementById('unit-vcr').scrollIntoView();});
importVCR();mode();render();
})(typeof window==='undefined'?globalThis:window);
