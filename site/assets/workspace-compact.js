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
// Templates remain copyable while their long previews are collapsed.
for(const [id,label] of (ers?[['ers-vcr-note','VCR notes preview'],['ers-oop-note','Coverage / OOP notes preview']]:[['sq-client','Client email preview'],['sq-note','Internal quote notes preview']])){
 const t=e(id);if(!t)continue;const wrapper=t.parentElement.tagName==='LABEL'?t.parentElement:t;fold([wrapper],label);
}
// Keep direct links useful even when a target is in a folded panel.
function reveal(target){if(!target)return;for(let n=target.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;}
document.addEventListener('click',ev=>{const a=ev.target.closest('a[href^="#"]');if(a){const target=e(a.getAttribute('href').slice(1));reveal(target);}});
document.addEventListener('focusin',ev=>{if(!ev.target.closest('summary'))reveal(ev.target);});
})(window);
