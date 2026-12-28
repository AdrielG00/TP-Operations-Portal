// Workspace-only rules. All lengths are feet, all cargo weights are pounds.
(function(root){
'use strict';
function haul(height,length,loaded=false,weight=0){
  if(loaded)return weight>0?(weight<=20000?'Dollies':'Lowboy'):'Confirm cargo weight';
  if(!(height>0))return 'Verify haul height';
  if(height<=9 && !(length>28))return 'Rollback or Dollies';
  return height<=10.5?'Landoll or Dollies':'RGN / Lowboy or Dollies';
}
function motor(type,length,cls){
  if(!['md-rv','hd-rv'].includes(type))return type;
  if(cls==='B')return 'md-rv';
  return length>0?(length>30?'hd-rv':'md-rv'):type;
}
function trailerClass(length){return length>0?(length>30?'hd-rv':'md-rv'):'';}
function semi(x,r){
  const tractor=x.tractorFrontTire==='Not Roadworthy'&&x.tractorRearTire==='Not Roadworthy'||
    x.tractorFrontAxleRolling==='No'&&x.tractorRearAxleRolling==='No'||['tractor','both'].includes(x.haulScope);
  const disabled=x.trailerFrontTire==='Not Roadworthy'||x.trailerRearTire==='Not Roadworthy'||x.trailerAxlesRolling==='No';
  const trailer=['trailer','both'].includes(x.haulScope)||disabled&&!(x.trailerLoaded==='No'&&x.trailerCanChainAxle==='Yes');
  const split=x.serviceType==='split-tow'||tractor||trailer||disabled;
  if(!split)return;
  const first=tractor?haul(x.tractorHeight,x.tractorLength).replace(x.trailerLoaded==='Yes'&&x.trailerWeight>20000?' or Dollies':'',''):'HD wrecker';
  const second=trailer?(x.trailerLoaded?haul(x.trailerHeight,x.trailerLength,x.trailerLoaded==='Yes',x.trailerWeight):'Verify load status'):'HD wrecker';
  r.dispatch=tractor||trailer?first+' + '+second:'2 × Heavy Duty Wrecker';
  r.reason='Split tow. Tractor: '+first+'. Trailer: '+second+'.';
  r.smartFlags=r.smartFlags.filter(s=>!s.includes('CARGO UNDER 20K'));
}
function apply(x,r,rate,orient){
 if(!['tow','split-tow'].includes(x.serviceType)||!x.vehicleType)return;
 const type=x.vehicleType, confirmed=x.ersReview==='confirmed'&&x.ersEquipment.trim();
 const loading=x.damageGate==='yes'||x.damageGate==='unknown';
 const heavy=type==='semi-trailer'&&x.trailerLoaded==='Yes';
 const box=/\bbox\s*(truck|van)\b/i.test([x.unitDescription,x.vinBody,x.aiSubtype].join(' '));
 if(type==='semi-combination'||x.serviceType==='split-tow')semi(x,r);
 else {
   if(type==='travel-trailer'){
     const pull=x.damageGate==='no';
     const c=pull||x.hitchType==='Ball'?'md':trailerClass(x.length);
     r.liveTPG=c&&(['Ball','Fifth Wheel','Gooseneck','Pintle'].includes(x.hitchType)||pull)?
       rate(c,x.miles,{serviceType:'tow',specialty:!!(!pull&&confirmed&&x.ersSpecial==='yes')}):0;
     r.tpgBreakdown=['Trailer TPG: $'+r.liveTPG];
     if(pull){
       r.dispatch='MD tow vehicle · '+(x.hitchType||'confirm hitch');
       r.reason='Confirm hitch compatibility and trailer roadworthiness.';
     }
   }
   if(loading&&!orient){
     r.dispatch=type==='semi-trailer'&&!x.trailerLoaded?'Verify load status':haul(x.height,x.length,heavy,x.trailerWeight);
     r.reason=heavy?'Loaded trailer · verify cargo weight and capacity.':'Verify height, clearance, length and equipment capacity.';
   }else if(!loading){
     if(type==='diesel-pusher-rv'){r.dispatch='HD extended-reach wrecker';r.reason='Diesel pusher · verify clearance and reach.';}
     else if(type==='semi-trailer'){r.dispatch='Power-only tractor';r.reason='Verify trailer roadworthiness and hookup.';}
     else if(box){r.dispatch='Wheel lift';r.reason='Box truck · verify access, clearance and capacity.';}
     else if(type==='ld'&&Number(x.length)>28){r.dispatch='Review alternate equipment';r.reason='Over 28 ft · standard flatbed length exceeded.';}
     else if(['md','md-rv','hd','hd-rv','tractor'].includes(type)){
       r.dispatch=type.startsWith('md')?'Medium Duty Wrecker':'Heavy Duty Wrecker';r.reason='Confirm towing capacity and access.';
     }
   }
 }
 const recommended=r.dispatch;
 if(confirmed){
   if(r.dispatch!==confirmed)r.smartFlags.push('Equipment substitution · review vendor confirmation');
   r.dispatch=confirmed;
   r.reason=x.tpFlatbedException || r.reason;
 }
 if(x.trailerLoaded==='Yes'&&Number(x.trailerWeight)>20000&&/doll/i.test(r.dispatch)&&
    (type==='semi-trailer'||type==='semi-combination')){
   r.dispatch=type==='semi-trailer'?'Lowboy':recommended;
   r.smartFlags.push('Loaded trailer over 20,000 lb · lowboy required for trailer haul');
 }
}
root.TPWorkspaceRules={haul,motor,trailerClass,apply};
})(globalThis);

