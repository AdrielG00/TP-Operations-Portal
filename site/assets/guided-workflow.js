(function(root){
'use strict';
const e=id=>document.getElementById(id);
const ers=!!e('ers-vcr');
const main=document.querySelector('main');
const titles=ers?['Intake & VCR','Vendor Sourcing','Coverage & OOP','Dispatch Disclaimer']:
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

let screens;
if(ers){
  const coverage=e('ers-coverage'), sourcing=e('ers-sourcing'), dispatch=e('ers-dispatch');
  const confirmations=e('ers-confirmations');
  const ready=e('ers-ready');
  coverage.append(e('tp-additional-labor'),confirmations,ready);
  sourcing.append(e('ers-approval-row'));
  e('ers-vendors').after(e('tp-vendor-maps'));
  const quick=details('Manual quick pricing calculator',e('ers-manual-context'));
  screens=[stage(e('ers-vcr'),quick),stage(sourcing),stage(coverage),stage(dispatch,e('ers-notes'))];
  // The optional coverage estimate uses the same calculation and inputs.
  const calculator=document.createElement('dialog');
  calculator.className='tp-guided-calculator';
  calculator.setAttribute('aria-labelledby','ers-coverage-title');
  coverage.querySelector('h2').id='ers-coverage-title';
  const openCalculator=document.createElement('button');
  openCalculator.type='button';
  openCalculator.textContent='Open standalone coverage estimate';
  const closeCalculator=document.createElement('button');
  closeCalculator.type='button';
  closeCalculator.textContent='Close estimate';
  calculator.append(closeCalculator);
  quick.append(openCalculator,calculator);
  openCalculator.addEventListener('click',()=>{
    calculator.append(coverage);
    calculator.showModal();
  });
  closeCalculator.addEventListener('click',()=>calculator.close());
  calculator.addEventListener('close',()=>screens[2].prepend(coverage));

  // Accident response is an independent tool that can be opened from every stage.
  const accident=e('tp-accident');
  nav.before(e('tp-accident-toggle').closest('.ers-panel'),accident);
  const copyStatus=e('ers-copy-status');
  nav.before(copyStatus);
}else{
  const builder=e('quote-builder');
  const form=e('sq-form');
  const vendors=e('sq-p-name').closest('.sq-panel').parentElement;
  const backup=details('Backup vendor',e('sq-b-name').closest('.sq-panel'));
  const pricing=details('Pricing inputs and manual quick calculator',e('sq-tpg').closest('.sq-panel'));
  const intake=stage(e('sq-intake'),e('unit-vcr'));
  intake.append(pricing);
  // Keep the pricing controls associated with the existing quote form.
  pricing.querySelectorAll('input,select').forEach(control=>control.setAttribute('form',form.id));
  for(const event of ['input','change'])pricing.addEventListener(event,ev=>{
    if(ev.target.matches('input,select'))root.TPSpecialty.pricingChanged(ev);
  });
  const results=e('sq-results');
  const templates=e('sq-note').closest('.sq-panel').parentElement;
  const hold=templates.nextElementSibling.nextElementSibling;
  const heading=builder.querySelector('h2');
  const source=stage(heading,e('sq-guide-panel'),e('sq-npa-client').closest('.sq-panel'),e('sq-travel-policy'),
    vendors,e('tp-priority-vendors'),e('tp-priority-status'),e('tp-vendor-maps'));
  form.prepend(source);
  form.prepend(e('sq-copy-status'));
  const quote=stage(results,e('sq-status'),templates,hold);
  const title=document.createElement('h2');
  title.textContent='3. Client Quote';
  quote.prepend(title);
  builder.querySelector(':scope > p')?.remove();
  e('sq-reset').hidden=true;
  const tools=form.querySelector('a[href="specialty-disclaimer.html"]').closest('p');
  tools.querySelector('a[href="specialty-step2.html"]').textContent='Post-approval move notes';
  main.append(tools);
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
const controls=screens.map((screen,index)=>{
  const actions=document.createElement('div');
  actions.className='tp-guided-actions';
  const status=document.createElement('p');
  status.setAttribute('role','status');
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
    next.addEventListener('click',()=>{
      const blocked=ers&&index===1?root.TPERS.sourcingBlock():ers&&index===2?root.TPERS.coverageBlock():'';
      if(blocked){status.textContent=index===2?'Complete before dispatch: '+blocked+'.':blocked;return;}
      show(index+1,true);
    });
    actions.append(next);
  }
  actions.append(status);
  screen.append(actions);
  return status;
});
function show(index,focus=false){
  current=index;
  if(!ers)e('quote-builder').hidden=index===0;
  screens.forEach((screen,i)=>{
    screen.hidden=i!==index;
    links[i].disabled=i>index;
    if(i===index)links[i].setAttribute('aria-current','step');
    else links[i].removeAttribute('aria-current');
    controls[i].textContent='';
  });
  if(focus){
    const heading=screens[index].querySelector('h2');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    nav.scrollIntoView({block:'start'});
    root.dispatchEvent(new Event('tp-workflow-stage'));
  }
}
root.TPGuided={stage:()=>current};
root.addEventListener('tp-move-opened',ev=>{
  let index=Math.min(Math.max(Number(ev.detail.stage)||0,0),screens.length-1);
  // Reopened dispatch drafts must pass the live payment / approval gates again.
  if(ers&&index>=2)index=root.TPERS.sourcingBlock()?1:2;
  show(index,true);
});
for(const event of ['tp-ers-reset','tp-specialty-reset'])root.addEventListener(event,()=>show(0));
document.addEventListener('click',ev=>{
  const link=ev.target.closest('a[href="#unit-vcr"]');
  if(link)show(0);
});
show(0);
})(window);
