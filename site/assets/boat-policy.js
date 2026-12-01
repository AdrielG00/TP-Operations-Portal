/* Shared boat transportation policy for the two Operations Portal workspaces. */
(function(root){
'use strict';
const finite=(x,min=0)=>x!==''&&x!==null&&x!==undefined&&Number.isFinite(Number(x))&&Number(x)>=min;
const positive=x=>finite(x)&&Number(x)>0;
const money=n=>Number(n).toLocaleString('en-US',{style:'currency',currency:'USD'});
const cents=n=>Math.round(Number(n)*100);
const profit=m=>m<=50?200:m<=200?300:500;
const permitText={yes:'Permits / escorts required; included in all-in vendor rate',no:'No permits / escorts reported for the route; vendor must verify',unknown:'Route permit / escort requirements pending vendor verification'};
const positions={trailer:'On its own trailer',land:'On land, not on trailer',stands:'On stands / blocks / cradle',water:'In water'};
const assist={yes:'Facility confirmed appropriate equipment and free assistance',no:'Facility cannot provide free assistance; vendor responsible',unknown:'Free assistance not confirmed; vendor responsible'};
const attestation='Agent confirmed no damage to trailer axles, tires, wheels, brakes, hitch, suspension or structure that prevents safe pulling.';
function calculate(f,getTPG){
  if(!f||typeof getTPG!=='function')throw Error('Boat pricing engine unavailable.');
  const missing=[];const req=(ok,name)=>{if(!ok)missing.push(name);};
  const onTrailer=f.position==='trailer',pullable=onTrailer&&f.towability==='yes',specialized=!pullable;
  req(!!positions[f.position],'Boat position');req(String(f.description||'').trim(),'Boat type / description');
  req(positive(f.length),'Boat length');req(positive(f.beam),'Beam / width');req(positive(f.height),'Boat height');req(positive(f.weight),'Estimated boat / transport weight');
  req(finite(f.miles),'Loaded mileage');
  if(onTrailer){
    req(['yes','no'].includes(f.towability),'Confirmed trailer towability');req(positive(f.trailerLength),'Overall boat / trailer length');req(positive(f.trailerWeight),'Estimated combined boat / trailer weight');
    if(pullable){req(!!String(f.hitch||'').trim(),'Hitch type / size');req(f.towConfirmed===true,'Safe pulling attestation');}
    if(f.towability==='no')req(!!String(f.trailerDamage||'').trim(),'Trailer disablement / damage description');
  }
  req(['yes','no'].includes(f.hullDamage),'Hull / structural damage status');
  if(f.hullDamage==='yes')req(!!String(f.hullDetails||'').trim(),'Hull damage details');
  req(!!String(f.access||'').trim(),'Pickup access / lifting or retrieval conditions');
  const oversizedHeight=positive(f.height)&&Number(f.height)>=12;
  const oversize=oversizedHeight||f.permits==='yes';
  req(['yes','no','unknown'].includes(f.permits),'Permit / escort review');
  if(!oversize)req(f.permits==='no','Confirm whether permits / escorts are required before standard pricing');
  if(specialized){req(Object.hasOwn(assist,f.loading),'Pickup loading responsibility');req(Object.hasOwn(assist,f.unloading),'Delivery offloading responsibility');}
  if(missing.length)return {valid:false,missing,pullable,specialized,oversize,oversizedHeight};
  const miles=Number(f.miles),length=onTrailer?Number(f.trailerLength):Number(f.length);
  const duty=pullable&&length<=30?'md':'hd';
  const equipment=pullable?`${duty==='md'?'Medium Duty':'Heavy Duty'} tow vehicle — compatible ${f.hitch} hitch`:
    onTrailer?'HD specialty hauling / boat transport equipment — verify secure loading and offload method':
      'Hydraulic or lift-equipped boat transport trailer (forklift access)'+(f.unloading!=='yes'?'; vendor must provide safe offloading capability':'')+(f.position==='water'?'; verify ramp / retrieval equipment':'');
  const raw=oversize?cents(miles*10)/100:pullable?getTPG('travel-trailer',miles,{serviceType:'tow',hitchType:'Ball',length}):getTPG('hd',miles,{serviceType:'tow',specialty:true});
  if(!Number.isFinite(raw)||raw<0)throw Error('Invalid boat base TPG.');
  const base=specialized?Math.max(300,raw):raw;
  const loading=specialized&&f.loading!=='yes'?350:0,unloading=specialized&&f.unloading!=='yes'?350:0;
  const tpg=cents(base+loading+unloading)/100;
  // At zero loaded miles a pullable oversized move calculates $0, not a fabricated minimum.
  // Existing quote builders require positive TPG; route the zero-rate exception to leadership.
  if(tpg<=0)return {valid:false,missing:['Zero-dollar oversized pullable-trailer TPG: verify mileage / external pricing exception'],pullable,specialized,oversize,oversizedHeight};
  const breakdown=[`${oversize?'Oversized — $10 per loaded mile (all-in permits / escorts)':pullable?'Ball Hitch — existing TPG formula':'HD Auto + 65% specialty equipment'}: ${money(raw)}`];
  if(base>raw)breakdown.push(`Specialized boat transportation minimum: ${money(base)}`);
  if(specialized)breakdown.push(`Vendor loading: ${money(loading)}`,`Vendor offloading: ${money(unloading)}`);
  breakdown.push(`Opening TPG: ${money(tpg)}`);
  const details=[`${f.description.trim()}; ${positions[f.position]}`,`Boat dimensions (ft): length ${f.length}, beam ${f.beam}, height ${f.height}; estimated weight ${f.weight} lb`,...(onTrailer?[`Combined length ${f.trailerLength} ft; estimated combined weight ${f.trailerWeight} lb`,pullable?`Pullable trailer; hitch: ${f.hitch}`:`Non-pullable trailer; disablement: ${f.trailerDamage}`]:[]),`Hull / structural damage: ${f.hullDamage==='yes'?f.hullDetails:'None reported'}`,`Access / retrieval: ${f.access}`,`Permit / escort status: ${permitText[f.permits]}`,`Oversized pricing: ${oversize?'Yes'+(oversizedHeight?' — boat height at least 12 ft':' — route requirement'):'No'}`,...(specialized?[`Pickup loading: ${assist[f.loading]}`,`Delivery offloading: ${assist[f.unloading]}`,`Vendor must confirm a safe loading / lifting and delivery offload method.`]:[]),`Equipment requested: ${equipment}`];
  const logistics=details.join('\n');
  const notes=[...details,...(pullable?[attestation]:[]),`Loaded miles: ${miles}`, ...breakdown,`Profit policy: ${specialized?'Boat-specific minimum '+money(profit(miles)):'Regular department profit rules'}`].join('\n');
  return {valid:true,isBoat:true,pullable,specializedBoat:specialized,oversize,oversizedHeight,miles,tpg,raw,base,loading,unloading,vehicleType:duty,serviceType:'tow',equipment,unit:f.description.trim(),description:logistics,serviceDetails:logistics,damage:f.hullDamage==='yes'?['Hull / structural']:[],damageGate:pullable?'no':'yes',towConfirmed:pullable,details:{},hitch:pullable?f.hitch:'',length,scene:f.position,notes,breakdown,logistics,boatData:{...f},fingerprint:JSON.stringify(f)};
}
root.TPBoat={calculate,profit,attestation};
})(typeof window==='undefined'?globalThis:window);
