(function(root){
'use strict';
const e=id=>document.getElementById('mp-'+id);
const num=id=>e(id).value===''?NaN:Number(e(id).value);
const money=value=>value.toLocaleString('en-US',{style:'currency',currency:'USD'});
function render(){
  const ers=e('dept').value==='ers';
  for(const option of e('service').options)option.hidden=!ers&&!['tow','split-tow'].includes(option.value);
  if(e('service').selectedOptions[0].hidden)e('service').value='tow';
  const service=e('service').value,vehicle=e('class').value,plan=e('coverage').value,cost=num('cost');
  const tow=['tow','split-tow'].includes(service);
  e('miles').disabled=!tow;
  e('coverage-row').hidden=!ers;
  e('backup-row').hidden=ers;
  const arsClass=['tractor','semi-trailer'].includes(vehicle)?'truck-or-trailer-only':vehicle;
  const stateRate=root.TPERSARS?.[arsClass]?.[e('state').value];
  e('state-row').hidden=!ers||plan!=='ars';
  for(const [id,show] of [['ars',plan==='ars'&&!stateRate],['custom',plan==='manual'],['extra',plan==='manual']])e(id+'-row').hidden=!ers||!show;
  const miles=tow?num('miles'):0;
  if(!Number.isFinite(miles)||miles<0){root.TPLabor.update(null);e('result').textContent='Enter loaded mileage.';return;}
  const base=root.TPSharedTPG.getTPG(vehicle,miles,{serviceType:service,specialty:e('special').checked});
  const labor=root.TPLabor.update({tpg:base,vehicleType:vehicle,serviceType:service});
  const tpg=base>0?base+labor.total:base;
  const lines=[`TPG - ${money(tpg)}`];
  if(cost>0){
    try{
      if(ers&&plan){
        const finance=root.TPERS.coverage({plan,service,miles,vehicle,cost,tpg,ars:stateRate?stateRate[0]*miles+stateRate[1]:num('ars'),manual:num('custom'),extra:num('extra')});
        if(finance.total===0)lines.push('Estimated OOP - '+money(0));
        else lines.push(...root.TPERS.financialLines(finance,cost,plan));
        if(finance.additional>0)lines.push('Additional client funds to verify - '+money(finance.additional));
      }else if(!ers){
        const backup=num('backup');
        const quote=root.TPSpecialty.calculate(miles,tpg,cost,backup,backup>0);
        lines.push('Client Quote - '+money(quote.quote),'TP Profit - '+money(quote.profit),'TP Profit Margin - '+quote.margin.toFixed(2)+'%');
        if(quote.eligible)lines.push('Backup TP Profit - '+money(quote.backupProfit));
      }
      if(root.TPPortalPolicy.over(cost,tpg))lines.push('Quote exceeds TPG + $200. External approval required.');
    }catch(error){lines.push(error.message);}
  }
  e('result').textContent=lines.join('\n');
}
for(const state of [...new Set(Object.values(root.TPERSARS).flatMap(rates=>Object.keys(rates)))].sort()){
  e('state').add(new Option(state,state));
}
root.TPLabor.mount(e('labor-anchor'),render);
e('form').addEventListener('input',render);
e('form').addEventListener('change',render);
e('form').addEventListener('submit',event=>event.preventDefault());
render();
})(window);
