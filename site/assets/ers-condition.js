/* ERS only: condition facts drive the internal assessment, never a customer
   or dispatcher-entered towability decision. Unknown facts remain unresolved. */
(function(root){
'use strict';
const labels={pending:'Assessment pending — collect condition details',standard:'Standard towing candidate — confirm equipment with vendor',review:'Towability unconfirmed — equipment assessment required',haul:'Not safely towable as reported — hauling required'};
function assess(state){
 const c=state.tpCallCondition||{},text=String(state.disablementDescription||'').trim(),cause=Array.isArray(c.causes)?c.causes:[],position=Array.isArray(c.positions)?c.positions:[];
 const has=x=>cause.includes(x),front=position.some(x=>/front/i.test(x)),rear=position.some(x=>/rear/i.test(x)),multiple=position.includes('Multiple')||(front&&rear);
 const rolling=c.rolling||'',rollingKnown=['Yes','No'].includes(rolling);
 const components=new Set(),details={},facts=[],derived={};
 const add=(name,detail)=>{components.add(name);if(detail)details[name]=[details[name],detail].filter(Boolean).join('; ');};
 const terms=text.toLowerCase();
 const is=(re)=>re.test(terms);
 const suspension=has('Suspension damage')||is(/\bsuspension\b/),seized=has('Seized axle')||is(/\bseized axle\b/),damagedWheel=has('Damaged wheel')||has('Missing wheel'),locked=has('Locked brakes')||is(/\blocked brakes\b/),flat=!!c.tire||damagedWheel||is(/\b(flat tire|tire damage|blowout|shredded tire|missing wheel)\b/);
 const severeTire=!!['Shredded','Missing'].includes(c.tire)||has('Missing wheel');
 const bothSusp=c.suspension==='Both',notResting=c.resting==='No';
 const steering=is(/\bsteering\b/),structural=is(/\b(frame|structural)\b/),driveline=is(/\b(driveline|drive shaft|driveshaft)\b/);
 const mechanical=is(/\b(mechanical|engine|won.t start|no start|overheat|transmission|electrical|battery|breakdown)\b/);
 const cosmetic=is(/\b(cosmetic|bumper|paint|dent)\b/);
 if(mechanical)add('Mechanical',text);
 if(cosmetic)add('Cosmetic',text);
 if(suspension){add('Suspension',[c.suspension&&c.suspension+' end(s) affected',notResting?'Unit not resting on its tires':''].filter(Boolean).join('; ')||'Suspension concern reported');if(c.suspension||has('Suspension damage'))derived.suspensionDamage='Yes';}
 if(seized)add('Axles','Seized axle reported');
 if(flat){add('Tires / Wheels',[c.tire,position.join(', '),damagedWheel?'Wheel damage reported':''].filter(Boolean).join(' — ')||'Tire/wheel concern reported');if(severeTire||c.tire==='Flat'){if(front)derived.frontTireCondition='Not Roadworthy';if(rear)derived.rearTireCondition='Not Roadworthy';}if(c.spare)derived.spareTireAvailable=c.spare;}
 if(locked||is(/\bbrakes?\b/)){add('Brakes',locked?'Locked brakes reported':'Brake concern reported');if(locked)derived.brakesLocked='Yes';else if(rolling==='No')derived.brakesLocked='No';}
 if(steering)add('Steering','Steering concern reported');
 if(structural)add('Structural / Frame','Structural/frame concern reported');
 if(driveline)add('Driveline','Driveline concern reported');
 if(has('Other'))add('Other / Unknown','Other physical rolling restriction reported');
 if(rolling==='Yes'){derived.axlesRolling='No';facts.push('Physical rolling restriction reported');}
 if(rolling==='No')derived.axlesRolling='Yes';
 if(seized)facts.push('Seized axle');
 if(suspension)facts.push(bothSusp?'Suspension damage at both ends':'Suspension damage reported');
 if(notResting)facts.push('Unit not resting on its tires');
 if(severeTire)facts.push((multiple?'Multiple ': '')+(c.tire||'missing wheel').toLowerCase()+' tire/wheel positions');
 if(locked)facts.push('Locked brakes reported');
 if(structural)facts.push('Structural/frame concern');
 if(steering)facts.push('Steering concern');
 if(driveline)facts.push('Driveline concern');
 // A single uncertain axle or locked brakes may have a vendor-verified solution;
 // do not infer that all wheels are roadworthy or levy specialty charges solely on that answer.
 const haul=notResting||bothSusp&&suspension||severeTire&&multiple||seized&&suspension&&c.resting==='No'||(seized&&front&&rear&&severeTire);
 const critical=[...components].some(x=>!['Mechanical','Cosmetic'].includes(x));
 if(text&&!components.size)add('Other / Unknown',text);
 if(rolling==='Yes'&&!components.size)add('Other / Unknown','Physical rolling restriction reported');
 const classified=components.size>0&&[...components].every(x=>['Mechanical','Cosmetic'].includes(x));
 const nativeHazard=['steerAxleDamage','driveAxleDamage','tagAxleDamage','suspensionDamage','steeringDamage','drivelineDamage','brakesLocked'].some(k=>state[k]==='Yes'&&!Object.hasOwn(state.tpDerivedConditionFields||{},k));
 const status=haul?'haul':rolling==='Yes'||critical||nativeHazard||components.has('Other / Unknown')?'review':text&&rolling==='No'&&classified?'standard':'pending';
 if(!rollingKnown&&!haul)facts.push('Wheel movement not yet established');
 if(status==='standard')facts.push('Reported mechanical/cosmetic issue; no physical rolling restriction reported');
 if(status==='pending'&&!text)facts.push('Disablement details not yet collected');
 if(rolling==='Yes'&&!cause.length)facts.push('Reason for rolling restriction not yet collected');
 // Preserve independently collected native facts; clear only values previously derived.
 const patch={};
 for(const [key,old] of Object.entries(state.tpDerivedConditionFields||{}))if(!Object.hasOwn(derived,key)&&state[key]===old)patch[key]='';
 Object.assign(patch,derived);
 return {...patch,damageGate:status==='standard'?'no':status==='haul'?'yes':'unknown',
  components:[...components],damageDetails:details,tpDerivedConditionFields:derived,
  tpConditionStatus:status,tpConditionReason:[...new Set(facts)].join('; '),tpConditionLabel:labels[status]};
}
root.TPERSCondition={assess,labels};
if(typeof module!=='undefined'&&module.exports)module.exports=root.TPERSCondition;
})(typeof window==='undefined'?globalThis:window);
