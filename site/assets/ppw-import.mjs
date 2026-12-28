import {parsePpw,textWords,ocrWords,buildNative} from './ppw-parser.mjs';
const e=id=>document.getElementById(id),dept=e('ers-move')?'ers':'specialty';
const host=dept==='ers'?e('ers-vcr'):e('sq-intake')?.querySelector('.sq-panel');
const base=new URL('./ppw-vendor/',import.meta.url),url=p=>new URL(p,base).href;
let panel,latest=null,working=false,ocrLibrary;
function status(message){panel.querySelector('[data-status]').textContent=message;}
function list(target,values){target.replaceChildren();for(const value of values){const li=document.createElement('li');li.textContent=value;target.append(li);}}
function missing(){
 const pricing=latest?.missingPricing,verify=latest?.missingVerification;
 const box=panel.querySelector('[data-missing]');box.hidden=!latest||!Array.isArray(pricing)||!Array.isArray(verify);
 if(box.hidden)return;
 list(box.querySelector('[data-pricing]'),pricing.length?pricing:['None flagged']);
 list(box.querySelector('[data-verify]'),verify.length?verify:['None flagged']);
 const nativeRoot=e(dept==='ers'?'ers-vcr-root':'specialty-unit-root');
 const prompts=[];
 if(nativeRoot){
  // Include only currently rendered unanswered VCR prompts, not questions hidden by the unit type or branch.
  for(const label of nativeRoot.querySelectorAll('label[for]')){
   const input=e(label.htmlFor);
   if(!input||!nativeRoot.contains(input)||input.disabled||input.readOnly||!input.getClientRects().length)continue;
   if(!['INPUT','SELECT','TEXTAREA'].includes(input.tagName)||['checkbox','radio','button','hidden','file','submit'].includes(input.type))continue;
   if(!String(input.value||'').trim()||input.value==='Unknown'){
    const title=label.textContent.trim();if(title&&!prompts.includes(title))prompts.push(title);
   }
  }
 }
 const visible=box.querySelector('[data-open-prompts]');visible.hidden=!prompts.length;
 list(visible.querySelector('ul'),prompts);
 box.querySelector('[data-vcr-state]').textContent=latest.valid?'VCR complete per existing rules': 'VCR not complete — collect applicable information below.';
}
async function loadOcr(){
 if(window.Tesseract?.createWorker)return window.Tesseract;
 if(!ocrLibrary)ocrLibrary=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url('ocr/tesseract.min.js');s.onload=()=>resolve(window.Tesseract);s.onerror=()=>reject(Error('OCR library failed to load.'));document.head.append(s);}).catch(err=>{ocrLibrary=null;throw err;});
 return ocrLibrary;
}
async function extract(file){
 if(!file||!/\.pdf$/i.test(file.name))throw Error('Choose a PDF service order.');
 if(file.size>25*1024*1024)throw Error('PDF exceeds the 25 MB limit.');
 const pdfjs=await import(url('pdfjs/pdf.mjs'));pdfjs.GlobalWorkerOptions.workerSrc=url('pdfjs/pdf.worker.mjs');
 const loading=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useWasm:false,disableFontFace:true,standardFontDataUrl:url('pdfjs/standard_fonts/'),cMapUrl:url('pdfjs/cmaps/'),cMapPacked:true});
 let worker,canvas,crop;
 try {
  const pdf=await loading.promise,page=await pdf.getPage(1),v=page.getViewport({scale:1});
  const content=await page.getTextContent();
  try{const d=parsePpw(textWords(content,v.width,v.height));if(d.unit&&d.vin&&d.pickupZip&&d.dropoffZip)return [d,'PDF text read'];}catch{}
  status('Reading scanned paperwork with local OCR…');
  const t=await loadOcr(),view=page.getViewport({scale:Math.min(2.8,2200/v.width)});
  canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
  await page.render({canvas,canvasContext:canvas.getContext('2d'),viewport:view}).promise;
  const top=Math.floor(canvas.height*.08),bottom=Math.ceil(canvas.height*.94);
  crop=document.createElement('canvas');crop.width=canvas.width;crop.height=bottom-top;crop.getContext('2d').drawImage(canvas,0,top,canvas.width,crop.height,0,0,crop.width,crop.height);
  worker=await t.createWorker('eng',1,{workerPath:url('ocr/worker.min.js'),corePath:url('ocr/tesseract-core-lstm.js'),langPath:url('ocr/lang/'),workerBlobURL:false,cacheMethod:'none',logger:m=>{if(m.status==='recognizing text')status('Reading scanned paperwork… '+Math.round(m.progress*100)+'%');}});
  await worker.setParameters({tessedit_pageseg_mode:'11'});
  const result=await worker.recognize(crop,{}, {blocks:true});
  const words=ocrWords(result.data,crop.width,crop.height,top,canvas.height);
  const data=parsePpw(words);
  if(!data.vin){
   // Read the value immediately to the right of the VIN label as a single line.
   const marker=words.find(w=>/^VIN:?$/i.test(w.text.trim())&&w.x<.285&&w.y>.3);
   if(marker){
    status('Checking VIN on paperwork…');
    const x=Math.floor(canvas.width*.285),y=Math.max(0,Math.floor(canvas.height*(marker.y-.012)));
    const w=Math.floor(canvas.width*.21),h=Math.ceil(canvas.height*.024);
    const line=document.createElement('canvas');line.width=w*3;line.height=h*3;
    const ctx=line.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,line.width,line.height);
    ctx.drawImage(canvas,x,y,w,h,0,0,line.width,line.height);
    try{
     await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'});
     const r=await worker.recognize(line);
     const candidate=String(r.data.text||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
     if(/^[A-HJ-NPR-Z0-9]{17}$/.test(candidate)){
      data.vin=candidate;
      data.warnings=data.warnings.filter(w=>!w.startsWith('VIN is missing'));
      data.warnings.push('VIN recovered by targeted scan. Verify against the paperwork.');
     }
    }finally{line.width=0;}
   }
  }
  return [data,'Scan read'];
 } finally {if(worker)await worker.terminate().catch(()=>{});if(canvas)canvas.width=0;if(crop)crop.width=0;await loading.destroy().catch(()=>{});}
}
function setBusy(value){working=value;panel.querySelector('[data-file]').disabled=value;}
function getDrafts(){const raw=localStorage.getItem('tp.portal.saved-moves.v1.'+dept);if(raw===null)return [];const records=JSON.parse(raw);if(!Array.isArray(records)||records.some(x=>!x||x.version!==1||typeof x.id!=='string'||!x.snapshot))throw Error('Saved drafts cannot be read safely. No move was changed.');return records;}
function validate(data){
 if(!/^\d{5,}$/.test(data.move))throw Error('Enter a valid service order number.');
 if(data.vin&&!/^[A-HJ-NPR-Z0-9]{17}$/i.test(data.vin))throw Error('Correct the VIN or leave it blank for manual verification.');
 for(const key of ['pickupZip','dropoffZip'])if(data[key]&&!/^\d{5}$/.test(data[key]))throw Error('ZIP codes must be five digits or blank.');
 for(const key of ['length','height'])if(data[key]&&(!/^\d+(?:\.\d+)?$/.test(data[key])||Number(data[key])<=0))throw Error('Dimensions must be positive numbers or blank.');
}
async function apply(data,method){
 for(const key of ['length','height'])if(data[key]!==''&&Number(data[key])===0)data[key]='';
 validate(data);
 if(!window.TPSavedNative?.restore||!window.TPSavedMoves)throw Error('Intake is still loading. Try again.');
 const move=e(dept==='ers'?'ers-move':'tp-save-number'),reset=e(dept==='ers'?'ers-reset':'sq-intake-new');
 if(!move||!reset)throw Error('Original intake controls not found. Nothing was changed.');
 const prior=window.TPSavedNative.read();
 const locations=dept==='ers'?['ers-pickup','ers-dropoff']:['sq-guide-pickup','sq-guide-dropoff'];
 const same=move.value.trim()===data.move;
 const blank=!move.value.trim();
 const partial=Object.keys(prior).some(k=>typeof prior[k]==='string'&&prior[k]&&k!=='tpDepartment')||locations.some(id=>e(id).value||e(id+'-zip').value);
 if(!same&&getDrafts().some(x=>x.id===data.move))throw Error('Open this saved move before merging its paperwork.');
 const merge=same||blank&&partial;
 if(merge){
  if(e('tp-unit-kind').value==='boat')throw Error('Finish the boat move before importing vehicle paperwork.');
  if(!confirm('Merge paperwork for '+data.move+' into the current move? Only continue if this is the same unit. Entered values will be kept.'))return;
 }else{
  if(!blank&&!confirm('Save current draft and import move '+data.move+'?'))return;
  let done=false;const event='tp-'+dept+'-reset',ack=()=>{done=true;};
  window.addEventListener(event,ack,{once:true});reset.click();window.removeEventListener(event,ack);
  if(!done)throw Error('The current draft could not be saved. Nothing imported.');
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 const incoming=buildNative(data,dept),native=merge?{...prior}:{};const conflicts=[];
 for(const [key,value] of Object.entries(incoming)){
  if(key==='tpVinManual')continue;
  if(merge&&String(prior[key]??'').trim()){
    if(String(prior[key]).toLowerCase()!==String(value).toLowerCase())conflicts.push(key+' differs. Kept '+prior[key]+' (paperwork '+value+').');
  }else native[key]=value;
 }
 native.tpVinManual={...prior.tpVinManual,...incoming.tpVinManual};
 if(!merge)native.tpVinManual=incoming.tpVinManual;
 if(merge){native.ersReview='';native.towConfirmed=false;}
 await window.TPSavedNative.restore(native);
 const actual=window.TPSavedNative.read();
 for(const k of Object.keys(incoming))if(typeof native[k]==='string'&&native[k]&&actual[k]!==native[k])conflicts.push('Verify '+k+' against paperwork.');
 window.dispatchEvent(new Event('tp-zip-restored'));
 for(const [i,id] of locations.entries()){
  const city=e(id),zip=e(id+'-zip'),prefix=i?'dropoff':'pickup';
  if(merge&&(city.value||zip.value)){
   if(data[prefix+'Zip']&&zip.value!==data[prefix+'Zip']||data[prefix+'City']&&!city.value.toLowerCase().includes(data[prefix+'City'].toLowerCase()))conflicts.push('Verify '+prefix+' location. Kept manual entry.');
   continue;
  }
  city.value=[data[prefix+'City'],data[prefix+'Zip']].filter(Boolean).join(' ');zip.value=data[prefix+'Zip'];city.dispatchEvent(new Event('input',{bubbles:true}));
 }
 move.value=data.move;move.dispatchEvent(new Event('input',{bubbles:true}));
 const warnings=[...conflicts,...(data.warnings||[])];
 if(data.department&&data.department!==(dept==='ers'?'ERS':'SPECIALTY')&&!(dept==='specialty'&&data.department==='SPC'))warnings.push('Paperwork department differs from this dashboard. Confirm the correct workspace.');
 list(panel.querySelector('[data-warnings]'),warnings);
 status(method+' — move '+data.move+' populated in the actual Intake & VCR. Review the filled fields and complete the missing information.');
 window.TPGuided?.show(0);requestAnimationFrame(missing);
}
if(host){
 panel=document.createElement('section');panel.className='tp-ppw';panel.setAttribute('aria-label','Transit Pros paperwork import');
 panel.innerHTML='<h3>Import Transit Pros PPW</h3><p>Upload the service order to fill the existing intake and VCR fields automatically.</p><label class="ppw-upload">Service order PDF <input data-file type="file" accept="application/pdf,.pdf"></label><p data-status role="status" aria-live="polite"></p><ul data-warnings class="ppw-warnings"></ul><div data-missing hidden><h4>Missing VCR information</h4><p data-vcr-state aria-live="polite"></p><div class="ppw-grid"><div><strong>Needed for pricing</strong><ul data-pricing></ul></div><div><strong>Needed for verification</strong><ul data-verify></ul></div></div><div data-open-prompts hidden><strong>Unanswered visible prompts — verify as applicable</strong><ul></ul></div></div>';
 host.querySelector('h2')?.after(panel);
 window.addEventListener('tp-'+dept+'-unit',ev=>{latest=ev.detail;missing();});
 window.addEventListener('tp-'+dept+'-reset',()=>{latest=null;missing();if(!working){panel.querySelector('[data-file]').value='';list(panel.querySelector('[data-warnings]'),[]);status('');}});
 window.addEventListener('tp-unit-kind-change',()=>{latest=null;missing();});
 window.addEventListener('tp-workflow-stage',()=>requestAnimationFrame(missing));
 panel.querySelector('[data-file]').addEventListener('change',async ev=>{
  if(working)return;const file=ev.target.files?.[0];if(!file)return;
  list(panel.querySelector('[data-warnings]'),[]);setBusy(true);status('Opening paperwork…');
  try{const [data,method]=await extract(file);await apply(data,method);}
  catch(err){status('Unable to complete import: '+err.message+' The existing intake remains available.');}
  finally{panel.querySelector('[data-file]').value='';setBusy(false);}
 });
}
