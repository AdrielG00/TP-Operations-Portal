// Transit Pros service order extraction. All coordinates are relative to the page.
const clean=s=>String(s??'').replace(/[\x00-\x1F\x7F]/g,' ').replace(/\s+/g,' ').trim();
const upper=s=>clean(s).toUpperCase();
const region=(words,x1,y1,x2,y2)=>words.filter(w=>w.x>=x1&&w.x<x2&&w.y>=y1&&w.y<y2);
function rows(words){
 const groups=[];
 for(const w of [...words].sort((a,b)=>a.y-b.y||a.x-b.x)){
  let g=groups.find(r=>Math.abs(r.y-w.y)<0.006);
  if(!g){g={y:w.y,words:[]};groups.push(g)}
  g.words.push(w);
 }
 return groups.sort((a,b)=>a.y-b.y).map(g=>({y:g.y,text:clean(g.words.sort((a,b)=>a.x-b.x).map(w=>w.text).join(' ')),confidence:Math.min(...g.words.map(w=>w.confidence??100))})).filter(r=>r.text);
}
const label=(r,re)=>r.find(x=>re.test(upper(x.text)));
const next=(r,at)=>at?r.find(x=>x.y>at.y+.006)?.text||'':'';
const between=(r,a,b)=>r.filter(x=>x.y>a+.005&&x.y<b-.004);
const num=s=>clean(s).match(/^\d+(?:\.\d+)?\s*(?:FT|FEET|')?$/i)?.[0]?.match(/^\d+(?:\.\d+)?/)?.[0]||'';
const vin=s=>upper(s).match(/\b[A-HJ-NPR-Z0-9]{17}\b/)?.[0]||'';
function vinChecksum(v){
 const table='0123456789.ABCDEFGH..JKLMN.P.R..STUVWXYZ',weights=[8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
 const values={A:1,B:2,C:3,D:4,E:5,F:6,G:7,H:8,J:1,K:2,L:3,M:4,N:5,P:7,R:9,S:2,T:3,U:4,V:5,W:6,X:7,Y:8,Z:9};
 if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(v))return false;
 const sum=[...v].reduce((s,c,i)=>s+(values[c]??Number(c))*weights[i],0)%11;
 return v[8]===(sum===10?'X':String(sum));
}
function getLocation(r,head,end){
 const content=head?between(r,head.y,end?.y??head.y+.12):[];
 const location=content.find(x=>/\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/i.test(x.text));
 const m=location?.text.match(/^(.+?)[, ]+([A-Z]{2})\s+(\d{5})(?:-\d{4})?/i);
 return {cityState:m?clean(m[1]).replace(/,$/,'')+', '+m[2].toUpperCase():'',zip:m?.[3]||'',context:content[0]?.text||''};
}
function vehicle(equipment){
 const t=upper(equipment);
 if(/\b(?:PASSENGER VEHICLE|LIGHT DUTY|LD)\b/.test(t))return 'ld';
 if(/\b(?:MEDIUM DUTY|MD)\b/.test(t)&&!/MOTORHOME|RV/.test(t))return 'md';
 if(/\b(?:HEAVY DUTY|HD)\b/.test(t)&&!/MOTORHOME|RV/.test(t))return 'hd';
 if(/TRAVEL TRAILER|FIFTH WHEEL/.test(t))return 'travel-trailer';
 if(/SEMI.TRAILER/.test(t))return 'semi-trailer';
 if(/SEMI.COMBINATION|TRACTOR.*TRAILER/.test(t))return 'semi-combination';
 if(/\bTRACTOR\b/.test(t))return 'tractor';
 if(/DIESEL PUSHER/.test(t))return 'diesel-pusher-rv';
 if(/MD.*(?:RV|MOTORHOME)/.test(t))return 'md-rv';
 if(/HD.*(?:RV|MOTORHOME)/.test(t))return 'hd-rv';
 return '';
}
export function parsePpw(words){
 // The layout is two independent columns; never capture the driver/contact fields or URL footer.
 const filtered=words.filter(w=>w.y<.94&&w.y>.06&&w.text&&!/https?:\/\//i.test(w.text));
 const left=rows(region(filtered,.045,0,.5,1)),right=rows(region(filtered,.5,0,.96,1)),top=rows(region(filtered,.03,.075,.97,.28));
 const order=label(top,/SERVICE\s+ORDER\s*#?\s*\d+/);
 const m=order?.text.match(/\b(ERS|SPECIALTY|SPC)?\s*SERVICE\s+ORDER\s*#?\s*(\d{5,})\s*[-–:]?\s*(.*)/i);
 const asset=label(left,/^PRIMARY ASSET$/),pick=label(left,/^PRIMARY ASSET PICK\s*[-–]?\s*UP LOCATION$/),drop=label(right,/^PRIMARY ASSET DROP\s*[-–]?\s*OFF(?: LOCATION)?$/);
 const secondary=label(left,/^SECONDARY ASSET$/),detail=label(left,/^PRIMARY ASSET DETAIL$/);
 if(!m||!asset||!pick||!drop||!detail)throw Error('Transit Pros service order layout could not be recognized. Enter the move manually.');
 const a=between(left,asset.y,pick.y),unit=a.find(x=>/^(?:19|20)\d{2}\s+\S+/.test(x.text))?.text||'';
 const truck=a.find(x=>/^(?:TRUCK|UNIT|ASSET)\s*#\s*\S+/i.test(x.text))?.text||'';
 const reported=next(a,label(a,/^DISABLEMENT$/));
 const p=getLocation(left,pick,secondary),d=getLocation(right,drop,label(right,/^SECONDARY ASSET DROP\s*[-–]?\s*OFF$/));
 const detailLabels=rows(region(filtered,.06,detail.y+.007,.285,.94));
 const detailValues=rows(region(filtered,.285,detail.y+.007,.499,.94));
 function value(name){
  const a=label(detailLabels,name);if(!a)return '';
  return detailValues.find(r=>Math.abs(r.y-a.y)<.008)?.text||'';
 }
 const equipment=value(/^EQUIPMENT$/),vinRaw=value(/^VIN(?:\s*#)?$/),id=vin(vinRaw);
 const length=num(value(/^LENGTH\s*\(?FT\)?$/)),height=num(value(/^HEIGHT\s*\(?FT\)?$/)),wheels=value(/^WHEELS$/),fuel=value(/^FUEL TYPE$/),keys=value(/^KEY LOCATION$/);
 const service=upper(m[3]);const serviceType=/\bSPLIT\s*[- ]?TOW\b/.test(service)?'split-tow':/\bTOW(?:ING)?\b/.test(service)?'tow':'';
 const type=vehicle(equipment);
 const scene=/\bRESIDEN(?:CE|TIAL)\b/i.test(p.context)?'residence':/\bSTORAGE (?:LOT|FACILITY)\b/i.test(p.context)?'storage':'';
 const date=label(top,/^PICK\s*[-–]?\s*UP ON\b/)?.text||'';
 const secondaryText=secondary?between(left,secondary.y,detail.y).map(x=>x.text).join(' '):'';
 const secondPresent=!!secondaryText&&!/PRIMARY ASSET ONLY|NO SECONDARY ASSET/i.test(secondaryText);
 const warnings=[];
 if(!unit)warnings.push('Year / make / model not confidently read.');
 if(!id)warnings.push('VIN is missing or could not be read as 17 valid VIN characters. Enter/verify manually.');
 else if(!vinChecksum(id))warnings.push('VIN check digit does not validate. Verify the VIN against the original paperwork before using it.');
 if(!p.zip||!d.zip)warnings.push('Pickup or delivery ZIP missing. Check the paperwork and enter manually.');
 if(!type)warnings.push('Weight class could not be inferred safely from the equipment description.');
 if(!serviceType)warnings.push('Service type is not a supported tow/split-tow. Select the correct service manually.');
 if(/\b1969\b|\b1970\b/.test(date))warnings.push('Pickup date looks like a system placeholder. It is not imported.');
 if(secondPresent)warnings.push('Secondary asset detected. Review both units manually; the importer does not assume a combination or split tow.');
 if(order.confidence<75)warnings.push('Service order header has low OCR confidence. Check the move number and service.');
 return {move:m[2],department:upper(m[1]),service:clean(m[3]),serviceType,unit,truck,reported,pickupCity:p.cityState,pickupZip:p.zip,dropoffCity:d.cityState,dropoffZip:d.zip,scene,equipment,vehicleType:type,vin:id,length,height,wheels,fuel,keys,secondPresent,warnings};
}
// Convert selectable PDF text spans into coordinate records (only body text).
export function textWords(content,width,height){
 return content.items.flatMap(i=>{
  if(!i.str?.trim())return [];
  const x=i.transform[4]/width,y=(height-i.transform[5])/height;
  // PDF spans may cover more than one word; preserve the span rather than guessing character locations.
  return [{text:i.str,x:x+Math.max(0,i.width/width)/2,y,confidence:100}];
 });
}
export function ocrWords(data,width,height,topOffset=0,fullHeight=height){
 return (data.blocks||[]).flatMap(b=>b.paragraphs||[]).flatMap(p=>p.lines||[]).flatMap(l=>l.words||[]).map(w=>({text:w.text,x:(w.bbox.x0+w.bbox.x1)/2/width,y:((w.bbox.y0+w.bbox.y1)/2+topOffset)/fullHeight,confidence:w.confidence}));
}
export function buildNative(data,department){
 const fields={};
 for(const [to,from] of Object.entries({unitDescription:'unit',vin:'vin',serviceType:'serviceType',vehicleType:'vehicleType',length:'length',height:'height'})){
  const x=clean(data[from]);if(x)fields[to]=x;
 }
 if(department==='ers'&&data.scene)fields.sceneType=data.scene;
 // The printed disablement is only a reference; TRANSPORT does not establish condition or safe towing.
 if(data.reported&&!/^(?:TRANSPORT|TOW|TOWING|UNKNOWN|N\/?A)$/i.test(clean(data.reported)))fields.disablementDescription=clean(data.reported);
 fields.tpVinManual=Object.fromEntries(['unitDescription','vehicleType','length'].filter(k=>fields[k]).map(k=>[k,true]));
 // Never import safety attestations, pricing, mileage, payment, coverage, vendor approvals, or guessed answers.
 return fields;
}
