/* VCR sets TPG; client coverage and profit targets remain separate. UI attestations, not authenticated approval/payment verification. */
(() => {
 const el=id=>document.getElementById(id), val=id=>el(id)?.value??'', money=n=>'$'+n.toFixed(2);
 const non=()=>['winch','jump','tires','tire'].includes(val('service-type'));
 const target=()=>non()?150:Number(val('miles'))>50?250:200;
 const approval=(quote,tpg)=>Math.round(quote*100)>Math.round(tpg*100)+20000;
 window.TPPolicy={target,approval};
 const summary=el('tp-policy-summary'), financial=el('tp-policy-financials'), checks=el('tp-policy-checks'), release=el('tp-policy-release'), output=el('tp-policy-output');
 let evaluated=false, requirements=[], fingerprint='';
 const ids=['client','state','vehicle-type','service-type','miles','tp-specialty','tp-labor','quote','eta'];
 const key=()=>JSON.stringify(ids.map(id=>[val(id),el(id)?.checked]));
 function lock(){document.body.classList.add('tp-dispatch-locked');output.hidden=true;output.textContent='';el('tp-policy-lock').textContent='Final dispatch output locked';}
 function reset(){evaluated=false;requirements=[];checks.replaceChildren();financial.textContent='';summary.textContent='Enter a vendor quote and ETA, then select Next Step.';release.disabled=true;lock();}
 function refresh(){release.disabled=!evaluated||fingerprint!==key()||!requirements.every(x=>x.checked);if(release.disabled)lock();}
 function addRequirement(text){const l=document.createElement('label'), c=document.createElement('input');c.type='checkbox';l.append(c,document.createTextNode(' '+text));checks.append(l);requirements.push(c);c.addEventListener('change',refresh);}
 function parseAmount(id){const s=el(id).textContent.trim();return /^\$?\d+(?:\.\d+)?$/.test(s)?Number(s.replace('$','')):0;}
 function flagProse(){for(const id of ['oop-cost','add-cost']){const e=el(id);e.classList.toggle('tp-policy-prose',!/^\$?\d+(?:\.\d+)?$/.test(e.textContent.trim()));}}
 function evaluate(){
  reset();flagProse();
  const quote=Number(val('quote')),eta=Number(val('eta')),tpg=Number(el('total-cost').textContent.trim());
  if(!val('quote').trim()||!val('eta').trim()||!Number.isFinite(quote)||quote<0||!Number.isFinite(eta)||eta<0||!(tpg>0))return;
  const client=val('client'),oop=parseAmount('oop-cost'),additional=parseAmount('add-cost'),goal=target();
  const fixed=({'500':500,'1000':1000,'aaa':500})[client];
  const ars=client==='ars'?parseAmount('ars-rate'):null;
  const billing=fixed!==undefined?fixed+oop:ars!==null?ars+additional:null;
  const modeledFee=oop-oop/1.035;
  summary.textContent=approval(quote,tpg)?'Team Lead / Management approval required: quote exceeds TPG + $200.':'Within agent TPG tolerance (client requirements still apply).';
  financial.textContent=['VCR TPG: '+money(tpg),'Agent limit: '+money(tpg+200),'Quote variance: '+money(quote-tpg),'Target profit: '+money(goal),'Calculated OOP (including fee): '+money(oop),'Additional funds: '+money(additional),billing===null?'Projected profit: enter actual billable client amount in the field below.':'Projected profit after modeled OOP fee (assuming full coverage is billable): '+money(billing-quote-modeledFee)].join('\n');
  if(billing===null){const l=document.createElement('label'), input=document.createElement('input'), result=document.createElement('p');input.type='number';input.min='0';input.step='0.01';input.placeholder='Actual client billing excluding OOP';l.append('Actual client billing ($) ',input);checks.append(l,result);const recalc=()=>{const n=Number(input.value);result.textContent=input.value.trim()&&n>=0?'Projected profit after modeled OOP fee: '+money(n+oop-quote-modeledFee):'Client billing required to estimate profit.';refresh();};input.addEventListener('input',()=>{lock();recalc();});requirements.push({get checked(){return input.value.trim()!==''&&Number.isFinite(Number(input.value))&&Number(input.value)>=0;}});recalc();}
  addRequirement('Required VCR/service verifications completed');addRequirement('Equipment and logistics confirmed');addRequirement('Vendor all-in cost and ETA confirmed');addRequirement('Client coverage and any required client approvals confirmed');
  if(approval(quote,tpg))addRequirement('Team Lead / Management approved the over-TPG quote');
  if(oop>0)addRequirement('Customer OOP payment collected in full');
  else addRequirement('Confirmed no customer OOP is due (or any manually required OOP is collected in full)');
  if(additional>0)addRequirement('Client approved additional funds');
  if(client==='spc'||val('service-type')==='split-tow'||val('vehicle-type')==='semi-combination')addRequirement('Specialty / split-tow billing and approval reviewed manually');
  evaluated=true;fingerprint=key();refresh();
 }
 release.addEventListener('click',()=>{refresh();if(release.disabled)return;document.body.classList.remove('tp-dispatch-locked');output.hidden=false;output.textContent='DISPATCH READY â€” dispatcher confirmations recorded for this quote.\nAll-in vendor cost: '+money(Number(val('quote')))+'\nETA: '+val('eta')+' minutes\nTPG: '+money(Number(el('total-cost').textContent))+'\nConfirm vendor received paperwork and update customer/client.';el('tp-policy-lock').textContent='Final dispatch output unlocked';});
 // The original adapter evaluates the quote first; this listener gates its final outputs.
 el('overage-check').addEventListener('click',evaluate);
 for(const id of ids){const e=el(id);if(e){e.addEventListener('input',reset);e.addEventListener('change',reset);}}
 document.querySelector('button[onclick="calculate()"]')?.addEventListener('click',reset);
 for(const b of document.querySelectorAll('button'))if(b.textContent.trim()==='Calculate'||b.id==='tp-clear-verification')b.addEventListener('click',reset);
 reset();flagProse();
})();
