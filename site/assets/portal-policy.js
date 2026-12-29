(function(root){
'use strict';
const cents=n=>Math.round(Number(n)*100);
function standard(m,below=false,non=false){return non?125:m<=20?(below?175:125):m<=50?(below?200:150):m<=100?(below?275:225):m<=300?(below?325:275):(below?425:325);}
function savings(cost,tpg){return Number.isFinite(cost)&&Number.isFinite(tpg)&&tpg>0&&cents(tpg)-cents(cost)>=5000;}
function over(cost,tpg){return cents(cost)-cents(tpg)>20000;}
function pullable(m){return m<=100?200:m<=300?275:325;}
function isPullable(x){return !!x&&(x.isBoat?!x.specializedBoat&&x.pullable===true:x.vehicleType==='travel-trailer'&&x.damageGate==='no'&&x.towConfirmed===true&&x.serviceType==='tow');}
function boatMinimum(m){return m<=50?200:m<=200?300:500;}
function target(m,cost,tpg,{non=false,specializedBoat=false,pullableUnit=false,specialty=false}={}){return specializedBoat?boatMinimum(m)+(specialty&&savings(cost,tpg)?(m<=20?50:100):0):pullableUnit?pullable(m):standard(m,savings(cost,tpg),non);}
function trailer(m){return {rate:m<400?3:m<=1000?2.5:2,fallback:m>=200&&m<=1000?((m<400?4.5:4)*m+pullable(m)):null,localLimit:m>=200&&m<=1000?4*m:null};}
function trailerQuote(tpg,basis,central,m){return Math.max(central?cents(tpg):0,cents(basis)+cents(pullable(m)))/100;}
const unitTypes={ld:'Light Duty',md:'Medium Duty',hd:'Heavy Duty','md-rv':'Medium Duty Motorhome','hd-rv':'Heavy Duty Motorhome','diesel-pusher-rv':'Diesel Pusher','travel-trailer':'Travel Trailer','semi-trailer':'Semi Trailer','semi-combination':'Tractor and Trailer',tractor:'Tractor'};
const money=value=>Number(value).toLocaleString('en-US',{style:'currency',currency:'USD'});
function ldFlatbedConflict(unit,equipment){
 return unit.vehicleType==='ld'&&unit.equipment==='Flatbed Tow Truck'&&/wheel[\s-]*lift/i.test(equipment)&&!/flat[\s-]*bed|rollback/i.test(equipment);
}
function materialRequirements(t){
 const lines=new Map();
 const add=value=>{
  const text=String(value||'').trim().replace(/[.!]+$/,'');
  const key=text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if(key&&!lines.has(key)&&![...lines.keys()].some(other=>other.includes(key)||key.includes(other)))lines.set(key,text);
 };
 add(t.dispatchType);
 if(t.dispatchType==='Flatbed Tow Truck')add('Confirm loading access and capacity for the unit dimensions and condition');
 if(t.vehicleType==='diesel-pusher-rv')add('Rear-engine coach with low clearance and long rear overhang');
 if(t.vehicleType==='ld'&&t.tpFlatbedException&&t.dispatchType!=='Flatbed Tow Truck')add('Flatbed incompatibility: '+t.tpFlatbedException);
 if(t.damageGate==='unknown')add('Vehicle condition is unresolved; confirm suitability before commitment');
 if(t.damageGate==='yes'&&t.ersReview!=='confirmed')add('Confirm equipment compatibility with the reported damage');
 if(t.wheelLiftDecision==='Alternative orientation requires vendor verification')add('Carrier must confirm the vehicle-specific towing method and compatibility');
 for(const item of [...(t.aiTowNotes||[]),...(t.motorhomeScenarioNotes||[]),...(t.smartFlags||[])]){
  if(/profile inferred|length estimate|specialty equipment adjustment/i.test(item))continue;
  if(t.vehicleType==='diesel-pusher-rv'&&/rear[ -]engine.*(?:clearance|overhang)/i.test(item))continue;
  if(/disconnect|orientation|attachment|tie.down|rigging|approach angle/i.test(item)){
   add('Carrier must confirm the vehicle-specific towing method and compatibility');
   continue;
  }
  add(item);
 }
 return [...lines.values()];
}
const sceneNames={roadside:'Roadside',residence:'Residence',accident:'Accident Scene',storage:'Storage Lot',ditch:'Ditch'};
function dimension(v){const n=Math.round(Number(v)*12);return n>0?`${Math.floor(n/12)} ft${n%12?' '+n%12+' in':''}`:'';}
function conditionLines(t){
 const out=[], add=(v)=>{v=String(v||'').trim();if(v&&!/^(unknown|unverified|pending|n\/a|no|good)$/i.test(v)&&!out.some(x=>x.toLowerCase()===v.toLowerCase()))out.push(v);};
 const yes=k=>t[k]==='Yes'||t[k]===true, no=k=>t[k]==='No'||t[k]===false;
 const damage=Object.entries(t.damageDetails||{}).filter(([k,v])=>v&&!/^(no|unknown|n\/a|good)$/i.test(String(v)));
 for(const [k,v] of damage)add(`${k}: ${v}`);
 const desc=t.disablementDescription||t.serviceDetails;
 if(desc&&!damage.some(([k,v])=>[k,v].some(x=>String(x).toLowerCase()===String(desc).toLowerCase())))add(desc);
 if(!damage.length&&!desc)add(t.components?.join(', '));
 if(yes('brakesLocked'))add(yes('airBrakes')?'Locked air brakes':'Locked brakes');
 if(t.axlesRolling==='Yes')add('Axles rolling');if(t.axlesRolling==='No')add('Axles do not roll');
 if(t.canRollInNeutral==='No')add('Cannot roll in neutral');
 for(const [k,l] of [['steerAxleDamage','Steer axle damage'],['driveAxleDamage','Drive axle damage'],['tagAxleDamage','Tag axle damage'],['suspensionDamage','Suspension damage'],['trailerLoaded','Loaded trailer'],['trailerJacksLowered','Leveling jacks lowered']])if(yes(k)&&!damage.some(([d])=>l.toLowerCase().includes(d.toLowerCase())))add(l);
 for(const [k,l] of [['frontTireCondition','Front tire'],['rearTireCondition','Rear tire'],['tractorFrontTire','Tractor front tire'],['tractorRearTire','Tractor rear tire'],['trailerFrontTire','Trailer front tire'],['trailerRearTire','Trailer rear tire']])if(t[k]&&!/^(good|normal|unknown|unverified|n\/a)$/i.test(t[k]))add(l+': '+t[k]);
 for(const [k,l] of [['tractorFrontAxleRolling','Tractor front axle does not roll'],['tractorRearAxleRolling','Tractor rear axle does not roll'],['trailerAxlesRolling','Trailer axles do not roll'],['keysOnSite','Keys unavailable']])if(t[k]==='No')add(l);
 if(t.motorhomeSlidesIn==='Yes'||t.trailerSlidesIn==='Yes')add('Slides retracted');if(t.motorhomeSlidesIn==='No'||t.trailerSlidesIn==='No')add('Slides extended');
 if(yes('airBrakes')&&!yes('brakesLocked')&&yes('airSuspension'))add('Air brakes / air suspension');else{if(yes('airBrakes')&&!yes('brakesLocked'))add('Air brakes');if(yes('airSuspension'))add('Air suspension');}
 if(t.tpAxlesConfirmed&&Number(t.numberOfAxles)>0)add(t.numberOfAxles+' axles');
 if(t.hitchType)add('Hitch: '+t.hitchType);if(yes('trailerLoaded')&&t.trailerWeight)add('Trailer weight: '+t.trailerWeight);
 for(const [k,l] of [['tractorLength','Tractor length'],['tractorHeight','Tractor height'],['trailerLength','Trailer length'],['trailerHeight','Trailer height']])if(dimension(t[k]))add(l+': '+dimension(t[k]));
 if(t.haulScope)add('Hauling scope: '+t.haulScope);if(t.tpFlatbedException)add('Flatbed incompatibility: '+t.tpFlatbedException);
 return out;
}
function carrierDetails(t){return [sceneNames[t.sceneType]?'PICKUP\n'+sceneNames[t.sceneType]:'','VEHICLE CONDITION',...conditionLines(t)].filter(Boolean).join('\n');}
function concise(t){const dims=[dimension(t.length)&&dimension(t.length)+' L',dimension(t.height)&&dimension(t.height)+' H'].filter(Boolean).join(' × ');return ['VEHICLE CONDITION REPORT',t.unitDescription||[t.vinYear,t.vinMake,t.vinModel].filter(Boolean).join(' '),dims,[t.serviceType==='tow'?'Tow':t.serviceType,Number(t.miles)>0?t.miles+' loaded miles':''].filter(Boolean).join(' — '),t.tpDepartment==='specialty'&&sceneNames[t.sceneType]?'PICKUP\n'+sceneNames[t.sceneType]:'','VEHICLE CONDITION',...conditionLines(t),t.dispatchType?'Equipment: '+t.dispatchType:''].filter(Boolean).join('\n');}
root.TPPortalPolicy={dimension,standard,trailer,trailerQuote,concise,carrierDetails,ldFlatbedConflict,savings,over,pullable,isPullable,boatMinimum,target};
})(typeof window==='undefined'?globalThis:window);

