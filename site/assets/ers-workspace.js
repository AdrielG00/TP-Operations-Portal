(function(root){
'use strict';
const cents=n=>Math.round(Number(n)*100),money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'}),non=s=>['jump','tire','winch'].includes(s),goal=(s,m,specializedBoat=false,isBoat=false,cost=NaN,tpg=NaN,pullableUnit=false)=>root.TPPortalPolicy.target(m,cost,tpg,{non:non(s),specializedBoat,pullableUnit:pullableUnit||(isBoat&&!specializedBoat)}),over=(cost,tpg)=>root.TPPortalPolicy.over(cost,tpg);
function coverage({plan,service,miles,vehicle,cost,ars,manual,extra,specializedBoat=false,isBoat=false,tpg=NaN,pullableUnit=false}){
 if(!plan||!Number.isFinite(cost)||cost<=0)throw Error('Select a vendor and confirmed coverage.');
 const target=['full','100','200','manual'].includes(plan)?null:goal(service,miles,specializedBoat,isBoat,cost,tpg,pullableUnit);let base=0,additional=0,client=null;
 if(plan==='500'||plan==='1000'||plan==='none'){client=plan==='none'?0:Number(plan);if(non(service)&&plan==='1000')throw Error('2 PO non-tow is not defined. Use verified custom coverage.');base=Math.max(0,cents(cost)+cents(target)-cents(client))/100;}
 else if(plan==='100'||plan==='200'){
  if(non(service)||isBoat)throw Error('Mileage coverage for this service is not automatically defined. Use verified custom coverage.');
  const rate=vehicle==='ld'?6:['md','md-rv'].includes(vehicle)?7:['hd','hd-rv','diesel-pusher-rv','tractor','semi-trailer','semi-combination','truck-or-trailer-only'].includes(vehicle)?8:0;
  if(!rate)throw Error('Mileage rate for this class must be confirmed. Use custom coverage.');base=Math.max(0,miles-Number(plan))*rate;client=null;
 }else if(plan==='ars'){if(non(service))throw Error('Use verified custom coverage for ARS non-tow.');if(!Number.isFinite(ars)||ars<=0)throw Error('Confirm the applicable ARS contracted rate.');client=ars;additional=Math.max(0,cents(cost)+cents(target)-cents(ars))/100;}
 else if(plan==='full'){client=null;}
 else if(plan==='manual'){if(![manual,extra].every(n=>Number.isFinite(n)&&n>=0))throw Error('Enter verified base OOP and additional funds (0 where none).');client=null;base=manual;additional=extra;}
 else throw Error('Coverage not supported.');
 const baseC=cents(base),feeC=Math.round(baseC*0.035),total=(baseC+feeC)/100;
 return {base:baseC/100,fee:feeC/100,total,additional:cents(additional)/100,client,target,profit:client===null?null:(cents(client)+baseC+cents(additional)-cents(cost))/100};
}
const noOOP='No OOP Required — Proceed with dispatch.';
function financialLines(finance,cost,plan){
 if(!finance)return [];
 if(finance.total===0)return [noOOP];
 const covered=finance.client>0?money(finance.client):['100','200'].includes(plan)?plan+' miles':'';
 return [`VQ - ${money(cost)}`,...(finance.profit===null?[]:[`TP Profit - ${money(finance.profit)}`]),
  ...(covered?[`Coverage - ${covered}`]:[]),`CC Fee 3.5% - ${money(finance.fee)}`,`Total OOP - ${money(finance.total)}`];
}
function fingerprint(unit){try{return JSON.parse(unit?.fingerprint||'{}')||{};}catch{return {};}}
function vendorScript(unit,pickup,delivery){
 const f=fingerprint(unit),boat=unit.boatData||{},dim=root.TPPortalPolicy.dimension;
 const typeNames={ld:'light-duty vehicle',md:'medium-duty vehicle',hd:'heavy-duty vehicle','md-rv':'medium-duty motorhome','hd-rv':'heavy-duty motorhome','diesel-pusher-rv':'diesel pusher','travel-trailer':'travel trailer',tractor:'tractor','semi-trailer':'semi trailer','semi-combination':'tractor and trailer'};
 const name=unit.unit&&!/identity pending|^unknown$|^pending$/i.test(unit.unit)?String(unit.unit).trim():(typeNames[unit.vehicleType]||'unit');
 const lengths=unit.isBoat?[dim(boat.length)&&dim(boat.length)+' long',dim(boat.beam)&&dim(boat.beam)+' wide',dim(boat.height)&&dim(boat.height)+' high',boat.position==='trailer'&&dim(boat.trailerLength)&&dim(boat.trailerLength)+' overall with trailer']:
 [dim(unit.length||f.length)&&dim(unit.length||f.length)+' long',dim(unit.height||f.height)&&dim(unit.height||f.height)+' high',
 ...(!Number(unit.length||f.length)&&f.tractorLength?[dim(f.tractorLength)+' tractor length']:[]),
 ...(!Number(unit.height||f.height)&&f.tractorHeight?[dim(f.tractorHeight)+' tractor height']:[]),
 ...(f.trailerLength?[dim(f.trailerLength)+' trailer length']:[]),...(f.trailerHeight?[dim(f.trailerHeight)+' trailer height']:[])];
 const dimensions=lengths.filter(Boolean).join(', ');
 const service=non(unit.serviceType)?{jump:'jump start',tire:'tire service',winch:'winch service'}[unit.serviceType]:'';
 const handling=unit.isBoat&&unit.specializedBoat?[boat.loading!=='yes'?'Pickup loading required':'',boat.unloading!=='yes'?'Delivery offloading required':'',boat.permits==='yes'||unit.oversize?'Confirm any required permits and escorts in the all-in quote':''].filter(Boolean):[];
 const route=service?'The unit is in '+pickup+'.':"It's going from "+pickup+' to '+delivery+' — '+unit.miles+' loaded miles.';
 return ['Hello, this is Transit Pros. I have a '+name+(dimensions?', '+dimensions:'')+' that requires '+unit.equipment+(service?' for '+service:'')+'.',route,...handling.map(x=>x+'.'),'The job pays '+money(unit.tpg)+'. Are you available for this job?'].join('\n\n');
}
// Only confirmed damage or material disablement belongs here. Routine condition,
// scene details, rates and generic internal flags remain in the verification notes.
function damageFlags(unit,extra={}){
 if(!unit||!unit.unit)return [];
 const f=fingerprint(unit),boat=unit.boatData||{};
 if(unit.isBoat)return [boat.hullDamage==='yes'?'Hull / structural damage: '+(boat.hullDetails||'reported'):'',boat.position==='trailer'&&boat.towability==='no'?'Trailer damage / disablement: '+(boat.trailerDamage||'reported'):''].filter(Boolean);
 const c={...(f.tpCallCondition||{}),...(extra.condition||{})};
 const causes=c.rolling==='Yes'&&Array.isArray(c.causes)?c.causes:[];
 const yes=k=>f[k]==='Yes',no=k=>f[k]==='No',has=x=>causes.includes(x);
 const desc=String(f.disablementDescription||unit.description||'');
 const issue=re=>re.test(desc);
 const parts=[],add=x=>{if(x&&!parts.includes(x))parts.push(x);};
 if(c.resting==='No')add('Unit not resting on its tires');
 const suspension=has('Suspension damage')||yes('suspensionDamage')||issue(/\bsuspension\b/i);
 if(suspension)add('Suspension damage'+(['Front','Rear','Both'].includes(c.suspension)?' — '+(c.suspension==='Both'?'both ends':c.suspension.toLowerCase()+' end'):''));
 const axleDamage=[['steerAxleDamage','steer'],['driveAxleDamage','drive'],['tagAxleDamage','tag']].filter(([k])=>yes(k)).map(([,v])=>v);
 const seized=has('Seized axle')||issue(/\bseized axle\b/i);
 if(seized||axleDamage.length)add([seized?'Seized axle':'',axleDamage.length?'Damaged axle(s): '+axleDamage.join(', '):''].filter(Boolean).join(' — '));
 if(has('Locked brakes')||yes('brakesLocked')||issue(/\blocked brakes\b/i))add(yes('airBrakes')||extra.airBrakes?'Locked air brakes':'Locked brakes');
 else if(issue(/\bbrakes?\b/i))add('Brake issue reported');
 const tire=[];
 if(['Flat','Shredded','Missing'].includes(c.tire))tire.push(c.tire==='Flat'?'Flat tire(s)':c.tire==='Shredded'?'Shredded tire(s)':'Missing tire(s)');
 else if(issue(/\bflat tire\b/i))tire.push('Flat tire(s)');
 if(has('Damaged wheel'))tire.push('Damaged wheel(s)');
 if(has('Missing wheel'))tire.push('Missing wheel(s)');
 const pos=Array.isArray(c.positions)?c.positions.filter(x=>x&&x!=='Unknown'):[];
 const nativeTires=[['frontTireCondition','Front'],['rearTireCondition','Rear'],['tractorFrontTire','Tractor front'],['tractorRearTire','Tractor rear'],['trailerFrontTire','Trailer front'],['trailerRearTire','Trailer rear']].filter(([k])=>f[k]&&/not roadworthy|damaged|flat|missing|shredded|disabled/i.test(f[k])).map(([,label])=>label);
 if(tire.length||nativeTires.length)add((tire.length?tire.join('; '):'Non-roadworthy tires')+(pos.length?' — '+(pos.includes('Multiple')?'multiple positions':pos.join(', ')):nativeTires.length?' — '+nativeTires.join(', '):'')+(c.tire==='Flat'&&c.spare==='No'?'; no usable spare':''));
 if(extra.deflated)add('Air suspension deflated');
 if(extra.noPower)add('No power to operate systems');
 if(extra.jacks||yes('trailerJacksLowered'))add('Leveling jacks extended or damaged');
 if(no('motorhomeSlidesIn')||no('trailerSlidesIn'))add('Slide-outs extended');
 if(extra.trailerBrakes)add('Trailer brakes not working');
 if(extra.trailerLights)add('Trailer lights not working');
 if(yes('steeringDamage')||issue(/\bsteering\b/i))add('Steering damage / issue');
 if(yes('drivelineDamage')||issue(/\b(driveline|driveshaft|drive shaft|transmission)\b/i))add('Driveline / transmission issue');
 if(issue(/\b(frame|structural)\b/i)||f.components?.includes('Structural / Frame'))add('Structural / frame damage reported');
 else if(issue(/\b(collision damage|accident damage)\b/i))add('Collision damage reported');
 const ends=[['tractorFrontAxleRolling','Tractor front'],['tractorRearAxleRolling','Tractor rear'],['trailerAxlesRolling','Trailer']].filter(([k])=>no(k)).map(([,label])=>label);
 if(ends.length)add(ends.join(', ')+' axle(s) do not roll');
 else if((c.rolling==='Yes'||no('axlesRolling')||no('canRollInNeutral'))&&!causes.length&&!seized&&!yes('brakesLocked'))add('Wheels do not roll freely');
 if(has('Other'))add('Other physical rolling restriction reported');
 const disabledEnds=[['tpFront','Front'],['tpRear','Rear']].filter(([k])=>f[k]==='Disabled').map(([,label])=>label);
 if(disabledEnds.length&&!tire.length&&!nativeTires.length&&!axleDamage.length&&!seized)add(disabledEnds.join(' / ')+' axle or tires disabled');
 return parts;
}
// A display-only reconciliation of the rate already used by the quote and coverage.
function tpgBreakdown(base,labor,priced,total){
 if(!priced||!Number.isFinite(base)||base<=0||!Number.isFinite(total)||total<=0)return null;
 const rows=[{label:'Base TPG (before add-ons)',amount:base},...(labor?.lines||[]).map(x=>({label:x.label,amount:x.cost,addOn:true}))];
 return {rows,total};
}
root.TPERS={coverage,goal,over,financialLines,vendorScript,damageFlags,tpgBreakdown};
if(typeof document==='undefined'||!document.getElementById('ers-vcr'))return;
const e=id=>document.getElementById(id),v=id=>e(id).value.trim(),n=id=>v(id)===''?NaN:Number(v(id)),check=id=>e(id).checked,set=(id,t)=>e(id).textContent=t;
let vcrUnit=null,unit=null,serial=0,selected=null,rows=[],lastFinanceScope=null,lastQuoteScope=null,lastEquipmentScope=null,lastPaymentScope=null,finance=null,ready=false;
const boatFields=['ers-boat-equipment','ers-boat-dims','ers-boat-plan'];
const fields=['ers-verified','ers-approval','ers-extra-ok','ers-paid','ers-profit-ok'];
const savedIds=['ers-move','ers-pickup','ers-dropoff','ers-plan','ers-state','ers-ars-manual','ers-manual','ers-manual-extra'];
const emptyUnit={valid:false,miles:0,tpg:0};
let currentBreakdown=null;
root.TPERS.renderTPGBreakdown=()=>{
 const host=e('ers-tpg-breakdown');
 if(!host)return;
 const signature=JSON.stringify(currentBreakdown);
 if(host.dataset.signature===signature)return;
 host.dataset.signature=signature;
 const list=host.querySelector('dl'),pending=host.querySelector('.tpg-pending');
 pending.hidden=!!currentBreakdown;list.hidden=!currentBreakdown;
 const makeRow=({label,amount,addOn},total=false)=>{
  const row=document.createElement('div');if(total)row.className='tpg-total';
  const term=document.createElement('dt');term.textContent=label;
  const value=document.createElement('dd');value.textContent=(addOn?'+':'')+money(amount);
  row.append(term,value);return row;
 };
 list.replaceChildren(...(currentBreakdown?[...currentBreakdown.rows.map(row=>makeRow(row)),makeRow({label:'Total TPG',amount:currentBreakdown.total},true)]:[]));
};

function clearChecks(){fields.forEach(id=>{if(id!=='ers-approval')e(id).checked=false;});e('ers-disclaimer').value='';e('ers-copy-dispatch').disabled=true;}
const hide=(id,val)=>e(id).hidden=val;
const val=(r,k)=>r.node.querySelector(`[data-field="${k}"]`).value.trim();
const rowCost=r=>val(r,'outcome')==='accepted'&&unit?.valid?unit.tpg:val(r,'cost')===''?NaN:Number(val(r,'cost'));
const rowETA=r=>val(r,'eta')===''?NaN:Number(val(r,'eta'));
const quoted=r=>['accepted','counter','negotiated'].includes(val(r,'outcome'));
const complete=r=>quoted(r)&&val(r,'details')&&Number.isFinite(rowCost(r))&&rowCost(r)>0&&Number.isFinite(rowETA(r))&&rowETA(r)>=0;
function addVendor(){const id=++serial,node=document.createElement('div');node.className='ers-vendor';node.dataset.vendor=id;node.innerHTML=`<div class="ers-grid"><label>Agreed all-in rate ($)<input type="number" min="0.01" step="0.01" data-field="cost"></label><label>ETA (minutes)<input type="number" min="0" step="1" data-field="eta"></label></div><input type="hidden" data-field="outcome" value="negotiated"><label>Actual vendor equipment<input data-field="details" autocomplete="off"></label><input type="checkbox" data-field="select" hidden><p data-field="indicator"></p>`;const r={id,node};rows.push(r);e('ers-vendors').append(node);function changed(){render();}node.addEventListener('input',changed);node.addEventListener('change',changed);render();return r;}
function vehicleClass(){if(unit.vehicleType==='travel-trailer'){if(unit.hitch==='Ball')return 'md';if(['Fifth Wheel','Gooseneck'].includes(unit.hitch)&&Number(unit.length)>0)return Number(unit.length)>30?'hd-rv':'md-rv';return '';}return ['tractor','semi-trailer'].includes(unit.vehicleType)?'truck-or-trailer-only':unit.vehicleType;}
function rates(){if(unit?.isBoat)return null;const cls=vehicleClass();return root.TPERSARS?.[cls]?.[v('ers-state')];}
function disclaimer(serviceType,cost,eta,route=""){const service=serviceType==='boat'?'boat transportation':serviceType==='split-tow'?'split tow':serviceType==='jump'?'jump start':serviceType==='tire'?'tire service':serviceType==='winch'?'winch service':'tow';return `We are dispatching this unit for ${service} for ${money(cost)} including all taxes and fees${route} with an ETA of ${eta} minutes as discussed. If anything is other than described, additional services requested or any changes that would affect cost, please make sure to call 877-390-7673 for prior approval.\n*Pre-approval is required for all requests - do NOT proceed with any additional services without Transit Pros authorization.\n${non(serviceType)?'Please keep us updated should your ETA change for whatever reason so that we may keep our customer informed. On completion - please e-sign our invoice or submit an invoice to ersinvoice@transitpros.com for prompt payment processing.':'*On completion, please e-sign our invoice or submit an invoice to ersinvoice@transitpros.com along with a completed condition report and photos of any damages for prompt payment processing.'}\n*All GOA requests require notification while the driver is on scene along with photos submitted to ers@transitpros.com.\nThank you!`;}
let guidanceKey=null;
function renderGuidance(priced,calcCost,plan){
 const costs=rows.map(rowCost).concat([calcCost]);hide('ers-sourcing-tips',!(priced&&costs.some(cost=>Number.isFinite(cost)&&cost>0&&cents(cost)-cents(unit.tpg)>=15000)));
 const applicable=!!finance&&finance.total>0;
 const key=JSON.stringify([unit,selected,calcCost,plan,finance,v('ers-move'),v('ers-pickup'),v('ers-dropoff'),check('ers-extra-ok')]);
 if(key!==guidanceKey){guidanceKey=key;hide('ers-oop-guidance',true);e('ers-oop-declined').setAttribute('aria-expanded','false');for(const id of ['ers-oop-exhausted','ers-oop-denied','ers-oop-destination'])e(id).checked=false;}
 e('ers-oop-declined').disabled=!applicable;
 if(!applicable){hide('ers-oop-guidance',true);e('ers-oop-declined').setAttribute('aria-expanded','false');}
 const profit=applicable&&finance.client!==null?(cents(finance.client)+cents(check('ers-extra-ok')?finance.additional:0)-cents(calcCost))/100:null;
 const positive=profit!==null&&profit>0;hide('ers-oop-denied-row',!positive);if(!positive)e('ers-oop-denied').checked=false;
 const actions=[];if(applicable){
 if(!check('ers-oop-exhausted'))actions.push('Continue vendor sourcing and negotiation.');
 if(positive&&!check('ers-oop-denied'))actions.push('Request reduced-profit approval from Lead.');
 if(!check('ers-oop-destination'))actions.push('Explore an alternate delivery location.');
 if(check('ers-oop-exhausted')&&check('ers-oop-destination')&&(!positive||check('ers-oop-denied')))actions.push(profit===null?'Profit cannot be evaluated for this coverage. Confirm applicable client procedure with Lead before GOA or cancellation.':'Follow applicable client GOA or cancellation protocol. Refer pricing to QA.');
 }
 set('ers-oop-position',profit===null?'Profit is not evaluated for this coverage type.':'Projected profit without OOP: '+money(profit));e('ers-oop-actions').replaceChildren(...actions.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
}
function renderDisclaimer(chosen,missing){
 const service=unit.isBoat?'boat':unit.serviceType;
 e('ers-disclaimer').value=chosen&&['tow','split-tow','boat'].includes(service)&&unit.pricingReady!==false&&Number.isFinite(unit.miles)?disclaimer(service,rowCost(chosen),rowETA(chosen),root.TPDisclaimerRoute(root.TPZip.location('ers-pickup'),root.TPZip.location('ers-dropoff'),unit.miles,false)):'';
 set('ers-d-status',ready?'Ready for dispatch.':e('ers-disclaimer').value?'Draft disclaimer — authorization pending.':'Enter the move and vendor quote to preview the disclaimer.');
 const requirements=e('ers-dispatch-requirements');
 requirements.hidden=ready;
 requirements.replaceChildren(...missing.map(([message,stage])=>{
  const item=document.createElement('li');
  const link=document.createElement('button');
  link.type='button';link.className='tp-stage-link';link.textContent=message;
  link.addEventListener('click',()=>root.TPGuided.show(stage));
  item.append(link);return item;
 }));
}
function render(){
 unit=vcrUnit||emptyUnit;const baseTPG=unit.tpg;const laborResult=root.TPLabor.update(unit);unit={...unit,tpg:unit.tpg>0?unit.tpg+laborResult.total:unit.tpg,laborResult};const valid=!!(unit?.valid||unit?.pricingReady);const priced=valid&&Number.isFinite(unit.tpg)&&unit.tpg>0;
 currentBreakdown=tpgBreakdown(baseTPG,laborResult,priced,unit.tpg);
 root.TPERS.renderTPGBreakdown();

 set('ers-vcr-status',unit.valid?'VCR complete.':unit.pricingReady?'Verification needed: '+(unit.missingVerification||[]).join(', '):unit.missingPricing?.length?'Complete '+unit.missingPricing.join(', ')+'.':'Complete the VCR.');
 set('ers-equipment',unit.equipment||'Pending');
 set('ers-tpg',priced?money(unit.tpg):'—');
 set('ers-limit',priced?money(unit.tpg+200):'—');
 const pickup=root.TPZip?.location('ers-pickup')||v('ers-pickup')||'[pickup]';
 const delivery=root.TPZip?.location('ers-dropoff')||v('ers-dropoff')||'[delivery]';
 const rateConfirmed=unit.valid&&!unit.provisional;
 set('ers-guide',priced&&unit.equipment?vendorScript(unit,pickup,delivery):'Complete equipment and mileage in Intake to populate the script.');
 set('ers-guide-warning',priced&&!rateConfirmed?'Verification needed: '+(unit.missingVerification||unit.missing||[]).join(', '):'');
 for(const r of rows){const cost=rowCost(r),status=r.node.querySelector('[data-field=indicator]');let label='';if(priced&&Number.isFinite(cost)&&cost>0){label=cost<=unit.tpg?`${money(unit.tpg-cost)} at / below TPG`:over(cost,unit.tpg)?`${money(cost-unit.tpg)} over TPG — external approval required`:`${money(cost-unit.tpg)} over TPG — within agent authority`;status.className=cost<=unit.tpg?'ers-ok':over(cost,unit.tpg)?'ers-block':'ers-warn';}status.textContent=label;const radio=r.node.querySelector('[data-field=select]');radio.disabled=!complete(r);if(!radio.disabled)selected=r.id;else if(selected===r.id)selected=null;radio.checked=selected===r.id;}
 const chosen=rows.find(r=>r.id===selected),chosenOK=!!(chosen&&complete(chosen));set('ers-vendor-status',chosenOK?`Quote entered • ${money(rowCost(chosen))} • ${rowETA(chosen)} min`:'Enter the agreed vendor price, ETA and actual equipment.');
 const plan=v('ers-plan'),isARS=plan==='ars',rate=valid&&isARS?rates():null;
 hide('ers-state-row',!isARS);hide('ers-ars-manual-row',!isARS||!!rate);hide('ers-manual-row',plan!=='manual');hide('ers-manual-extra-row',plan!=='manual');
 const calcCost=chosenOK?rowCost(chosen):NaN;
 let message='',calculated=null;
 if(chosenOK&&plan){
  try{
   calculated=coverage({plan,service:unit.serviceType,miles:unit.miles,vehicle:vehicleClass(),specializedBoat:!!unit.specializedBoat,isBoat:!!unit.isBoat,pullableUnit:root.TPPortalPolicy.isPullable(unit),tpg:unit.tpg,cost:calcCost,ars:rate?rate[0]*unit.miles+rate[1]:n('ers-ars-manual'),manual:n('ers-manual'),extra:n('ers-manual-extra')});
  }catch(error){message=error.message;}
 }
 hide('ers-boat-confirm-row',!(valid&&unit.isBoat));
 const boatVerificationOK=!unit.isBoat||boatFields.slice(1).every(id=>!!v(id));
 const route=[pickup,delivery];
 const equipmentScope=JSON.stringify([unit.fingerprint,unit.equipment,root.TPSceneVendorNotes?.(),route,chosenOK?val(chosen,'details'):null,...boatFields.map(id=>v(id))]);
 const quoteScope=JSON.stringify([equipmentScope,unit.tpg,calcCost,chosenOK?rowETA(chosen):null,v('ers-move')]);
 const financeScope=JSON.stringify([equipmentScope,unit.tpg,calcCost,v('ers-move'),plan,calculated]);
 if(equipmentScope!==lastEquipmentScope){e('ers-verified').checked=false;lastEquipmentScope=equipmentScope;}
 if(quoteScope!==lastQuoteScope){e('ers-approval').checked=false;lastQuoteScope=quoteScope;}
 if(financeScope!==lastFinanceScope){e('ers-profit-ok').checked=false;e('ers-extra-ok').checked=false;lastFinanceScope=financeScope;}
 const coveredProfit=calculated?.client>0?(cents(calculated.client)-cents(calcCost))/100:null;
 const canWaive=calculated?.total>0&&['500','1000'].includes(plan)&&coveredProfit>0;
 const belowTarget=calculated?.target!=null&&calculated.profit!=null&&calculated.profit<calculated.target;
 const needProfit=canWaive||belowTarget;
 const waived=canWaive&&check('ers-profit-ok');
 finance=waived?{...calculated,base:0,fee:0,total:0,profit:coveredProfit}:calculated;
 const paymentScope=JSON.stringify([financeScope,finance?.total]);
 if(paymentScope!==lastPaymentScope){e('ers-paid').checked=false;lastPaymentScope=paymentScope;}
 const needApproval=chosenOK&&priced&&over(calcCost,unit.tpg);
 const needExtra=!!finance&&finance.additional>0;
 const needPaid=!!finance&&finance.total>0;
 hide('ers-profit-row',!needProfit);
 set('ers-profit-label',canWaive?'Team Lead approved reduced profit to waive OOP':finance?.profit<0?'External management approval obtained for projected loss':'External lead approval obtained for reduced profit');
 hide('ers-approval-row',!needApproval);hide('ers-extra-row',!needExtra);hide('ers-paid-row',!needPaid);
 hide('ers-oop-declined',!needPaid);
 const lines=financialLines(finance,calcCost,plan);
 set('ers-coverage-status',message);
 set('ers-finance',lines.join('\n'));
 const missing=[];
 if(!unit.valid||!unit.equipment)missing.push(['Complete VCR: '+((unit.missingVerification||unit.missing||[]).join(', ')||'identify the unit and equipment'),0]);
 if(!chosenOK)missing.push(['Enter vendor price, ETA and actual equipment',2]);
 if(needApproval&&!check('ers-approval'))missing.push(['Record external approval for the over-TPG quote',2]);
 if(!finance)missing.push(['Select and calculate applicable coverage',3]);
 if(belowTarget&&!check('ers-profit-ok'))missing.push([finance.profit<0?'Record management loss approval':'Record lead reduced-profit approval',3]);
 if(!boatVerificationOK)missing.push(['Enter loaded boat dimensions and handling / permit plan',3]);
 const equipmentConflict=chosenOK&&root.TPPortalPolicy.ldFlatbedConflict(unit,val(chosen,'details'));
 if(equipmentConflict)missing.push(['Resolve the LD flatbed and vendor equipment mismatch',2]);
 const sameEquipment=chosenOK&&unit.valid&&unit.equipmentReviewed&&unit.equipment.trim().toLowerCase()===val(chosen,'details').toLowerCase();
 e('ers-verified').closest('label').hidden=!!sameEquipment||!!equipmentConflict;
 if(!equipmentConflict&&!sameEquipment&&!check('ers-verified'))missing.push(['Confirm appropriate equipment',3]);
 if(needExtra&&!check('ers-extra-ok'))missing.push(['Record additional funds approval',3]);
 if(needPaid&&!check('ers-paid'))missing.push(['Confirm OOP payment',3]);
 ready=missing.length===0;
 renderDisclaimer(chosen,missing);
 renderGuidance(priced,calcCost,plan);
 const boatDetails=unit.isBoat&&unit.unit?['VEHICLE CONDITION REPORT',`Unit: ${unit.unit}`,`Loaded Miles: ${unit.miles}`,'', 'CARRIER REQUIREMENTS',unit.logistics,'','INTERNAL PRICING',`TPG: ${money(unit.tpg)}`].join('\n'):'';
 e('ers-vcr-note').value=boatDetails||(unit.unit?unit.notes||'':'');
 root.TPAccident?.update(unit);
 const moveNotes=chosenOK?[
  `Actual equipment: ${val(chosen,'details')}`,`ETA: ${rowETA(chosen)} minutes`,...lines,
  needPaid?(check('ers-paid')?'OOP payment confirmed':'OOP payment pending'):'',
  waived?'Team Lead approved reduced profit to waive OOP':'',
  needApproval&&check('ers-approval')?'Over-TPG quote approved externally':'',
  needExtra&&check('ers-extra-ok')?'Additional client funds approved externally':'',
  ...boatFields.flatMap((id,index)=>v(id)?[["Equipment variance","Loaded dimensions / capacity","Handling / permit plan"][index]+': '+v(id)]:[]),
  root.TPLabor.note(laborResult)
 ]:[];
 e('ers-oop-note').value=moveNotes.filter(Boolean).join('\n');
 e('ers-scene-note').value=root.TPSceneNotes?.()||'';
 e('ers-combined-note').value=[root.TPVCRNotes?.()||e('ers-vcr-note').value,e('ers-scene-note').value].filter(Boolean).join('\n');
 for(const button of document.querySelectorAll('[data-copy]')){const target=button.dataset.copy;button.disabled=target==='ers-guide'?!priced||!unit.equipment:target==='ers-disclaimer'?!ready:!e(target).value;}
 }
 root.addEventListener('tp-ers-unit',ev=>{vcrUnit=ev.detail;render();});
 root.addEventListener('tp-unit-kind-change',()=>{vcrUnit=null;render();});
 e('ers-oop-declined').addEventListener('click',()=>{const panel=e('ers-oop-guidance');panel.hidden=!panel.hidden;e('ers-oop-declined').setAttribute('aria-expanded',String(!panel.hidden));});
 for(const id of ['ers-oop-exhausted','ers-oop-denied','ers-oop-destination'])e(id).addEventListener('change',render);

 for(const id of [...savedIds,'ers-pickup-zip','ers-dropoff-zip',...boatFields,...fields]){e(id).addEventListener('input',render);e(id).addEventListener('change',render);}
 for(const st of [...new Set(Object.values(root.TPERSARS||{}).flatMap(x=>Object.keys(x)))].sort()){const o=document.createElement('option');o.value=st;o.textContent=st;e('ers-state').append(o);}
 function resetVendor(){
  rows=[];serial=0;selected=null;lastFinanceScope=null;lastQuoteScope=null;lastEquipmentScope=null;lastPaymentScope=null;
  e('ers-approval').checked=false;e('ers-vendors').replaceChildren();clearChecks();
  return addVendor();
 }
 e('ers-reset').addEventListener('click',()=>{
  if(root.TPSavedMoves&&!root.TPSavedMoves.canReset())return;
  vcrUnit=null;
  for(const id of [...savedIds,...boatFields])e(id).value='';
  root.TPLabor.reset();resetVendor();
  root.dispatchEvent(new Event('tp-ers-reset'));set('ers-copy-status','');
 });
 for(const b of document.querySelectorAll('[data-copy]'))b.addEventListener('click',async()=>{
  render();
  if(b.disabled)return;
  const target=e(b.dataset.copy);
  try{await navigator.clipboard.writeText(target.value??target.textContent);set('ers-copy-status','Copied.');}
  catch{target.focus();target.select?.();set('ers-copy-status','Clipboard unavailable. Select and copy the text manually.');}
 });
 root.TPSavedWorkspace={
  read:()=>({accident:root.TPAccident?.read(),labor:root.TPLabor.read(),equipmentConfirmation:check('ers-verified')?lastEquipmentScope:null,fields:Object.fromEntries([...savedIds,...boatFields].map(id=>[id,e(id).value])),vendors:rows.map(r=>Object.fromEntries(['cost','eta','details'].map(k=>[k,val(r,k)])))}),
  restore(data){
   root.TPAccident?.restore(data.accident);
   root.TPLabor.restore(data.labor);
   for(const id of savedIds)e(id).value=typeof data.fields?.[id]==='string'?data.fields[id]:'';
   const row=resetVendor();
   const vendor=(Array.isArray(data.vendors)&&data.vendors.find(v=>v?.cost))||data.vendors?.[0]||{};
   for(const key of ['cost','eta','details'])row.node.querySelector('[data-field="'+key+'"]').value=typeof vendor[key]==='string'?vendor[key]:'';
   render();
   if(unit.isBoat)for(const id of boatFields)e(id).value=typeof data.fields?.[id]==='string'?data.fields[id]:'';
   render();
   if(data.equipmentConfirmation&&data.equipmentConfirmation===lastEquipmentScope)e('ers-verified').checked=true;
   render();
  }
 };
 root.TPLabor.mount(e('ers-coverage'),render);
 addVendor();
})(typeof window==='undefined'?globalThis:window);

