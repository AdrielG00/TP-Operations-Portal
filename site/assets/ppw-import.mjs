import {parsePpw,textWords,ocrWords,buildNative} from './ppw-parser.mjs';
const e=id=>document.getElementById(id),dept=e('ers-move')?'ers':'specialty';
const host=dept==='ers'?e('ers-vcr'):e('sq-intake')?.querySelector('.sq-panel');
const base=new URL('./ppw-vendor/',import.meta.url),url=p=>new URL(p,base).href;
const fields=[
 ['move','Move number'],['unit','Year / make / model'],['vin','VIN'],
 ['serviceType','Service type',[['','Select'],['tow','Tow'],['split-tow','Split tow']]],
 ['vehicleType','Vehicle type',[['','Select'],['ld','LD'],['md','MD'],['hd','HD'],['md-rv','MD Motorhome'],['hd-rv','HD Motorhome'],['diesel-pusher-rv','Diesel Pusher'],['travel-trailer','Travel Trailer'],['tractor','Tractor'],['semi-trailer','Semi Trailer'],['semi-combination','Semi Combination']]],
 ...(dept==='ers'?[['scene','Scene type',[['','Select'],['roadside','Roadside'],['residence','Residence'],['accident','Accident scene'],['storage','Storage lot'],['ditch','Ditch / off-road']]]]:[]),
 ['pickupCity','Pickup city / state'],['pickupZip','Pickup ZIP'],['dropoffCity','Delivery city / state'],['dropoffZip','Delivery ZIP'],['length','Length (ft)'],['height','Height (ft)']
];
let panel,latest=null,pending=null,working=false,ocrLibrary;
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
function makeField([key,label,options]){
 const wrap=document.createElement('label');wrap.textContent=label;
 const input=document.createElement(options?'select':'input');input.dataset.field=key;input.autocomplete='off';
 if(options)for(const [value,title] of options){const o=document.createElement('option');o.value=value;o.textContent=title;input.append(o);}
 else {input.type='text';input.maxLength=key==='vin'?17:key.endsWith('Zip')?5:160;if(key.endsWith('Zip'))input.inputMode='numeric';}
 wrap.append(input);return wrap;
}
function showReview(data,method){
 pending=data;
 for(const [key] of fields)panel.querySelector('[data-field="'+key+'"]').value=data[key]||'';
 const warnings=[...(data.warnings||[])];if(data.department&&data.department!==(dept==='ers'?'ERS':'SPECIALTY')&&!(dept==='specialty'&&data.department==='SPC'))warnings.push('Paperwork department differs from this dashboard. Confirm you are in the correct workspace.');
 list(panel.querySelector('[data-warnings]'),warnings);
 const reference=[['Printed service',data.service],['Equipment',data.equipment],['Asset number',data.truck],['Reported disablement',data.reported],['Wheels',data.wheels],['Fuel',data.fuel],['Key location (not verified)',data.keys]].filter(([,v])=>v).map(([k,v])=>k+': '+v);
 list(panel.querySelector('[data-reference]'),reference);
 panel.querySelector('[data-review]').hidden=false;panel.querySelector('[data-confirm]').checked=false;
 status(method+' – review extracted values against the original, then start the move.');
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
  return [parsePpw(ocrWords(result.data,crop.width,crop.height,top,canvas.height)),'Scan read'];
 } finally {if(worker)await worker.terminate().catch(()=>{});if(canvas)canvas.width=0;if(crop)crop.width=0;await loading.destroy().catch(()=>{});}
}
function setBusy(value){working=value;for(const x of panel.querySelectorAll('[data-file],[data-apply],[data-cancel]'))x.disabled=value;}
function clearReview(){pending=null;panel.querySelector('[data-review]').hidden=true;panel.querySelector('[data-file]').value='';}
function getDrafts(){const raw=localStorage.getItem('tp.portal.saved-moves.v1.'+dept);if(raw===null)return [];const records=JSON.parse(raw);if(!Array.isArray(records)||records.some(x=>!x||x.version!==1||typeof x.id!=='string'||!x.snapshot))throw Error('Saved drafts cannot be read safely. No move was changed.');return records;}
function validate(data){
 if(!/^\d{5,}$/.test(data.move))throw Error('Enter a valid service order number.');
 if(data.vin&&!/^[A-HJ-NPR-Z0-9]{17}$/i.test(data.vin))throw Error('Correct the VIN or leave it blank for manual verification.');
 for(const key of ['pickupZip','dropoffZip'])if(data[key]&&!/^\d{5}$/.test(data[key]))throw Error('ZIP codes must be five digits or blank.');
 for(const key of ['length','height'])if(data[key]&&(!/^\d+(?:\.\d+)?$/.test(data[key])||Number(data[key])<=0))throw Error('Dimensions must be positive numbers or blank.');
}
async function apply(){
 if(working||!pending)return;
 if(!panel.querySelector('[data-confirm]').checked){status('Confirm that you reviewed the extracted values first.');return;}
 const data={...pending};for(const [key] of fields)data[key]=panel.querySelector('[data-field="'+key+'"]').value.trim();data.vin=data.vin.toUpperCase();
 try{
  validate(data);
  if(!window.TPSavedNative?.restore||!window.TPSavedMoves)throw Error('Intake is still loading. Try again.');
  const move=e(dept==='ers'?'ers-move':'tp-save-number'),reset=e(dept==='ers'?'ers-reset':'sq-intake-new');
  if(!move||!reset)throw Error('Original intake controls not found. Nothing was changed.');
  if(move.value.trim()===data.move)throw Error('This move is already open. Continue it without replacing its existing answers.');
  if(getDrafts().some(x=>x.id===data.move))throw Error('This move already has a saved draft. Open it from Saved moves rather than replacing it.');
  if(!confirm(move.value.trim()?'Save the current draft and start move '+data.move+'?':'Start move '+data.move+'? Any unsaved intake entries will be cleared.'))return;
  setBusy(true);
  let resetDone=false;const event='tp-'+dept+'-reset',ack=()=>{resetDone=true;};
  window.addEventListener(event,ack,{once:true});reset.click();window.removeEventListener(event,ack);
  if(!resetDone)throw Error('The current draft could not be saved/reset. No new move was started.');
  const native=buildNative(data,dept);
  await Promise.race([window.TPSavedNative.restore(native),new Promise((_,reject)=>setTimeout(()=>reject(Error('VCR restore timed out. Reload and retry.')),7000))]);
  // Allow existing reset handlers to finish before restoring each location.
  await new Promise(resolve=>setTimeout(resolve,0));
  window.dispatchEvent(new Event('tp-zip-restored'));
  const ids=dept==='ers'?['ers-pickup','ers-dropoff']:['sq-guide-pickup','sq-guide-dropoff'];
  for(const [i,id] of ids.entries()){const city=e(id),zip=e(id+'-zip'),prefix=i?'dropoff':'pickup';city.value=[data[prefix+'City'],data[prefix+'Zip']].filter(Boolean).join(' ');zip.value=data[prefix+'Zip'];city.dispatchEvent(new Event('input',{bubbles:true}));}
  move.value=data.move;move.dispatchEvent(new Event('input',{bubbles:true}));
  clearReview();status('Move '+data.move+' started. Complete the flagged VCR information in the existing form.');window.TPGuided?.show(0);
 }catch(error){status(error.message);}finally{setBusy(false);}
}
if(host){
 panel=document.createElement('section');panel.className='tp-ppw';panel.setAttribute('aria-label','Transit Pros paperwork import');
 panel.innerHTML='<h3>Import Transit Pros PPW</h3><p>Upload the service order to prefill intake and VCR. The PDF is processed in this browser; review the values before starting the move.</p><label class="ppw-upload">Service order PDF <input data-file type="file" accept="application/pdf,.pdf"></label><p data-status role="status" aria-live="polite"></p><div data-review hidden><h4>Review extracted information</h4><ul data-warnings class="ppw-warnings"></ul><div data-fields class="ppw-grid"></div><h4>Paperwork reference (not verified answers)</h4><ul data-reference></ul><label class="ppw-confirm"><input type="checkbox" data-confirm> I reviewed the extracted data against the paperwork.</label><div class="ppw-actions"><button type="button" data-apply>Start move from paperwork</button><button type="button" data-cancel>Cancel import</button></div></div><div data-missing hidden><h4>Missing VCR information</h4><p data-vcr-state aria-live="polite"></p><div class="ppw-grid"><div><strong>Needed for pricing</strong><ul data-pricing></ul></div><div><strong>Needed for verification</strong><ul data-verify></ul></div></div><div data-open-prompts hidden><strong>Unanswered visible prompts — verify as applicable</strong><ul></ul></div></div>';
 host.querySelector('h2')?.after(panel);
 fields.forEach(f=>panel.querySelector('[data-fields]').append(makeField(f)));
 window.addEventListener('tp-'+dept+'-unit',ev=>{latest=ev.detail;missing();});
 window.addEventListener('tp-'+dept+'-reset',()=>{latest=null;missing();if(!working){clearReview();status('');}});
 window.addEventListener('tp-unit-kind-change',()=>{latest=null;missing();});
 window.addEventListener('tp-workflow-stage',()=>requestAnimationFrame(missing));
 panel.querySelector('[data-file]').addEventListener('change',async ev=>{
  if(working)return;const file=ev.target.files?.[0];if(!file)return;
  clearReview();setBusy(true);status('Opening paperwork…');try{const [data,method]=await extract(file);showReview(data,method);}catch(err){status('Unable to extract: '+err.message+' You can still use the existing manual intake.');}finally{setBusy(false);}
 });
 panel.querySelector('[data-apply]').addEventListener('click',apply);
 panel.querySelector('[data-cancel]').addEventListener('click',()=>{clearReview();status('Import cancelled. Existing move not changed.');});
}
