/* FLD and NPA release parser. Coordinates use PDF.js text spans, not OCR. */
const clean=s=>String(s??'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim();
const flat=s=>clean(s).toUpperCase();
function lines(items){
 const groups=[];
 for(const i of [...items].sort((a,b)=>a.y-b.y||a.x-b.x)){
  let row=groups.find(g=>Math.abs(g.y-i.y)<=2.6);
  if(!row){row={y:i.y,items:[]};groups.push(row)}
  row.items.push(i);
 }
 return groups.sort((a,b)=>a.y-b.y).map(g=>clean(g.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' '))).filter(Boolean);
}
function box(items,x1,y1,x2,y2){return items.filter(i=>i.x>=x1&&i.x<x2&&i.y>=y1&&i.y<y2)}
const text=(items,...bounds)=>lines(box(items,...bounds)).join('\n');
const one=(items,...bounds)=>clean(text(items,...bounds));
const anchor=(items,re)=>items.find(i=>re.test(i.text));
const phone=s=>clean(s).match(/(?:\+?1[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}/)?.[0]?.replace(/\D/g,'')||'';
const vin=s=>flat(s).match(/\b[A-HJ-NPR-Z0-9]{17}\b/)?.[0]||'';
const shortYear=s=>clean(s).match(/\b(?:19|20)\d{2}\b/)?.[0]||'';
function normalized(page,w,h){return page.items.map(i=>({x:i.x*w/page.width,y:i.y*h/page.height,text:clean(i.text)})).filter(i=>i.text);}
function unitType(description){
 if(/\b(?:TRAVEL\s+TRAILER|FIFTH\s+WHEEL|5TH\s+WHEEL|TOWABLE\s+RV)\b/i.test(description))return 'trailer';
 if(/\b(?:MOTOR\s*HOME|MOTOR COACH|MIRAMAR|ALLEGRO|CLASS\s+[ABC]\b)/i.test(description))return 'motorhome';
 return '';
}
function getDamage(instructions){
 const t=clean(instructions);
 const match=t.match(/(?:\b(?:NOTABLE\s+)?DAMAGE(?:S| DETAILS)?\s*[:=-]\s*)([^;|]+)/i);
 if(match)return clean(match[1]);
 const chunks=t.split(/(?<=[.!?;])\s+|\*\*/).map(clean).filter(Boolean);
 const found=chunks.filter(s=>/\b(?:damag(?:e|ed|es)|flat tire|dead battery|broken|missing (?:wheel|axle|tire)|collision|wrecked|stuck (?:out|down)|no dmg)\b/i.test(s)&&!/^\s*(?:mark|report|verify|check|any issues|if )/i.test(s));
 return found.join('; ');
}
function fld(page){
 const a=normalized(page,612,792);
 const pickup=anchor(a,/^Pickup Location$/i),dest=anchor(a,/^Destination Location$/i);
 const special=anchor(a,/^SPECIAL INSTRUCTIONS\s*:/i),stock=anchor(a,/^FLD Stock\s*#$/i);
 if(!pickup||!dest||!special||!stock)throw new Error('FLD headings are missing or layout changed. Use manual entry.');
 const py=pickup.y,dy=dest.y,sy=stock.y;
 const loc=(x1,x2,y)=>{
  const rows=lines(box(a,x1,y+8,x2,y+89));
  return {name:rows[0]||'',address:rows.slice(1,3).join(', ').replace(/\s+,/g,','),contact:rows.slice(3).join(' ')};
 };
 const p=loc(20,305,py),d=loc(306,600,dy);
 const pickupPhone=phone(one(a,20,py+89,155,py+115)),alternate=phone(one(a,155,py+89,305,py+115));
 const instruction=text(a,0,special.y+7,610,stock.y-8);
 const valuesY=sy+5,valuesBottom=sy+25;
 const year=shortYear(one(a,210,valuesY,257,valuesBottom));
 const make=one(a,258,valuesY,416,valuesBottom);
 const model=one(a,416,valuesY,610,valuesBottom);
 const extra=one(a,416,sy+25,610,sy+45);
 const trim=one(a,96,sy+45,610,sy+72);
 const description=[year,make,model].filter(Boolean).join(' ');
 return {client:'FLD',stock:one(a,15,valuesY,96,valuesBottom),vin:vin(one(a,96,valuesY,210,valuesBottom)),year,make,model,
  unitType:unitType([description,extra,trim,instruction].join(' '))||'other',
  pickupName:p.name,pickupAddress:p.address,pickupContact:p.contact,pickupPhone,alternate,
  deliveryName:d.name,deliveryAddress:d.address,deliveryContact:d.contact,deliveryPhone:phone(one(a,306,dy+89,424,dy+115)),
  damage:getDamage(instruction),pickupNotes:instruction,comments:'',requirements:text(a,75,330,605,special.y-10),
  identificationNote:[extra,trim].filter(Boolean).join(' / '),conflict:''};
}
function npa(page){
 const a=normalized(page,792,612);
 const pickup=anchor(a,/^PICKUP LOCATION$/i),drop=anchor(a,/^DROP-OFF LOCATION$/i),comments=anchor(a,/^DISPATCH COMMENTS$/i);
 if(!pickup||!drop||!comments)throw new Error('NPA headings are missing or layout changed. Use manual entry.');
 const py=pickup.y,cy=comments.y;
 const loc=(x1,x2,y)=>{
  const rows=lines(box(a,x1,y+8,x2,y+58));
  return {name:rows[0]||'',address:rows.slice(1).join(', ')};
 };
 const p=loc(35,380,py),d=loc(405,780,drop.y);
 const year=shortYear(one(a,40,78,300,98)),make=one(a,40,98,300,117),model=one(a,40,117,300,136);
 const id=vin(one(a,340,77,570,98));
 const rawComments=text(a,40,cy+8,380,600);
 const compact=clean(rawComments);
 const alternateDescription=compact.match(/^[A-HJ-NPR-Z0-9]{17}\s*;\s*((?:19|20)\d{2}\s+[^;]+)\s*;/i)?.[1]||'';
 const modelText=flat(model);
 const distinctive=flat(alternateDescription).replace(/^(?:19|20)\d{2}\s+/,'').split(/\W+/).filter(w=>w.length>3);
 const conflict=alternateDescription&&distinctive.length&&!distinctive.some(w=>modelText.includes(w)||flat(make).includes(w))?
  'Release header identifies '+[year,make,model].filter(Boolean).join(' ')+', but dispatch comments identify '+alternateDescription+'. Confirm the correct unit.':'';
 const damageAnswer=compact.match(/\bDAMAGES?\s*,?\s*\([^)]*\)\s*([^;?]+?)(?=\s*;|$)/i)?.[1];
 const damage=clean(damageAnswer)||getDamage(compact.split(';').filter(s=>!s.includes('?')).join(';'));
 const notes=text(a,105,py+118,380,cy-2);
 return {client:'NPA',stock:one(a,610,77,780,98),vin:id,year,make,model,
  unitType:unitType([make,model].join(' '))||'other',pickupName:p.name,pickupAddress:p.address,
  pickupContact:one(a,105,py+60,230,py+80),pickupPhone:phone(one(a,268,py+60,380,py+81)),
  alternate:phone(one(a,105,py+81,230,py+95)),deliveryName:d.name,deliveryAddress:d.address,
  deliveryContact:one(a,467,drop.y+60,590,drop.y+81),deliveryPhone:phone(one(a,630,drop.y+60,780,drop.y+81)),
  damage,pickupNotes:notes,comments:rawComments,requirements:/DRIVESHAFT IS DISCONNECTED, PLEASE ALERT NPA/i.test(compact)?'If the driveshaft is disconnected, notify NPA ASAP.':'',
  identificationNote:'',conflict};
}
export function parseRelease(pages){
 if(!pages?.length)throw new Error('This PDF contains no readable text. Enter the release details manually.');
 const first=pages.find(p=>p.items.some(i=>/FLEET LEASE DISPOSAL|NPA DISPATCH REQUEST/i.test(i.text)));
 if(!first)throw new Error('Unrecognized release format. Use manual entry for this release.');
 const heading=first.items.map(x=>x.text).join(' ');
 const result=/NPA DISPATCH REQUEST/i.test(heading)?npa(first):fld(first);
 const missing=['vin','year','make','model','pickupAddress','pickupPhone'].filter(k=>!result[k]);
 return {...result,missing,multiPage:pages.length>1};
}
export async function readPdfPages(pdfjs,file,options={}){
 const bytes=new Uint8Array(await file.arrayBuffer());
 const loading=pdfjs.getDocument({data:bytes,isEvalSupported:false,useWasm:false,disableFontFace:true,...options});
 try{
  const doc=await loading.promise,pages=[];
  if(doc.numPages>20)throw new Error('Release has more than 20 pages; use manual entry.');
  for(let n=1;n<=doc.numPages;n++){
   const p=await doc.getPage(n),vp=p.getViewport({scale:1}),tc=await p.getTextContent();
   pages.push({width:vp.width,height:vp.height,items:tc.items.filter(i=>i.str?.trim()).map(i=>({text:i.str,x:i.transform[4],y:vp.height-i.transform[5]}))});
  }
  return pages;
 }finally{await loading.destroy();}
}
