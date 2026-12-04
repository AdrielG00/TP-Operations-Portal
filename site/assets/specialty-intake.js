(function(){
'use strict';
const e=id=>document.getElementById(id);
const number=e('tp-save-number'),write=e('tp-save-write'),status=e('tp-save-status');
const target=e('sq-intake-number'),actions=e('sq-intake-actions');
if(!number||!write||!status||!target||!actions)return;
const label=number.closest('label');
if(!label)return;
target.append(label);
write.textContent='Save Move';
actions.append(write);
e('sq-intake-new').addEventListener('click',()=>e('sq-reset').click());
const show=()=>{e('sq-intake-status').textContent=status.textContent;};
new MutationObserver(show).observe(status,{childList:true,subtree:true,characterData:true});
show();
window.addEventListener('tp-specialty-reset',()=>{
  window.scrollTo({top:0,behavior:'auto'});
});
})();
