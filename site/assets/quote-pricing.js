/* Adapter only: all TPG calculations come from source/cheat/src/utils/tpg.js. */
(() => {
  const byId = id => document.getElementById(id);
  const service = () => ({ tires: 'tire' }[byId('service-type').value] || byId('service-type').value);
  const isNonTow = () => ['winch','tire','jump'].includes(service());
  let verified = null;
  const controls = () => ['vehicle-type','service-type','miles','tp-specialty','tp-labor'].map(byId).filter(Boolean);
  function current() {
    if (verified) return verified.tpg;
    const miles = isNonTow() ? 0 : Number(byId('miles').value);
    const labor = Number(byId('tp-labor')?.value || 0);
    if (!isNonTow() && (byId('miles').value.trim() === '' || !Number.isFinite(miles) || miles < 0)) throw Error('Enter valid mileage first.');
    if (!Number.isInteger(labor) || labor < 0) throw Error('Labor units must be a nonnegative whole number.');
    const result = window.TPSharedTPG.getTPG(byId('vehicle-type').value,miles,{serviceType:service(),specialty:!!byId('tp-specialty')?.checked,laborCount:labor});
    if (!Number.isFinite(result) || result <= 0) throw Error('TPG is unavailable. Check the service and vehicle inputs.');
    return result;
  }
  window.TPQuotePricing = {current};
  function resetQuoteOutputs(){
    const blank=['negotiate','vendor-tips','dispatch-disc','oop-notes','aaa-dispatch-approved','new-ars-rate','ars-dispatch-approved'];
    blank.forEach(id=>{if(byId(id))byId(id).textContent='';});
    ['total-cost','ars-rate','over-tpg','oop-cost','add-cost'].forEach(id=>{if(byId(id)){byId(id).textContent='0.00';byId(id).style.color='';}});
    ['collect-oop','aaa-disclaimer','approved-funds','ars-disclaimer'].forEach(id=>{if(byId(id))byId(id).style.display='none';});
  }
  function warning(){
    const el=byId('tp-coverage-warning');if(!el)return;
    const specialCoverage=byId('client').value==='spc';
    const split=service()==='split-tow'||(verified&&verified.vehicleType==='semi-combination');
    el.textContent=specialCoverage?'Specialty coverage has no existing automatic OOP rule. Confirm coverage and approval manually.':split?'For split/combination jobs, confirm client contracted coverage and charges manually; the existing coverage rules have not been expanded.':'';
    el.hidden=!el.textContent;
  }
  function runCalculate(){
    resetQuoteOutputs();
    try { const tpg=current(); window.calculate(); byId('tp-pricing-status').textContent=(verified?'Verified TPG':'VCR TPG')+': $'+tpg.toFixed(2); warning(); return true; }
    catch(e){byId('tp-pricing-status').textContent=e.message;return false;}
  }
  function manual(){verified=null;controls().forEach(e=>{e.disabled=false;});byId('tp-import-summary').hidden=true;if(byId('tp-manual-adjustments'))byId('tp-manual-adjustments').hidden=false;resetQuoteOutputs();byId('tp-pricing-status').textContent='Manual entry: VCR pricing engine. Review adjustments before calculating.';warning();}
  function importVerification(){
    if(new URLSearchParams(location.search).get('verification')!=='1')return;
    let data;
    try {const raw=sessionStorage.getItem('tp.portal.quote.v2');sessionStorage.removeItem('tp.portal.quote.v2');data=JSON.parse(raw);} catch {data=null;}
    history.replaceState(null,'',location.pathname);
    if(!data||data.version!==2||!Number.isFinite(data.createdAt)||Date.now()-data.createdAt>600000||data.createdAt>Date.now()||!Number.isFinite(data.tpg)||data.tpg<=0||!Number.isFinite(data.miles)||data.miles<0){byId('tp-pricing-status').textContent='Verification transfer expired or unavailable. Return to VCR or enter manually.';return;}
    let vehicle=data.vehicleType;
    if(['tractor','semi-trailer'].includes(vehicle))vehicle='truck-or-trailer-only';
    if(vehicle==='travel-trailer'){
      const h=String(data.hitchType||'').trim().toLowerCase();
      vehicle=h==='ball'?'md':['fifth wheel','5th wheel','gooseneck'].includes(h)?(Number(data.length)>30?'hd-rv':'md-rv'):'';
    }
    const serviceValue=data.serviceType==='tire'?'tires':data.serviceType;
    const v=byId('vehicle-type'),s=byId('service-type');
    if(!Array.from(v.options).some(o=>o.value===vehicle)||!Array.from(s.options).some(o=>o.value===serviceValue)){byId('tp-pricing-status').textContent='This verification does not match this coverage tool. Return to VCR and review.';return;}
    v.value=vehicle;s.value=serviceValue;byId('miles').value=String(data.miles);
    verified=data;controls().forEach(e=>{e.disabled=true;});
    byId('tp-import-summary').hidden=false;
    byId('tp-import-details').textContent='$'+data.tpg.toFixed(2)+' â€¢ '+String(data.equipment||'Equipment not specified')+' â€¢ '+(Array.isArray(data.breakdown)?data.breakdown.join(' | '):'');
    if(byId('tp-manual-adjustments'))byId('tp-manual-adjustments').hidden=true;
    runCalculate();
  }
  // Keep legacy buttons intact but validate/recalculate before evaluating a vendor quote.
  const calcButton=document.querySelector('button[onclick="calculate()"]');
  calcButton.removeAttribute('onclick');calcButton.addEventListener('click',runCalculate);
  const quoteButton=byId('overage-check');quoteButton.removeAttribute('onclick');quoteButton.addEventListener('click',()=>{
    const quote=byId('quote').value,eta=byId('eta').value;
    if(quote.trim()===''||!Number.isFinite(Number(quote))||Number(quote)<0||eta.trim()===''||!Number.isFinite(Number(eta))||Number(eta)<0){byId('tp-pricing-status').textContent='Enter a valid vendor quote and ETA.';return;}
    if(!runCalculate())return;
    if(byId('client').value==='spc'){byId('tp-pricing-status').textContent='Specialty coverage requires manual review. Select the applicable coverage if known.';byId('over-tpg').textContent=(Number(quote)-current()).toFixed(2);return;}
    window.overages();
  });
  byId('tp-clear-verification').addEventListener('click',manual);
  controls().concat([byId('client'),byId('state')]).forEach(e=>e.addEventListener('change',()=>{resetQuoteOutputs();byId('tp-pricing-status').textContent=verified?'Verified TPG retained. Recalculate for current coverage.':'Inputs changed. Recalculate before dispatch.';warning();}));
  importVerification();warning();
})();
