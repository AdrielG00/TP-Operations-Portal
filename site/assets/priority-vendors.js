(function(root){
'use strict';
const validZip=z=>/^\d{5}$/.test(z);
const rad=x=>x*Math.PI/180;
function distance(a,b){const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;return 3958.7613*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));}
function matches(branches,pickup,delivery){return branches.map(b=>{const p=pickup?distance(b,pickup):Infinity,d=delivery?distance(b,delivery):Infinity;return {...b,p,d,nearest:Math.min(p,d)};}).filter(b=>b.nearest<=50).sort((a,b)=>a.nearest-b.nearest||a.name.localeCompare(b.name)||a.zip.localeCompare(b.zip));}
if(typeof module!=='undefined'&&module.exports)module.exports={distance,matches,validZip};
if(typeof document==='undefined')return;
const e=id=>document.getElementById(id),pick=e('sq-guide-pickup-zip'),drop=e('sq-guide-dropoff-zip'),vendor=e('sq-p-name');if(!pick||!drop||!vendor)return;
const host=document.createElement('section');host.id='tp-priority-vendors';host.className='sq-panel';host.hidden=true;host.setAttribute('aria-label','Specialty priority vendors');
const heading=document.createElement('h3');heading.textContent='Specialty priority vendors';host.append(heading);
const list=document.createElement('div');host.append(list);
const more=document.createElement('details');const summary=document.createElement('summary');more.append(summary);const extra=document.createElement('div');more.append(extra);host.append(more);
const hint=document.createElement('p');hint.textContent='Approximate ZIP-center distance, not driving mileage. Confirm equipment, availability and all-in rate.';host.append(hint);
const map=e('tp-vendor-maps'),anchor=map||vendor.closest('.sq-panel').parentElement;anchor.before(host);
const status=document.createElement('p');status.id='tp-priority-status';status.setAttribute('role','status');status.style.cssText='font-size:13px;color:#34465a;margin:4px 0';status.hidden=true;host.after(status);
const cache=new Map();let directory=null,seq=0,timer;
async function request(url){const controller=new AbortController();const t=setTimeout(()=>controller.abort(),8000);try{const r=await fetch(url,{signal:controller.signal});if(!r.ok)throw Error('Lookup unavailable');return await r.json();}finally{clearTimeout(t);}}
function lookup(zip){if(!cache.has(zip)){const promise=request('https://api.zippopotam.us/us/'+zip).then(j=>{const p=j.places?.[0];if(!p)throw Error('Unknown ZIP');const lat=Number(p.latitude),lon=Number(p.longitude);if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Missing coordinates');return {lat,lon,city:p['place name'],state:p['state abbreviation']};}).catch(err=>{cache.delete(zip);throw err;});cache.set(zip,promise);}return cache.get(zip);}
function readDirectory(){if(!directory)directory=request(new URL('priority-vendors.json?v=2',document.currentScript?.src||new URL('assets/priority-vendors.js',document.baseURI)).href).then(data=>{if(!Array.isArray(data)||!data.every(b=>b.name&&validZip(b.zip)))throw Error('Invalid vendor directory');return data;}).catch(err=>{directory=null;throw err;});return directory;}
function line(tag,txt,parent){const node=document.createElement(tag);node.textContent=txt;parent.append(node);return node;}
function renderBranch(b,parent){const row=document.createElement('div');row.className='tp-priority-row';line('strong',b.name,row);const near=[];if(b.p<=50)near.push('Pickup: '+b.p.toFixed(1)+' mi');if(b.d<=50)near.push('Delivery: '+b.d.toFixed(1)+' mi');line('div',`${b.city||''}, ${b.state||''} ${b.zip} | ${near.join(' | ')}`,row);if(b.equipment)line('div',b.equipment+' - confirm capability',row);if(b.contact||b.phone)line('div',[b.contact,b.phone].filter(Boolean).join(' | '),row);if(b.rates&&Object.keys(b.rates).length){const rates=document.createElement('div');rates.className='tp-priority-rates';line('strong','Priority vendor rates',rates);for(const [label,value] of Object.entries(b.rates)){line('div',label+': '+value,rates);}line('div','Confirm mileage basis, fees and all-in price before dispatch.',rates);row.append(rates);}parent.append(row);}
function setStatus(s){status.textContent=s;status.hidden=!s;}
async function refresh(){const token=++seq,p=pick.value.trim(),d=drop.value.trim();host.hidden=true;list.replaceChildren();extra.replaceChildren();more.open=false;setStatus('');if(!validZip(p)&&!validZip(d))return;setStatus('Checking priority vendors...');try{const data=await readDirectory();const locations=await Promise.allSettled([validZip(p)?lookup(p):Promise.resolve(null),validZip(d)?lookup(d):Promise.resolve(null),...data.map(b=>lookup(b.zip))]);if(token!==seq)return;const branches=data.flatMap((b,i)=>locations[i+2].status==='fulfilled'?[{...b,...locations[i+2].value}]:[]);const result=matches(branches,locations[0].value,locations[1].value);result.slice(0,3).forEach(b=>renderBranch(b,list));result.slice(3).forEach(b=>renderBranch(b,extra));summary.textContent='View '+Math.max(0,result.length-3)+' more locations';more.hidden=result.length<=3;host.hidden=!result.length;setStatus(locations.some(x=>x.status==='rejected')?'Some ZIP lookups unavailable; matches may be incomplete. Use Google Maps if needed.':'');}catch(err){if(token===seq)setStatus('Priority vendor lookup unavailable. Use Google Maps sourcing.');}}
function schedule(){seq++;host.hidden=true;setStatus('');clearTimeout(timer);timer=setTimeout(refresh,180);}
for(const x of [pick,drop]){x.addEventListener('input',schedule);x.addEventListener('change',schedule);}
root.addEventListener('tp-specialty-reset',()=>setTimeout(schedule,0));root.addEventListener('tp-zip-restored',()=>setTimeout(schedule,0));
if(root.TPSavedWorkspace){const w=root.TPSavedWorkspace,restore=w.restore;w.restore=function(data){const result=restore.call(w,data);schedule();return result;};}
schedule();
})(typeof window==='undefined'?globalThis:window);
