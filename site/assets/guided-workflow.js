(function(root){
'use strict';
const e=id=>document.getElementById(id);
const ers=!!e('ers-vcr');
const titles=ers?['Intake','Scene Verification','Vendor Sourcing','Coverage & OOP','Dispatch']:
  ['Intake & VCR','Vendor Sourcing','Client Quote'];

function details(label,node){
  const panel=document.createElement('details');
  panel.className='tp-guided-details';
  const summary=document.createElement('summary');
  summary.textContent=label;
  node.before(panel);
  panel.append(summary,node);
  return panel;
}
function stage(...nodes){
  const screen=document.createElement('div');
  screen.className='tp-guided-stage';
  screen.hidden=true;
  nodes[0].before(screen);
  screen.append(...nodes);
  return screen;
}
const nav=document.createElement('nav');
nav.className='tp-guided-nav';
nav.setAttribute('aria-label','Workflow stages');
const progress=document.createElement('ol');
nav.append(progress);
e('tp-saved-moves').after(nav);

let screens,sharedLayout,sharedNotes;
if(ers){
  const coverage=e('ers-coverage'), sourcing=e('ers-sourcing'), dispatch=e('ers-dispatch');
  const confirmations=e('ers-confirmations');
  coverage.append(confirmations);
  sourcing.prepend(e('tp-additional-labor'));
  sourcing.append(e('ers-approval-row'));
  e('ers-vendors').after(e('tp-vendor-maps'));
  const scene=document.createElement('section');
  scene.id='ers-scene';scene.className='ers-panel';scene.innerHTML='<h2>2. Scene Verification</h2>';
  sourcing.before(scene);
  screens=[stage(e('ers-vcr')),stage(scene),stage(sourcing),stage(coverage),stage(dispatch,e('ers-notes'))];
  sharedLayout=document.createElement('div');
  sharedLayout.id='ers-guided-layout';
  sharedNotes=document.createElement('aside');
  sharedNotes.id='ers-shared-notes';sharedNotes.className='ers-panel';sharedNotes.setAttribute('aria-label','Live verification notes');sharedNotes.hidden=true;
  screens[0].before(sharedLayout);
  sharedLayout.append(...screens,sharedNotes);

  // Accident response is an independent tool that can be opened from every stage.
  const accident=e('tp-accident');
  scene.append(e('tp-accident-toggle').closest('.ers-panel'),accident);
  const copyStatus=e('ers-copy-status');
  nav.before(copyStatus);
}else{
  const builder=e('quote-builder');
  const form=e('sq-form');
  const vendors=e('sq-p-name').closest('.sq-panel').parentElement;
  const backup=details('Backup vendor',e('sq-b-name').closest('.sq-panel'));
  const intake=stage(e('sq-intake'),e('unit-vcr'));
  const results=e('sq-results');
  const templates=e('sq-note').closest('.sq-panel').parentElement;
  const hold=e('sq-hold');
  const heading=builder.querySelector('h2');
  const source=stage(heading,e('sq-guide-panel'),e('sq-npa-panel'),e('sq-travel-policy'),e('tp-additional-labor'),
    vendors,e('tp-priority-vendors'),e('tp-priority-status'),e('tp-vendor-maps'));
  form.prepend(source);
  form.prepend(e('sq-copy-status'));
  const quote=stage(results,e('sq-status'),templates,hold);
  const title=document.createElement('h2');
  title.textContent='3. Client Quote';
  quote.prepend(title);
  builder.querySelector(':scope > p')?.remove();
  e('sq-reset').hidden=true;
  screens=[intake,source,quote];
  root.addEventListener('tp-move-opened',()=>{backup.open=!!e('sq-b-name').value;});
  root.addEventListener('tp-specialty-reset',()=>{backup.open=false;});
}

let current=0;
const links=titles.map((title,index)=>{
  const item=document.createElement('li');
  const button=document.createElement('button');
  button.type='button';
  button.textContent=(index+1)+'. '+title;
  button.addEventListener('click',()=>show(index,true));
  item.append(button);
  progress.append(item);
  return button;
});
screens.forEach((screen,index)=>{
  const actions=document.createElement('div');
  actions.className='tp-guided-actions';
  if(index>0){
    const back=document.createElement('button');
    back.type='button';
    back.textContent='Back';
    back.addEventListener('click',()=>show(index-1,true));
    actions.append(back);
  }
  if(index<screens.length-1){
    const next=document.createElement('button');
    next.type='button';
    next.textContent='Next';
    next.addEventListener('click',()=>show(index+1,true));
    actions.append(next);
  }
  screen.append(actions);
});
function show(index,focus=false){
  current=index;
  if(ers){sharedLayout.classList.toggle("notes-stage",index<3);sharedNotes.hidden=index>=3;}
  if(!ers)e('quote-builder').hidden=index===0;
  screens.forEach((screen,i)=>{
    screen.hidden=i!==index;
    if(i===index)links[i].setAttribute('aria-current','step');
    else links[i].removeAttribute('aria-current');
  });
  if(focus){
    e(ers?'ers-copy-status':'sq-copy-status').textContent='';
    const heading=screens[index].querySelector('h2');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    nav.scrollIntoView({block:'start'});
    root.dispatchEvent(new Event('tp-workflow-stage'));
  }
}
root.TPGuided={stage:()=>current,show:index=>show(index,true)};
root.addEventListener('tp-move-opened',ev=>{
  let savedIndex=Math.trunc(Number(ev.detail.stage))||0;
  if(ers&&!ev.detail.sceneStageVersion&&savedIndex>0)savedIndex++;
  const index=Math.min(Math.max(savedIndex,0),screens.length-1);
  show(index,true);
});
for(const event of ['tp-ers-reset','tp-specialty-reset'])root.addEventListener(event,()=>show(0));
document.addEventListener('click',ev=>{
  const link=ev.target.closest('a[href="#unit-vcr"]');
  if(link)show(0);
});
show(0);
})(window);

