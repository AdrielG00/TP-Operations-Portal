(function(root){
'use strict';
const e=id=>document.getElementById(id), cache=new Map();
const pairs=[['ers-pickup','ers-dropoff'],['sq-guide-pickup','sq-guide-dropoff'],['sd-pickup','sd-dropoff']].find(p=>e(p[0]));
if(!pairs)return;
const clean=x=>String(x||'').trim();
const zipOf=x=>clean(x).match(/(?:^|\s)(\d{5})$/)?.[1]||'';
function format(city,zip){return [clean(city),clean(zip)].filter(Boolean).join(' ');}
function location(id){const x=clean(e(id)?.value), z=clean(e(id+'-zip')?.value);return z&&/^\d{5}$/.test(z)&&zipOf(x)!==z?format(x,z):x;}
function lines(ids=pairs,nonTow=false){return ids.filter((_,i)=>!nonTow||i===0).map((id,i)=>{const x=location(id);return x?(i?'Delivery: ':'Pickup: ')+x:'';}).filter(Boolean).join('\n');}
root.TPZip={location,lines};
for(const id of pairs){const city=e(id),zip=e(id+'-zip'),status=e(id+'-zip-status');let seq=0,controller=null;
 function notify(){city.dispatchEvent(new Event('input',{bubbles:true}));}
 function sync(){seq++;controller?.abort();zip.value=zipOf(city.value);status.textContent='';}
 zip.addEventListener('input',async()=>{const token=++seq;controller?.abort();const z=zip.value.replace(/\D/g,'').slice(0,5);zip.value=z;city.value='';notify();status.textContent=z.length===5?'Looking up ZIP…':z?'Enter 5 digits.':'';if(z.length!==5)return;
 city.value=z;notify();controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),6000);
 try{let places=cache.get(z);if(!places){const r=await fetch('https://api.zippopotam.us/us/'+z,{signal:controller.signal});if(!r.ok)throw Error('ZIP lookup unavailable');const j=await r.json();places=j.places;if(!Array.isArray(places)||!places.length)throw Error('No location');cache.set(z,places);}if(token!==seq||zip.value!==z)return;const p=places[0];city.value=format(p['place name']+', '+p['state abbreviation'],z);status.textContent=places.length>1?'Multiple places returned; confirm city/state.':'City/state populated; confirm location.';notify();}catch(err){if(token!==seq)return;status.textContent='Lookup unavailable. Enter city/state manually; ZIP retained.';}finally{clearTimeout(timeout);}});
 city.addEventListener('input',ev=>{if(!ev.isTrusted)return;seq++;controller?.abort();status.textContent='';});
 city.addEventListener('change',()=>{const z=zip.value;if(/^\d{5}$/.test(z)&&zipOf(city.value)!==z){city.value=format(city.value,z);notify();}});
 root.addEventListener('tp-zip-restored',()=>{seq++;controller?.abort();status.textContent='';});root.addEventListener('tp-ers-reset',sync);root.addEventListener('tp-specialty-reset',sync);city.closest('form')?.addEventListener('reset',()=>setTimeout(sync,0));
 sync();
}
// Existing saved location strings remain backward compatible; save ZIP independently.
if(root.TPSavedWorkspace){const w=root.TPSavedWorkspace,read=w.read,restore=w.restore;w.read=function(){const data=read.call(w);data.zipCodes=Object.fromEntries(pairs.map(id=>[id,e(id+'-zip').value]));return data;};w.restore=function(data){root.dispatchEvent(new Event('tp-zip-restored'));for(const id of pairs){e(id+'-zip').value=data.zipCodes?.[id]||zipOf(data.fields?.[id]);}restore.call(w,data);};}
// Explicit handoff: only when opening a disclaimer from the active Specialty quote.
if(pairs[0]==='sq-guide-pickup')document.querySelectorAll('a[href="specialty-disclaimer.html"]').forEach(a=>a.addEventListener('click',ev=>{if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();const u=new URL(a.href);for(const [i,id] of pairs.entries()){const value=location(id);if(value)u.searchParams.set(i?'delivery':'pickup',value);}root.location.assign(u.href);}));
if(pairs[0]==='sd-pickup'){const q=new URLSearchParams(root.location.search);for(const [i,id] of pairs.entries()){const value=q.get(i?'delivery':'pickup');if(value){e(id).value=value.slice(0,160);e(id+'-zip').value=zipOf(value);}}if(q.has('pickup')||q.has('delivery'))history.replaceState(null,'',root.location.pathname);}
})(window);
