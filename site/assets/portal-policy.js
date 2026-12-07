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
function conditionLines(t){
 const out=[],add=(label,value)=>{if(value!==''&&value!=null&&value!==false)out.push(label+': '+value);};
 add('VIN',t.vin);add('Unit',t.unitDescription||(['md-rv','hd-rv','diesel-pusher-rv'].includes(t.vehicleType)?'Actual RV identity pending':[t.vinYear,t.vinMake,t.vinModel].filter(Boolean).join(' '))||'Pending');add('Vehicle Type',unitTypes[t.vehicleType]||t.vehicleType);add('Service',t.serviceType==='tow'?'Tow':t.serviceType==='split-tow'?'Split Tow':t.serviceType);if(['tow','split-tow'].includes(t.serviceType))add('Loaded Miles',t.miles);
 add('Scene',sceneNames[t.sceneType]||t.sceneType);add('Disablement', [t.components?.join(', '),t.disablementDescription||t.serviceDetails].filter(Boolean).join(' – '));for(const [k,v] of Object.entries(t.damageDetails||{}))add(k,v);
 add('Length',t.length?t.length+' ft':'');
 add('Height',t.height?t.height+' ft':'');
 const motorhome=['md-rv','hd-rv','diesel-pusher-rv'].includes(t.vehicleType);
 add('Axles',motorhome?(t.tpAxlesConfirmed?t.numberOfAxles:'Unverified'):t.numberOfAxles);
 add('Rolls in Neutral / Driveline Disconnected',t.canRollInNeutral);
 for(const [k,label] of [['tractorLength','Tractor length (ft)'],['trailerLength','Trailer length (ft)'],['tractorHeight','Tractor height (ft)'],['trailerHeight','Trailer height (ft)'],['haulScope','Hauling scope'],['axlesRolling','Axles rolling'],['frontTireCondition','Front tire'],['rearTireCondition','Rear tire'],['spareTireAvailable','Spare available'],['steerAxleDamage','Steer axle damage'],['driveAxleDamage','Drive axle damage'],['tagAxleDamage','Tag axle damage'],['suspensionDamage','Suspension damage'],['brakesLocked','Brakes locked'],['tpFront','Front axle / tires'],['tpRear','Rear axle / tires'],['tractorFrontTire','Tractor front tire'],['tractorRearTire','Tractor rear tire'],['tractorFrontAxleRolling','Tractor front axle rolling'],['tractorRearAxleRolling','Tractor rear axle rolling'],['tractorWindFairing','Wind fairing'],['trailerFrontTire','Trailer front tire'],['trailerRearTire','Trailer rear tire'],['trailerAxlesRolling','Trailer axles rolling'],['trailerCanChainAxle','Chain axle possible'],['trailerLoaded','Trailer loaded']])add(label,t[k]);
 if(t.trailerLoaded==='Yes')add('Trailer weight',t.trailerWeight||'Unknown');
 if(motorhome){add('Motorhome Class',t.motorhomeClass);add('Slides In',t.motorhomeSlidesIn);add('Air Suspension',t.airSuspension);}
 if(t.vehicleType==='travel-trailer'){add('Hitch Type',t.hitchType);add('Slides In',t.trailerSlidesIn);add('Has power',t.trailerHasPower);add('Jacks lowered',t.trailerJacksLowered);}
 if(t.airBrakes)add('Air Brakes',t.airBrakes);
   add('Keys on site',t.keysOnSite);add('Operable',t.operable);
   if(t.vinGVWRClass)add('GVWR class',t.vinGVWRClass);
   if(t.maxGVWR)add('Max GVWR',t.maxGVWR);
 return [...new Set(out)];
}
function carrierDetails(t){
 const condition=conditionLines(t).filter(line=>!/^(VIN|Unit|Vehicle Type|Service|Loaded Miles):/.test(line));
 return [...condition,...materialRequirements(t)].join('\n');
}
function concise(t){
 return ['VEHICLE CONDITION REPORT','',...conditionLines(t),'','CARRIER REQUIREMENTS',...materialRequirements(t),'','INTERNAL PRICING',`TPG: ${t.liveTPG>0?money(t.liveTPG):'Pending'}`].join('\n');
}
root.TPPortalPolicy={standard,trailer,trailerQuote,concise,carrierDetails,ldFlatbedConflict,savings,over,pullable,isPullable,boatMinimum,target};
})(typeof window==='undefined'?globalThis:window);
