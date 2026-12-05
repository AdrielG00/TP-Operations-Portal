(function(root){
'use strict';
const e=id=>document.getElementById(id),ers=!!e('ers-vcr'),vcr=e(ers?'ers-vcr':'unit-vcr');
if(!vcr)return;
function fold(nodes,label,open=false){
 nodes=nodes.filter(Boolean);if(!nodes.length)return null;
 const d=document.createElement('details');d.className='tp-compact-fold';d.open=open;
 const s=document.createElement('summary');s.textContent=label;d.append(s);nodes[0].before(d);nodes.forEach(n=>d.append(n));return d;
}
const saved=e('tp-saved-moves');
if(saved&&saved.children.length){const h=saved.querySelector('h2');if(h)h.hidden=true;const d=fold([...saved.children].filter(n=>n!==h),'Saved moves');if(d){const status=e('tp-save-status');const badge=document.createElement('span');badge.className='tp-fold-status';d.querySelector('summary').append(badge);if(status)new MutationObserver(()=>{badge.textContent=status.textContent;}).observe(status,{childList:true,subtree:true,characterData:true});}}
// Keep move number, ZIPs and location fields visible; fold only the actual VCR controls.
const kind=e('tp-unit-kind'),native=e(ers?'ers-vcr-root':'specialty-unit-root');
let vfold=null;
if(!ers&&kind&&native){const label=kind.closest('label')||kind;const nodes=[];let n=label;while(n){nodes.push(n);if(n===native)break;n=n.nextElementSibling;}if(nodes.includes(native))vfold=fold(nodes,'Unit verification / equipment',true);}
if(vfold){
 const badge=document.createElement('span');badge.className='tp-fold-status';vfold.querySelector('summary').append(badge);
 let completed=false;
 root.addEventListener(ers?'tp-ers-unit':'tp-specialty-unit',ev=>{const x=ev.detail;if(!x?.valid){if(completed)vfold.open=true;completed=false;badge.textContent='';return;}badge.textContent=[x.unit||x.vehicleType,x.equipment,Number(x.tpg)>0?'Base TPG $'+Number(x.tpg).toFixed(0):''].filter(Boolean).join(' | ');if(!completed){completed=true;vfold.open=false;}});
 for(const name of ['tp-ers-reset','tp-specialty-reset','tp-unit-kind-change'])root.addEventListener(name,()=>{completed=false;badge.textContent='';vfold.open=true;});
}
// Templates remain copyable while their long previews are collapsed.
for(const [id,label] of (ers?[['ers-vcr-note','VCR notes preview'],['ers-oop-note','Coverage / OOP notes preview']]:[['sq-client','Client email preview'],['sq-note','Internal quote notes preview']])){
 const t=e(id);if(!t)continue;const wrapper=t.parentElement.tagName==='LABEL'?t.parentElement:t;fold([wrapper],label);
}
// Keep direct links useful even when a target is in a folded panel.
function reveal(target){if(!target)return;for(let n=target.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;}
document.addEventListener('click',ev=>{const a=ev.target.closest('a[href^="#"]');if(a){const target=e(a.getAttribute('href').slice(1));reveal(target);if(target===vcr&&vfold)vfold.open=true;}});
document.addEventListener('focusin',ev=>{if(!ev.target.closest('summary'))reveal(ev.target);});
})(window);