// Keep uncommitted edits separate from the live move and vendor notes.
TPWorkspaceRules.editor=function(hooks,h,calculate){
 return function EquipmentChange({unit,setUnit}){
  const active=unit.ersReview==='confirmed';
  const [draft,edit]=hooks.useState(null);
  const initial={ersEquipment:active?unit.ersEquipment:'',tpFlatbedException:active?unit.tpFlatbedException:'',ersSpecial:active?unit.ersSpecial:'engine'};
  const data=draft||initial;
  const priceChoice=unit.serviceType==='tow'&&unit.vehicleType!=='semi-combination'&&!(unit.vehicleType==='travel-trailer'&&unit.damageGate==='no');
  const preview=draft&&calculate({...unit,...data,ersReview:'confirmed',ersEquipment:data.ersEquipment.trim()||unit.dispatchType});
  const blocked=preview&&data.ersEquipment.trim()!==preview.dispatchType&&/doll/i.test(data.ersEquipment)&&unit.trailerLoaded==='Yes'&&unit.trailerWeight>20000;
  const input=(name,id,label,extra={})=>h.jsxs('label',{children:[label,h.jsx('input',{id,value:data[name],maxLength:150,onChange:e=>edit({...data,[name]:e.target.value}),...extra})]});
  function commit(e,reset){
    setUnit(calculate({...unit,...(reset?{ersEquipment:'',ersSpecial:'',tpFlatbedException:'',ersReview:''}:{...data,ersEquipment:data.ersEquipment.trim(),ersReview:'confirmed'})}));
    e.currentTarget.closest('details').open=false;
  }
  return h.jsxs('details',{className:'equipment-change',onToggle:e=>edit(e.currentTarget.open?initial:null),children:[
   h.jsx('summary',{children:active?'Edit equipment override':'Change recommended equipment'}),
   input('ersEquipment','ers-review-equipment','Alternate equipment',{list:'alternate-list'}),
   h.jsx('datalist',{id:'alternate-list',children:['Rollback','Landoll','RGN','Lowboy','Wheel lift','HD wrecker'].map(x=>h.jsx('option',{value:x},x))}),
   priceChoice?h.jsx('div',{children:[['engine','Standard'],['yes','Specialty +65%']].map(([v,label])=>h.jsx('button',{type:'button','aria-pressed':data.ersSpecial===v,onClick:()=>edit({...data,ersSpecial:v}),children:label},v))}):h.jsx('small',{children:'Uses calculated VCR pricing.'}),
   input('tpFlatbedException','ers-flatbed-exception','Reason for override'),
   h.jsx('strong',{children:blocked?'Loaded trailer over 20,000 lb requires a lowboy.':'Unit TPG before labor · '+(preview?.liveTPG>0?preview.liveTPG.toLocaleString('en-US',{style:'currency',currency:'USD'}):'Pending')}),
   h.jsx('button',{type:'button',disabled:blocked||!data.ersEquipment.trim()||!data.tpFlatbedException.trim(),onClick:e=>commit(e,false),children:'Apply override'}),
   active&&h.jsx('button',{type:'button',onClick:e=>commit(e,true),children:'Restore recommendation'})
  ]});
 };
};
