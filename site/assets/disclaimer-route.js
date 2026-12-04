(function(root){
'use strict';
function route(pickup,dropoff,miles,nonTow=false){
  const p=String(pickup||'').trim(),d=String(dropoff||'').trim();
  if(nonTow)return p?' at '+p:'';
  const m=miles==null||String(miles).trim()===''?NaN:Number(miles);
  const loc=p&&d?' from '+p+' to '+d:p?' from '+p:d?' to '+d:'';
  return loc+(Number.isFinite(m)&&m>=0?' - '+m+' total loaded miles':'');
}
if(typeof module!=='undefined'&&module.exports)module.exports=route;
root.TPDisclaimerRoute=route;
})(typeof window==='undefined'?globalThis:window);
