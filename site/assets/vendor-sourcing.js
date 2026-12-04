(function(root){
'use strict';
function category(type,service,boat){
 if(service==='jump')return 'commercial roadside jump start service';
 if(service==='tire')return 'mobile truck tire service';
 if(service==='winch')return 'towing and recovery service';
 if(boat||String(type).startsWith('boat'))return 'boat transport service';
 if(['hd','hd-rv','diesel-pusher-rv','tractor','semi-trailer','semi-combination','truck-or-trailer-only'].includes(type))return 'heavy duty towing';
 if(type==='travel-trailer')return 'RV trailer towing and transport';
 if(['md','md-rv'].includes(type))return 'medium duty towing';
 if(type==='ld')return 'light duty towing';
 return 'towing service';
}
function mapUrl(term,location){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(term+' near '+location+', USA');}
if(typeof module!=='undefined'&&module.exports)module.exports={category,mapUrl};
if(typeof document==='undefined')return;
const e=id=>document.getElementById(id),ers=!!e('ers-pickup'),ids=ers?['ers-pickup','ers-dropoff']:['sq-guide-pickup','sq-guide-dropoff'];
if(!e(ids[0])||!e(ids[1]))return;
const value=id=>e(id)?.value?.trim()||'';
let unit=null;
const box=document.createElement('div');box.id='tp-vendor-maps';box.style.cssText='grid-column:1/-1;margin:12px 0;padding:12px;border:1px solid currentColor;border-radius:8px';
box.innerHTML='<strong>Google Maps vendor sourcing</strong><p>Search near pickup and delivery. Confirm vendor equipment, availability and rates directly.</p><label>Search category<select id="tp-map-category"><option value="auto">Automatic (unit / service)</option><option>towing service</option><option>light duty towing</option><option>medium duty towing</option><option>heavy duty towing</option><option>RV trailer towing and transport</option><option>boat transport service</option><option>mobile truck tire service</option><option>commercial roadside jump start service</option><option>towing and recovery service</option></select></label><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px"><button type="button" id="tp-map-pickup">Search pickup vendors</button><button type="button" id="tp-map-delivery">Search delivery vendors</button></div><p id="tp-map-status" role="status" aria-live="polite"></p>';
const vendorArea=ers?e('ers-vendors'):e('sq-p-name')?.closest('.sq-panel')?.parentElement;
if(!vendorArea)throw Error('Vendor area not found');
vendorArea.before(box);
function loc(id){const z=value(id+'-zip');return /^\d{5}$/.test(z)?z:(root.TPZip?.location(id)||value(id));}
function term(){const choice=value('tp-map-category');if(choice!=='auto')return choice;
 if(ers){const x=value('ers-input-source')==='auto'&&unit&&(unit.valid||unit.pricingReady)?unit:null;return category(x?.vehicleType||value('ers-m-type'),x?.serviceType||value('ers-m-service'),x?.isBoat);}
 const type=value('sq-type'),service=value('sq-service'),kind=value('sq-manual-kind');return category(type,service,kind.startsWith('boat')||value('tp-unit-kind')==='boat');}
const buttons=[e('tp-map-pickup'),e('tp-map-delivery')];
function refresh(){buttons.forEach((b,i)=>{b.disabled=!loc(ids[i]);});const t=term();e('tp-map-status').textContent='Search: '+t+(buttons.every(b=>b.disabled)?' — enter a ZIP or city/state to enable search.':'');}
buttons.forEach((b,i)=>b.addEventListener('click',()=>{const location=loc(ids[i]);if(location)root.open(mapUrl(term(),location),'_blank','noopener,noreferrer');}));
for(const event of ['input','change'])document.addEventListener(event,refresh);
root.addEventListener('tp-ers-unit',ev=>{unit=ev.detail;refresh();});root.addEventListener('tp-specialty-unit',()=>queueMicrotask(refresh));
for(const event of ['tp-ers-reset','tp-specialty-reset','tp-unit-kind-change'])root.addEventListener(event,()=>{unit=null;e('tp-map-category').value='auto';queueMicrotask(refresh);});
if(root.TPSavedWorkspace){const w=root.TPSavedWorkspace,restore=w.restore;w.restore=function(data){const result=restore.call(w,data);e('tp-map-category').value='auto';refresh();return result;};}
refresh();
})(typeof window==='undefined'?globalThis:window);
