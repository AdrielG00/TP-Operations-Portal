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
function concise(t){
 const out=[],add=(label,value)=>{if(value!==''&&value!=null&&value!==false)out.push(label+': '+value);};
 add('VIN',t.vin);add('Unit',t.unitDescription||(['md-rv','hd-rv','diesel-pusher-rv'].includes(t.vehicleType)?'Actual RV identity pending':[t.vinYear,t.vinMake,t.vinModel].filter(Boolean).join(' '))||'Pending');add('Vehicle class',t.vehicleType);add('Service',t.serviceType);if(['tow','split-tow'].includes(t.serviceType))add('Loaded miles',t.miles);
 if(t.tpDepartment!=='specialty')add('Scene',t.sceneType);add('Disablement', [t.components?.join(', '),t.disablementDescription||t.serviceDetails].filter(Boolean).join(' - '));for(const [k,v] of Object.entries(t.damageDetails||{}))add(k,v);
 for(const [k,label] of [['length','Length (ft)'],['height','Height (ft)'],['tractorLength','Tractor length (ft)'],['trailerLength','Trailer length (ft)'],['tractorHeight','Tractor height (ft)'],['trailerHeight','Trailer height (ft)'],['haulScope','Hauling scope'],['canRollInNeutral','Can roll in neutral / driveline disconnected'],['axlesRolling','Axles rolling'],['frontTireCondition','Front tire'],['rearTireCondition','Rear tire'],['spareTireAvailable','Spare available'],['steerAxleDamage','Steer axle damage'],['driveAxleDamage','Drive axle damage'],['tagAxleDamage','Tag axle damage'],['suspensionDamage','Suspension damage'],['brakesLocked','Brakes locked'],['tpFront','Front axle / tires'],['tpRear','Rear axle / tires'],['tractorFrontTire','Tractor front tire'],['tractorRearTire','Tractor rear tire'],['tractorFrontAxleRolling','Tractor front axle rolling'],['tractorRearAxleRolling','Tractor rear axle rolling'],['tractorWindFairing','Wind fairing'],['trailerFrontTire','Trailer front tire'],['trailerRearTire','Trailer rear tire'],['trailerAxlesRolling','Trailer axles rolling'],['trailerCanChainAxle','Chain axle possible'],['trailerLoaded','Trailer loaded']])add(label,t[k]);
 if(t.trailerLoaded==='Yes')add('Trailer weight',t.trailerWeight||'Unknown');
 if(['md-rv','hd-rv','diesel-pusher-rv'].includes(t.vehicleType)){add('Motorhome class',t.motorhomeClass);add('Slides in',t.motorhomeSlidesIn);add('Air suspension',t.airSuspension||'Unknown');add('Confirmed axle count',t.tpAxlesConfirmed?t.numberOfAxles:'Unknown - verification required');}
 if(t.vehicleType==='travel-trailer'){add('Hitch',t.hitchType);add('Axle count',t.numberOfAxles);add('Slides in',t.trailerSlidesIn);add('Has power',t.trailerHasPower);add('Jacks lowered',t.trailerJacksLowered);}
 if(t.airBrakes)add('Air brakes',t.airBrakes);
   add('Keys on site',t.keysOnSite);add('Operable',t.operable);
   if(t.vinGVWRClass)add('GVWR class',t.vinGVWRClass);
   if(t.maxGVWR)add('Max GVWR',t.maxGVWR);
   if(!['md-rv','hd-rv','diesel-pusher-rv','travel-trailer'].includes(t.vehicleType)&&t.numberOfAxles)add('Axle count',t.numberOfAxles);
   for(const warning of t.aiTowNotes||[])add('Safety advisory',warning);
   for(const warning of t.motorhomeScenarioNotes||[])add('Coach advisory',warning);
 add('Equipment',t.dispatchType||'Pending');add('TPG',Number(t.liveTPG)>0?'$'+Number(t.liveTPG).toFixed(2):'Pending');
 if(t.damageGate==='no')add('Safe towing',t.towConfirmed?'Agent confirmed':'Confirmation pending');else if(t.damageGate)add('Equipment review',t.ersReview==='confirmed'?'Agent confirmed equipment and pricing basis':'Pending');
 if(t.wheelLiftDecision==='Alternative orientation requires vendor verification')add('Towing orientation',t.equipmentReason?.split(' | ')[0]);
 for(const flag of t.smartFlags||[])if(!/PROFILE INFERRED|LENGTH ESTIMATE|SPECIALTY EQUIPMENT/.test(flag))add('Safety flag',flag);
 return [...new Set(out)].join('\n');
}
root.TPPortalPolicy={standard,trailer,trailerQuote,concise,savings,over,pullable,isPullable,boatMinimum,target};
})(typeof window==='undefined'?globalThis:window);
