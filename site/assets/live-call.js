// Only loaded by the two live workspaces. Accident Response has its own entry point.
document.addEventListener('DOMContentLoaded', () => {
  let liveUnit=null;
  if (location.hash === '#tp-accident' || !window.TPGuided) return;
  const $ = selector => document.querySelector(selector);
  const ers = !!$('#ers-vcr');
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = 'assets/live-call.css?v=9';
  document.head.append(style);
  const menu = document.createElement('button');
  menu.type = 'button';
  menu.textContent = '☰  Tools';
  menu.setAttribute('aria-controls','call-tools');
  const sidebar = $('.tp-sidebar');
  sidebar.id = 'call-tools';
  function toggle(open) {
    sidebar.hidden = !open;
    menu.setAttribute('aria-expanded',String(open));
  }
  $('.tp-topbar').prepend(menu);
  const desktop = matchMedia('(min-width: 1050px)');
  function layout() {
    document.body.classList.toggle('regular-call',desktop.matches);
    menu.hidden = desktop.matches;
    toggle(desktop.matches);
  }
  desktop.addEventListener('change',layout);
  layout();
  menu.onclick = () => toggle(sidebar.hidden);
  document.addEventListener('keydown', ev => {
    if (!desktop.matches && ev.key === 'Escape' && !sidebar.hidden) { toggle(false); menu.focus(); }
  });
  document.addEventListener('click', ev => {
    if (!desktop.matches && !menu.contains(ev.target)) toggle(false);
  });
  $('.tp-hero h1').textContent = (ers ? 'ERS' : 'Specialty') + ' · Live move';
  const instructions = $('.tp-hero p');
  const help = document.createElement('details');
  help.innerHTML = '<summary>Workflow guide</summary>';
  help.append(instructions);
  $('.tp-hero').append(help);
  const missing = $('[data-missing]');
  if (missing) {
    const fold = document.createElement('details');
    fold.innerHTML = '<summary>Review missing VCR information</summary>';
    missing.before(fold);
    fold.append(missing);
    fold.addEventListener('toggle',()=>{if(fold.open){collapsed.clear();organize();}});
    const sync = () => { fold.hidden = missing.hidden; };
    new MutationObserver(sync).observe(missing,{attributes:true,attributeFilter:['hidden']});
    sync();
  }

  // Keep original labels intact for the paperwork importer and existing field checks.
  const questions = {
    tractorFrontAxleRolling:'Can the tractor’s front wheels roll?',
    tractorRearAxleRolling:'Can the tractor’s rear wheels roll?',
    trailerAxlesRolling:'Can all of the trailer axles roll?',
    tractorWindFairing:'Does it have a wind fairing? Include it in the height.',
    trailerCanChainAxle:'Has the vendor confirmed an axle plan for this empty trailer?',
    brakesLocked:'Are any brakes locked up?',
    airSuspension:'Does the unit have air suspension?',
    airBrakes:'Does it have air brakes?',
    trailerLoaded:'Is the trailer carrying anything?',
    hitchType:'What kind of hitch does it have?',
    height:'How tall is the unit at its highest point?',
    motorhomeSlidesIn:'Are all the slide-outs retracted?',
    trailerSlidesIn:'Are the slide-outs all the way in?',
    spareTireAvailable:'Do you have a usable spare?',
    numberOfAxles:'How many axles does it have?',
    vin:'Do you have the VIN handy?',
    unitDescription:'What year, make and model is the unit?',
    sceneType:'Where is the unit right now?',
    'ers-disablement-description':'What happened? Is there any damage we should know about?',
    length:'How long is the unit?',
    canRollInNeutral:'Verify separately when required by the towing procedure.'
  };
  const native = $(ers?'#ers-vcr-root':'#specialty-unit-root');
  function heightSearch() {
    const value = id => document.getElementById(id)?.value.trim() || '';
    for (const [id, lengthId, kind] of [
      ['height','length',''], ['tractorHeight','tractorLength','tractor'],
      ['trailerHeight','trailerLength','trailer'], ['tp-boat-vcr-height','tp-boat-vcr-length','boat']
    ]) {
      const field = document.getElementById(id);
      if (!field) continue;
      let button = field.parentElement.querySelector('.google-height');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'google-height';
        button.textContent = 'Google height';
        field.before(button);
      }
      const boat = kind === 'boat';
      const model = value(boat ? 'tp-boat-vcr-description' : 'unitDescription');
      const vin = boat ? '' : value('vin');
      const length = value(lengthId);
      const size = /^\d+(\.\d+)?$/.test(length) ? length+' ft' : length;
      const query = [model,kind,vin,size,'overall height specifications'].filter(Boolean).join(' ');
      if (button.disabled !== !(model || vin || size)) button.disabled = !(model || vin || size);
      button.title = button.disabled ? 'Enter a description, VIN or length first' : 'Search Google in a new tab: '+query;
      button.onclick = () => {
        const url = new URL('https://www.google.com/search');
        url.searchParams.set('q',query);
        window.open(url.href,'_blank','noopener,noreferrer');
      };
    }
  }
  // Present the existing controlled inputs in call order. Leave React ownership intact.
  const sections = [
    ['Vehicle & service',['vin','unitDescription','serviceType','vehicleType','motorhomeClass']],
    ['Problem & towability',['ers-damage-gate','ers-service-details']],
    ['Vehicle condition',[]],
    ['Dimensions & load',['length','height','trailerLoaded','trailerWeight']],
    ['Mileage',['miles']]
  ];
  const put = (node,text) => { if (node.textContent !== text) node.textContent = text; };
  const collapsed = new Set();
  const short = field => {
    if (!field?.value || field.type==='checkbox') return '';
    return field.tagName==='SELECT' ? field.selectedOptions[0]?.text || '' : field.value.trim();
  };
  function organize() {
    const grid = native.querySelector('.verification-panel > .field-grid');
    if (!grid) return;
    const parts = sections.map(()=>[]);
    for (const group of grid.children) {
      if(group.classList.contains('flow-title') || group.classList.contains('condition-derived') || (ers&&group.querySelector('#sceneType'))) continue;
      const input = group.querySelector('input, select, textarea');
      let i = sections.findIndex(([,ids])=>ids.includes(input?.id));
      if (i<0) i = input ? 2 : 0;
      parts[i].push(group);
      group.style.order = 10*i+1;
      group.classList.toggle('folded-field', collapsed.has(i));
    }
    sections.forEach(([name,ids],i)=>{
      let title=grid.querySelector('[data-flow="'+i+'"]');
      if (!parts[i].length) {title?.remove();collapsed.delete(i);return;}
      if (!title) {
        title=document.createElement('button');
        title.type='button';
        title.className='flow-title';
        title.dataset.flow=i;
        title.style.order=10*i;
        title.innerHTML='<b></b><span></span><small></small>';
        title.querySelector('b').textContent=name;
        title.onclick=()=>{
          if(collapsed.has(i)) collapsed.delete(i); else collapsed.add(i);
          organize();
        };
        grid.append(title);
      }
      const closed=collapsed.has(i);
      title.setAttribute('aria-expanded',String(!closed));
      put(title.querySelector('small'),closed?'Edit  +':'Collapse  −');
      const answers = parts[i].flatMap(group=>[...group.querySelectorAll('input,select')])
        .filter(f=>!f.disabled && f.type!=='hidden' && f.id!=='vin' && short(f))
        .map(f=>{
          const value=short(f);
          if(f.id==='ers-damage-gate')return value;
          if(i===0 || f.id==='sceneType' || f.id==='ers-disablement-description')return value;
          return (f.labels?.[0]?.firstChild?.textContent || f.id || 'Details')+' · '+value;
        });
      if(i===1 && wheelNote())answers.unshift(wheelNote());
      put(title.querySelector('span'),closed ? answers.join(' / ') || 'No details yet' : '');
      title.title=closed?answers.join(' / '):'';
    });
    const desc=$('#ers-disablement-description');
    desc?.closest('label')?.classList.add('issue-first');
    const chosen=desc?.value.split('; ').map(v=>v.trim()) || [];
    for (const btn of grid.querySelectorAll('.call-phrases button'))
      btn.setAttribute('aria-pressed',String(chosen.includes(btn.dataset.phrase)));
  }
  function refreshQuestions() {
    if(ers)syncNativeScene();
    organize();
    showRail();
    syncWheels();
    scriptSync();
    followSync();
    syncAssessment();
    heightSearch();
    for (const label of native.querySelectorAll('label[for]')) {
      const prompt = questions[label.htmlFor];
      if (prompt) label.dataset.ask = prompt;
      else delete label.dataset.ask;
    }
    for (const select of document.querySelectorAll('main select')) {
      if (!native?.contains(select) && !['tp-unit-kind','ers-plan','sq-method','sq-reason','sq-travel-source'].includes(select.id)) continue;
      const options = [...select.options];
      const visible = options.filter(o => o.value && !o.hidden);
      let row = select.nextElementSibling;
      if (!row?.classList.contains('call-choices')) row = null;
      if (!select.id || select.multiple || select.hidden || visible.length < 2 ||
          visible.length > 10 || visible.some(o => o.text.length > 65) ||
          (select.value && select.selectedOptions[0]?.hidden)) {
        row?.remove();
        continue;
      }
      if (!row) {
        row = document.createElement('span');
        row.className = 'call-choices';
        row.setAttribute('role','group');
        row.setAttribute('aria-label',select.labels[0]?.textContent.split(options[0].text)[0].trim() || select.id);
        select.after(row);
      }
      const key = JSON.stringify([select.id,select.disabled,options.map(o=>[o.text,o.value,o.disabled,o.hidden])]);
      if (row.dataset.key !== key) {
        row.dataset.key = key;
        row.replaceChildren();
        for (const option of visible) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = option.text;
          button.value = option.value;
          button.disabled = select.disabled || option.disabled;
          button.onclick = () => {
            if (select.value === button.value && !options.some(o => !o.value && !o.disabled)) return;
            select.value = select.value === button.value ? '' : button.value;
            select.dispatchEvent(new Event('change',{bubbles:true}));
            refreshQuestions();
          };
          row.append(button);
        }
      }
      for (const button of row.children) button.setAttribute('aria-pressed',String(button.value === select.value));
    }
    const description = $('#ers-disablement-description');
    if (description && !description.nextElementSibling?.classList.contains('call-phrases')) {
      const phrases = document.createElement('span');
      phrases.className = 'call-phrases call-presets';
      description.after(phrases);
      for (const phrase of ['Won’t start','Flat tire','Overheating','Mechanical issue','Collision damage','Transmission','Suspension','Electrical','Steering','Brakes','Stuck']) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.phrase = phrase;
        button.textContent = phrase;
        button.onclick = () => {
          if (description.disabled || description.readOnly) return;
          const old = description.value.trim();
          {
            // Use the platform setter so the controlled field receives a real value change.
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
            const list=old.split('; ').map(v=>v.trim()).filter(Boolean);
            setter.call(description,(list.includes(phrase)?list.filter(v=>v!==phrase):[...list,phrase]).join('; '));
            description.dispatchEvent(new Event('input',{bubbles:true}));
          }
          organize();
        };
        phrases.append(button);
      }
    }
    for (const field of document.querySelectorAll('.ers-vendor [data-field="eta"],.ers-vendor [data-field="details"],#sq-p-eta,#sq-b-eta,#sq-p-equipment,#sq-b-equipment')) {
      let bar = field.nextElementSibling;
      if (!bar?.classList.contains('call-presets')) {
        bar = document.createElement('span');
        bar.className = 'call-presets';
        field.after(bar);
      }
      const equipment = ers ? $('#ers-equipment').textContent.trim() : $('#sq-equipment').value.trim();
      const isETA = field.dataset.field === 'eta' || field.id.endsWith('-eta');
      const presets = isETA ? (ers ? ['30','45','60','90','120'] : ['Today','Tomorrow','24–48 hours']) :
        (equipment && equipment !== 'Pending' ? [equipment] : []);
      const key = JSON.stringify([presets,field.disabled]);
      if (bar.dataset.key === key) continue;
      bar.dataset.key = key;
      bar.replaceChildren();
      for (const value of presets) {
        const button = document.createElement('button');
        button.type = 'button';
        button.disabled = field.disabled;
        button.textContent = isETA ? value : 'Vendor confirmed · '+value;
        button.onclick = () => {
          field.value = value;
          field.dispatchEvent(new Event('input',{bubbles:true}));
          field.dispatchEvent(new Event('change',{bubbles:true}));
        };
        bar.append(button);
      }
    }
  }
  // Queue once per render, including draft hydration and dynamically added vendors.
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; refreshQuestions(); refreshDock(); });
  }
  new MutationObserver(schedule).observe($('main'),{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','hidden']});
  for (const event of ['change','input','tp-move-opened','tp-ers-reset','tp-specialty-reset','tp-ers-unit','tp-specialty-unit']) window.addEventListener(event,schedule);
  schedule();

  const panel = document.createElement('section');
  panel.className = 'call-access';
  panel.innerHTML = `
    <h3>Scene details <small>Optional · Skip or return later</small></h3>
    <div id="scene-kind"></div><div id="road-position" hidden></div><div id="storage-release" hidden></div><div id="ditch-position" hidden></div>
    <p id="scene-accident-prompt" hidden>Accident Protocol applies. Review the existing protocol below.</p>
    <div id="residential-details" hidden><div id="res-location"></div></div><div id="ground"></div>
    <div id="ground-other" hidden><label>Describe the surface<input id="ground-description" maxlength="120"></label><div id="other-solid"></div></div>
    <div id="soft" hidden><div id="stuck-state" hidden></div>
      <label>How far is it from solid ground? (ft)
        <input id="feet" form="call-unbound" type="number" inputmode="decimal" step="any" min="0">
      </label>
      <p id="scene-photo-reminder">Request photos of the unit, surrounding terrain and the access path to the front of the unit.</p>
    </div>
    <label id="res-other-row" hidden>Describe property location<input id="res-other-description" maxlength="120"></label>
    <div id="res-driveway" hidden><div id="res-orientation"></div><div id="res-end" hidden></div></div><div id="res-entry" hidden></div>
    <div id="access"></div>
    <div id="blocked" hidden>
      <div id="obstacles"></div>
      <label id="other-obstruction">Describe the other obstruction
        <input id="extra-access" maxlength="240" placeholder="Leave out personal and payment details">
      </label>
    </div>
    <p id="access-preview" aria-live="polite"></p>
    <div class="call-buttons">
      <button type="button" id="copy-vcr-scene">Copy VCR notes</button>
      <button type="button" id="copy-access">Copy scene notes</button>
      <button type="button" id="copy-draft">Copy combined verification notes</button>
      <span role="status"></span>
    </div>`;
  const find = selector => panel.querySelector(selector)||document.querySelector(selector);
  const feet = find('#feet'), extra = find('#extra-access');
  const status = find('[role=status]');
  const groups = {};
  function choices(id, question, options, multiple=false) {
    const container = find('#'+id);
    container.setAttribute('role','group');
    container.setAttribute('aria-label',question);
    const title = document.createElement('strong');
    title.textContent = question;
    container.append(title);
    groups[id] = options.map(option => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option;
      button.setAttribute('aria-pressed','false');
      button.onclick = () => {
        const select = !pressed(button);
        if (!multiple) groups[id].forEach(b => b.setAttribute('aria-pressed','false'));
        button.setAttribute('aria-pressed',String(select));
        if(id==='scene-kind'&&ers){
          const nativeScene=$('#sceneType');
          if(nativeScene){Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(nativeScene,select?sceneCodes[option]:'');nativeScene.dispatchEvent(new Event('change',{bubbles:true}));}
        }
        panel.dispatchEvent(new Event('input',{bubbles:true}));
      };
      container.append(button);
      return button;
    });
  }
  const pressed = b => b.getAttribute('aria-pressed') === 'true';
  const selected = id => groups[id].filter(pressed).map(b => b.textContent);
  const sceneCodes={'Roadside':'roadside','Residence':'residence','Accident Scene':'accident','Storage Lot':'storage','Ditch / Off-Road':'ditch'};
  choices('scene-kind','Where is the unit right now?',Object.keys(sceneCodes));
  choices('road-position','Where is the unit positioned?',['Travel lane','Road shoulder','Parking lot','Blocking traffic','Residential area','Blocking fuel pump','Other']);
  choices('storage-release','Has the unit been released for pickup?',['Yes','No','Unknown']);
  choices('ditch-position','What position is the unit in?',['Upright','On its side','Overturned']);
  choices('other-solid','Is this solid ground?',['Yes','No','Unknown']);
  const scene=()=>ers?(sceneCodes[selected('scene-kind')[0]]||''):'';
  const residential=()=>scene()==='residence';
  const roadsideResidential=()=>scene()==='roadside'&&selected('road-position')[0]==='Residential area';
  const propertyLocation=()=>selected('res-location')[0]||'';
  const driveway=()=>residential()&&propertyLocation()==='Driveway';
  const needsEntry=()=>residential()&&['Side of house','Backyard','Front yard','Other'].includes(propertyLocation());
  const canMove=()=>{
    let state={};try{state=JSON.parse(liveUnit?.fingerprint||'{}')}catch{}
    const operable=state.operable;
    return operable===true||/^(yes|true)$/i.test(String(operable||''));
  };
  const usesGround=()=>residential()&&!!propertyLocation()||roadsideResidential()||scene()==='ditch';
  const usesAccess=()=>['roadside','storage','ditch'].includes(scene())||(residential()&&!!propertyLocation()&&!driveway()&&!canMove());
  function exposedEnd(){
    if(!driveway())return '';
    const orientation=selected('res-orientation')[0];
    return orientation==='Backed in'?'Front':orientation==='Nosed in'?'Rear':orientation==='Sideways'?selected('res-end')[0]||'':'';
  }
  function requiredEnd(){
    const text=String(liveUnit?.logistics||'');
    if(/\bfront[- ]lift tow candidate\b/i.test(text))return 'Front';
    if(/\brear[- ]lift tow candidate\b/i.test(text))return 'Rear';
    return '';
  }
  function potentialWinch(){
    if(!residential()||canMove())return false;
    const end=exposedEnd(),required=requiredEnd();
    return end==='Neither'||(required&&['Front','Rear'].includes(end)&&required!==end)||usesAccess()&&['Limited access','Inaccessible'].includes(selected('access')[0]);
  }
  const winchFlag='Potential winching — if the unit cannot be repositioned under its own power, confirm winching requirements with the vendor.';
  const softGround=()=>usesGround()&&(['Gravel','Grass','Dirt','Mud','Sand'].includes(selected('ground')[0])||(selected('ground')[0]==='Other'&&selected('other-solid')[0]==='No'));
  let previousScene='',sceneVendor=[],sceneInternal=[];
  const setChoice=(id,value)=>groups[id].forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===value)));
  function syncNativeScene(){
    if(!ers)return;
    const n=$('#sceneType');
    if(!n||n.value===scene()){if(find('#access').hidden===usesAccess()||find('#res-end').hidden===(driveway()&&!canMove()&&selected('res-orientation')[0]==='Sideways')){update();window.TPLabor.refresh();}return;}
    setChoice('scene-kind',Object.keys(sceneCodes).find(k=>sceneCodes[k]===n.value)||'');
    update();
    window.TPLabor.refresh();
  }
  window.TPSceneType=()=>scene();
  window.TPSceneVendorNotes=()=>sceneVendor.join(' · ');
  window.TPSceneNotes=()=>sceneInternal.length?'SCENE VERIFICATION\n'+sceneInternal.join('\n'):'';

  choices('res-location','Where is the unit on the property?', ['Driveway','Garage','Side of house','Backyard','Front yard','Street','Other']);
  choices('res-orientation','How is the unit parked?', ['Nosed in','Backed in','Sideways','Unknown']);
  choices('res-end','Which end is accessible for hookup?', ['Front','Rear','Both','Neither','Unknown']);
  choices('res-entry','Will towing equipment enter the property beyond normal driveway or street access?', ['Yes','No','Unknown']);
  const resValue=id=>selected(id)[0]||'';
  const waiver=()=>needsEntry()&&(resValue('res-entry')==='Yes'||(resValue('res-entry')!=='No'&&['Grass','Dirt','Mud'].includes(resValue('ground'))&&resValue('access')==='Accessible'));
  const waiverText='Property Liability Waiver Required — submit property damage liability waiver to customer prior to service.';
  function residentialNotes(){
    if(!residential())return [];
    const loc=propertyLocation(),orientation=resValue('res-orientation'),end=exposedEnd();
    return [loc&&'Residential location: '+loc+(loc==='Other'&&val('res-other-description')?' — '+val('res-other-description'):''),
      driveway()&&orientation&&'Orientation: '+orientation,
      driveway()&&end&&end!=='Unknown'&&(orientation==='Sideways'?'Reported accessible end: ':'Apparent exposed end: ')+end].filter(Boolean);
  }
  choices('ground','What surface is the unit sitting on?', ['Concrete','Pavement','Gravel','Grass','Dirt','Mud','Sand','Other']);
  choices('stuck-state','Is it parked or physically stuck?', ['Parked','Stuck','Unknown']);

  choices('access','Is the unit accessible for us to pull up to it with a wrecker, or are there any obstructions?', ['Accessible','Limited access','Inaccessible','Unknown']);
  choices('obstacles','What might get in the way?', ['Low clearance','Narrow access','Parked vehicles','Gate or barrier','Insufficient maneuvering room','Other'],true);

  const rolling=document.createElement('section');
  rolling.id='rolling-check';
  rolling.innerHTML='<div id="blocked-wheels"></div><div id="wheel-reasons" hidden></div>';
  panel.append(rolling);
  choices('blocked-wheels','Is there anything physically preventing the wheels from rolling, such as locked brakes, a seized axle or damaged wheels?', ['Yes','No','Unknown']);
  choices('wheel-reasons','What’s preventing them from rolling? Select all that apply.', ['Locked brakes','Seized axle','Damaged wheel','Missing wheel','Suspension damage','Other'],true);
  rolling.remove();
  const answer=()=>selected('blocked-wheels')[0];
  const causes=()=>selected('wheel-reasons');
  function wheelNote(){
    if(!answer() || $('#tp-unit-kind').value!=='standard' || !$('#ers-damage-gate'))return '';
    return 'Physical rolling restriction: '+answer()+(causes().length?' — '+causes().join(', '):'');
  }
  function syncWheels(){
    const gate=$('#ers-damage-gate');
    if(gate && rolling.parentNode!==gate.parentNode)gate.parentNode.prepend(rolling);
    if(!gate)rolling.remove();
    const yes=answer()==='Yes';
    if(rolling.lastElementChild.hidden===yes)rolling.lastElementChild.hidden=!yes;
    if(!yes)groups['wheel-reasons'].forEach(b=>b.setAttribute('aria-pressed','false'));
  }
  function wheelFlag(){
    if(!wheelNote() || answer()==='No')return '';
    if(answer()==='Unknown')return 'Confirm wheel movement on callback';
    if($('#ers-damage-gate').value==='no')return 'Review towability — rolling restriction reported';
    return causes().length?'Review rolling restriction: '+causes().join(', '):'Confirm what prevents rolling';
  }
  const follow=document.createElement('div');
  follow.id='call-follow';
  const fields9={};
  function followup(id,question,values,when,many=false){
    const row=document.createElement('div');
    row.id='v9-'+id;panel.append(row);
    choices(row.id,question,values,many);
    follow.append(row);
    fields9[id]={row,when,question};
  }
  const val=id=>$('#'+id)?.value||'';
  const picked=id=>selected('v9-'+id);
  const has=(id,v)=>picked(id).includes(v);
  const rv=()=>['md-rv','hd-rv','diesel-pusher-rv'].includes(val('vehicleType'));
  const trailer=()=>val('vehicleType')==='travel-trailer';
  const semi=()=>['semi-trailer','semi-combination'].includes(val('vehicleType'));
  const issue=re=>re.test([val('ers-disablement-description'),...causes()].join(' '));
  const yesNo=['Yes','No','Unknown'];
  followup('suspension','Which end is affected?',['Front','Rear','Both','Unknown'],()=>issue(/suspension/i));
  followup('resting','Is the unit resting on its tires?',yesNo,()=>issue(/suspension/i));
  followup('tire','What happened to the tire?',['Flat','Shredded','Missing'],()=>issue(/flat tire|tire damage|blowout/i));
  followup('position','Which positions are affected?',['Driver front','Passenger front','Driver rear','Passenger rear','Multiple'],()=>issue(/wheel|flat tire|tire damage|blowout/i),true);
  followup('spare','Is a usable spare available?',yesNo,()=>has('tire','Flat')&&(ers||!$('#spareTireAvailable')));
  followup('brake','Which brakes does it use?',['Air','Hydraulic','Unknown'],()=>!$('#airBrakes')&&issue(/brakes/i));
  followup('power','Does the unit have power?',yesNo,()=>val('airBrakes')==='Yes'||has('brake','Air'));
  followup('air','Are the air bags deflated?',yesNo,()=>val('airSuspension')==='Yes');
  followup('tag','Does it have a tag axle?',yesNo,rv);
  followup('diesel','Is it diesel-powered?',yesNo,()=>rv()&&val('vehicleType')!=='diesel-pusher-rv');
  followup('engine','Where is the diesel engine?',['Front','Rear','Unknown'],()=>rv()&&(has('diesel','Yes')||val('vehicleType')==='diesel-pusher-rv'));
  followup('attached','Is another asset attached?',yesNo,rv);
  followup('jacks','Are any leveling jacks extended or damaged?',yesNo,()=>rv()||trailer());
  followup('lights','Do the trailer lights work?',yesNo,trailer);
  followup('trailerbrake','Do the trailer brakes work?',yesNo,trailer);
  followup('cargo','What is inside the trailer?',['Empty','Personal items','Cargo','Another vehicle','Unknown'],trailer);
  followup('body','What kind of trailer is it?',['Dry van','Reefer','Flatbed','Tanker','Dump','Lowboy','Other'],semi);
  followup('keys','Are keys available?',yesNo,()=>!ers);
  const titles={suspension:'Suspension',resting:'Resting on tires',tire:'Tire condition',position:'Affected positions',spare:'Spare available',brake:'Brake type',power:'Power available',air:'Air bags deflated',tag:'Tag axle',diesel:'Diesel',engine:'Engine',attached:'Attached asset',jacks:'Jack issue',lights:'Trailer lights',trailerbrake:'Trailer brakes',cargo:'Trailer contents',body:'Trailer type',keys:'Keys available'};
  const detailNotes=()=>Object.keys(fields9).filter(k=>!fields9[k].row.hidden&&picked(k).length&&(!ers||(!['diesel','engine'].includes(k)&&(!['tag','attached','jacks'].includes(k)||has(k,'Yes'))))).map(k=>titles[k]+': '+picked(k).join(', ')).join(' · ');
  function followSync(){
    const gate=$('#ers-damage-gate');
    if(gate&&follow.parentNode!==gate.parentNode)gate.parentNode.append(follow);
    if(!gate)follow.remove();
    for(const {row,when} of Object.values(fields9)){
      const show=!!gate&&!!val('vehicleType')&&!!when();
      if(row.hidden===show)row.hidden=!show;
      if(!show)for(const b of groups[row.id])b.setAttribute('aria-pressed','false');
    }
    const ask=$('label[for="ers-damage-gate"]');
    if(ask&&!ers)put(ask,trailer()?'Can it be pulled safely? Check the hitch, tongue, frame, axles, wheels and tires.':'Is the unit safely towable without hauling?');
    for(const id of ['height','tractorHeight','trailerHeight']){
      const f=$('#'+id);
      if(!f||f.parentElement.querySelector('.inch-pair'))continue;
      const wrap=document.createElement('div');wrap.className='inch-pair';
      wrap.innerHTML='<input type="number" min="0" step="1" placeholder="Feet" aria-label="'+id+' feet"><span>ft</span><input type="number" min="0" max="11.99" step="any" placeholder="Inches" aria-label="'+id+' inches"><span>in</span>';
      f.after(wrap);f.hidden=true;
      const [ft,inch]=wrap.querySelectorAll('input');
      const loadHeight=()=>{
        const n=Number(f.value);
        ft.value=n>0?Math.floor(n):'';
        inch.value=n>0?Math.round((n-Math.floor(n))*1200)/100:'';
      };
      loadHeight();
      wrap.oninput=()=>{
        const ok=ft.validity.valid&&inch.validity.valid&&ft.value!=='';
        const n=ok?Number(ft.value)+Number(inch.value)/12:0;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(f,n>0?String(n):'');
        f.dispatchEvent(new Event('input',{bubbles:true}));
      };
      f.addEventListener('input',()=>{if(!wrap.contains(document.activeElement))loadHeight();});
    }
    for(const label of native.querySelectorAll('label[for]')){
      const input=$('#'+label.htmlFor),box=input?.parentElement;
      if(!box||box.querySelector('.call-hint'))continue;
      const hint={height:'Include rooftop equipment. Height and length determine the haul options.',length:'Include the full unit. Over 28 ft exceeds the standard flatbed limit.',airBrakes:'Air service or brake caging may need vendor confirmation.',hitchType:'Match the vendor hookup to the actual hitch.',trailerWeight:'Enter cargo weight in pounds. It affects recovery equipment.'}[label.htmlFor];
      if(!hint)continue;
      const tip=document.createElement('details');tip.className='call-hint';tip.innerHTML='<summary>Why ask?</summary>';tip.append(document.createTextNode(hint));box.append(tip);
    }
  }
  let assessmentSuspended=false,lastAssessmentSignature='',lastAssessmentFingerprint='',assessmentTimer;
  function syncAssessment(){
    if(!ers||!window.TPERSCondition||assessmentSuspended||$('#tp-unit-kind').value!=='standard'||!$('#ers-damage-gate'))return;
    const state={rolling:answer()||'',causes:causes(),suspension:picked('suspension')[0]||'',resting:picked('resting')[0]||'',tire:picked('tire')[0]||'',positions:picked('position'),spare:picked('spare')[0]||''};
    const signature=JSON.stringify(state);
    let fingerprint={};try{fingerprint=JSON.parse(liveUnit?.fingerprint||'{}')}catch{}
    const nativeFingerprint=liveUnit?.fingerprint||'';
    if(signature!==JSON.stringify(fingerprint.tpCallCondition)&&(signature!==lastAssessmentSignature||nativeFingerprint!==lastAssessmentFingerprint)){
      lastAssessmentSignature=signature;lastAssessmentFingerprint=nativeFingerprint;
      window.dispatchEvent(new CustomEvent('tp-ers-condition',{detail:state}));
    }
    const derived=fingerprint.tpDerivedConditionFields||{};
    for(const id of ['axlesRolling','brakesLocked','suspensionDamage','frontTireCondition','rearTireCondition','spareTireAvailable','steerAxleDamage','driveAxleDamage','tagAxleDamage','tpFront','tpRear']){
      const group=$('#'+id)?.closest('.field-group');
      const redundantHaul=fingerprint.tpConditionStatus==='haul'&&['axlesRolling','suspensionDamage','frontTireCondition','rearTireCondition','spareTireAvailable','steerAxleDamage','driveAxleDamage','tagAxleDamage','tpFront','tpRear'].includes(id);
      group?.classList.toggle('condition-derived',Object.hasOwn(derived,id)||redundantHaul);
    }
  }
  if(ers)window.TPERSCriticalDetails=unit=>{let f={};try{f=JSON.parse(unit.fingerprint||'{}')}catch{};const parts=[];for(const [k,v] of Object.entries(f.damageDetails||{}))if(v&&!/^(no|unknown|good|n\/a)$/i.test(String(v)))parts.push(String(v));if(!parts.length&&unit.description&&!/^(mechanical|cosmetic|suspension|unknown|pending)$/i.test(unit.description))parts.push(unit.description);if(f.brakesLocked==='Yes'||causes().includes('Locked brakes'))parts.push((f.airBrakes==='Yes'||has('brake','Air'))?'Locked air brakes':'Locked brakes');if(f.axlesRolling==='No')parts.push('Axles do not roll');if(has('tag','Yes'))parts.push('Equipped with a tag axle');if(has('attached','Yes'))parts.push('Attached asset: '+(val('second-name')||'details to confirm'));if(has('jacks','Yes'))parts.push('Leveling jack issue');if(/deflated|blown|collapsed/i.test(JSON.stringify(f.damageDetails||{}))&& !parts.some(x=>/airbag|suspension/i.test(x)))parts.push('Deflated air suspension');if(val('motorhomeSlidesIn')==='No'||val('trailerSlidesIn')==='No')parts.push('Slides extended');const tires=picked('tire').filter(x=>!/^(good|normal|yes|no|unknown)$/i.test(x));if(tires.length)parts.push('Tire condition: '+tires.join(', ')+' '+picked('position').join(', '));if(has('suspension','Both'))parts.push('Suspension damage at both ends');if(has('resting','No'))parts.push('Unit not resting on its tires');if(causes().includes('Seized axle'))parts.push('Seized axle');parts.push(...sceneVendor);const clean=[...new Set(parts)].filter(x=>x&&!/^(unknown|unverified|pending)$/i.test(x));return clean.length?clean.join('; ')+'.':'';};
  const recovery=document.createElement('details');
  recovery.id='scene-recovery';
  recovery.innerHTML='<summary>Recovery charges · Optional</summary><div id="winch"></div><p>Extra trucks use normal TPG and overage approval. Only enter verified additional charges once.</p><label>Verified recovery ($)<input id="recovery-amount" type="number" min="0" step="0.01"></label><label>What was verified?<input id="recovery-reason" maxlength="150"></label>';
  find('#access-preview').before(recovery);
  choices('winch','Has the vendor confirmed winching is needed?',['Yes','No','Unknown']);
  const amount9=()=>val('recovery-reason').trim()&&$('#recovery-amount')?.validity.valid?Number(val('recovery-amount')):0;
  window.TPCallLabor=()=>$('#tp-unit-kind').value==='boat'?{}:{
    enabled:true,winch:ers&&selected('winch')[0]==='Yes',feet:ers&&softGround()?Number(feet.value):0,recovery:ers?amount9():0,
    air:has('brake','Air'),locked:causes().includes('Locked brakes'),powerLoss:has('power','No'),deflated:has('air','Yes'),
    slides:val('motorhomeSlidesIn')==='No'||val('trailerSlidesIn')==='No',flat:has('tire','Flat')
  };
  const fieldFlags=()=>{
    if($('#tp-unit-kind').value==='boat')return [];
    const out=[];

    if(issue(/suspension|frame|structural/i))out.push('Review suspension or structural damage and hauling needs');
    if(causes().includes('Seized axle'))out.push('Verify alternate lifting orientation with vendor');
    if(causes().includes('Locked brakes')&&(has('brake','Hydraulic')||val('airBrakes')==='No'))out.push('Locked hydraulic brakes · review equipment');
    if(has('lights','No'))out.push('Notify vendor to bring temporary lights');
    if(has('trailerbrake','No'))out.push('Review inoperable trailer brakes');
    if(has('jacks','Yes')||val('trailerJacksLowered')==='Yes')out.push('Verify jack clearance');
    if(has('engine','Rear')&&val('vehicleType')!=='diesel-pusher-rv')out.push('Verify rear engine and diesel pusher classification');
    if(has('engine','Front')&&val('vehicleType')==='diesel-pusher-rv')out.push('Front engine conflicts with diesel pusher');
    if(Number(val('length'))>28&&val('vehicleType')==='ld')out.push('Over 28 ft · verify alternate equipment');
    if(issue(/stuck/i)&&!softGround())out.push('Request recovery photos before confirming charges');
    if(val('recovery-amount')&&!val('recovery-reason').trim())out.push('Document verified recovery charge');
    return out;
  };
  function sceneFlags(){
    if(!ers)return [];
    const flags=[],missing=[];
    const k=scene(),v=id=>selected(id)[0]||'',unknown=id=>!v(id)||v(id)==='Unknown';
    if(!k)missing.push('scene type');
    if(k==='roadside'&&unknown('road-position'))missing.push('roadside position');
    if(k==='storage'&&v('storage-release')!=='Yes')flags.push('Storage lot release unconfirmed');
    if(k==='accident')flags.push('Accident protocol applicable');
    if(k==='ditch'&&unknown('ditch-position'))missing.push('unit position');
    if(residential()){
      if(unknown('res-location'))missing.push('property location');
      if(propertyLocation()==='Other'&&!val('res-other-description').trim())missing.push('property location description');
      if(needsEntry()&&unknown('res-entry'))missing.push('equipment property entry');
      if(driveway()&&unknown('res-orientation'))missing.push('parking orientation');
      if(driveway()&&!canMove()&&v('res-orientation')==='Sideways'&&unknown('res-end'))missing.push('accessible end');
      if(potentialWinch())flags.push(winchFlag);
    }
    if(usesGround()){
      if(unknown('ground'))missing.push('ground type');
      if(v('ground')==='Other'&&(!val('ground-description').trim()||unknown('other-solid')))missing.push('surface description / solid ground');
      if(softGround()){
        flags.push('Request photos — non-solid ground');
        if(feet.value===''||!feet.validity.valid)missing.push('distance from solid ground');
      }
    }
    if(usesAccess()){
      if(unknown('access'))missing.push('pickup accessibility');
      if(['Limited access','Inaccessible'].includes(v('access'))){
        flags.push(v('access')+' pickup — review obstructions with vendor');
        if(!selected('obstacles').length||(selected('obstacles').includes('Other')&&!extra.value.trim()))missing.push('obstructions');
      }
    }
    if(waiver())flags.push(waiverText);
    if(missing.length)flags.push('Outstanding scene verification: '+missing.join(', '));
    return flags;
  }
  function update() {
    followSync();
    syncWheels();
    status.textContent = '';
    const k=scene(),v=id=>selected(id)[0]||'';
    if(previousScene&&previousScene!==k){
      for(const id of ['road-position','storage-release','ditch-position','res-location','res-orientation','res-end','res-entry','ground','other-solid','access','obstacles','stuck-state'])setChoice(id,'');
      feet.value='';extra.value='';find('#ground-description').value='';find('#res-other-description').value='';
    }
    previousScene=k;
    find('#road-position').hidden=k!=='roadside';
    find('#storage-release').hidden=k!=='storage';
    find('#ditch-position').hidden=k!=='ditch';
    find('#scene-accident-prompt').hidden=k!=='accident';
    find('#residential-details').hidden=!residential();
    find('#res-other-row').hidden=!residential()||propertyLocation()!=='Other';
    find('#res-driveway').hidden=!driveway();
    find('#res-end').hidden=!driveway()||canMove()||v('res-orientation')!=='Sideways';
    find('#res-entry').hidden=!needsEntry();
    if(!driveway()){setChoice('res-orientation','');setChoice('res-end','');}
    if(canMove()||v('res-orientation')!=='Sideways')setChoice('res-end','');
    if(!needsEntry())setChoice('res-entry','');
    if(propertyLocation()!=='Other')find('#res-other-description').value='';
    if(!usesAccess())setChoice('access','');
    find('#ground').hidden=!usesGround();
    find('#ground-other').hidden=!usesGround()||v('ground')!=='Other';
    find('#soft').hidden=!softGround();
    find('#access').hidden=!usesAccess();
    const blocked=usesAccess()&&['Limited access','Inaccessible'].includes(v('access'));
    find('#blocked').hidden=!blocked;
    find('#other-obstruction').hidden=!blocked||!selected('obstacles').includes('Other');
    if(!softGround())feet.value='';
    if(!usesGround()){setChoice('ground','');setChoice('other-solid','');find('#ground-description').value='';}
    if(v('ground')!=='Other'){setChoice('other-solid','');find('#ground-description').value='';}
    if(!blocked){extra.value='';setChoice('obstacles','');}
    if(!selected('obstacles').includes('Other'))extra.value='';
    const lines=[
      selected('scene-kind')[0]&&'Scene: '+selected('scene-kind')[0],
      k==='roadside'&&v('road-position')&&'Roadside position: '+v('road-position'),
      k==='storage'&&v('storage-release')&&'Released for pickup: '+v('storage-release'),
      k==='ditch'&&v('ditch-position')&&'Unit position: '+v('ditch-position'),
      ...residentialNotes().slice(0,1),
      usesGround()&&v('ground')&&'Surface: '+v('ground')+(v('ground')==='Other'&&val('ground-description')?' — '+val('ground-description'):''),
      usesGround()&&v('ground')==='Other'&&v('other-solid')&&'Solid ground: '+v('other-solid'),
      softGround()&&feet.value!==''&&feet.validity.valid&&feet.value+' ft from solid ground',
      ...residentialNotes().slice(1),
      needsEntry()&&v('res-entry')&&'Equipment property entry: '+v('res-entry'),
      usesAccess()&&v('access')&&'Wrecker access: '+v('access'),
      blocked&&selected('obstacles').length&&'Obstructions: '+selected('obstacles').join(', '),
      blocked&&extra.value.trim()&&'Obstruction details: '+extra.value.trim()
    ].filter(Boolean);
    sceneVendor=lines.filter(x=>!/^Equipment property entry:|: Unknown$/i.test(x));
    sceneInternal=[...lines, ...(softGround()?['Request photos of the unit, surrounding terrain and access path to the front of the unit.']:[]), ...(waiver()?[waiverText]:[]), ...(k==='accident'?['Accident protocol applicable']:[])];
    put(find('#access-preview'),sceneInternal.join(' · '));
    reviewAccess();
    find('#copy-access').disabled = !sceneInternal.length;
    find('#copy-draft').hidden = false;
    if(ers)schedule();
  }
  panel.addEventListener('input',update);
  recovery.addEventListener('input',()=>{if(ers){window.TPLabor.refresh();schedule();}});
  document.addEventListener('change',e=>{if(ers&&e.target.id==='sceneType')queueMicrotask(syncNativeScene);});
  async function copy(includeVcr) {
    const notes = window.TPVCRNotes?.()||liveUnit?.notes||$('#ers-vcr-note')?.value.trim()||$('.script-output')?.value.trim();
    if (includeVcr && !notes) { status.textContent = 'No VCR notes yet. Copy access notes separately.'; return; }
    const text = [includeVcr && notes,window.TPSceneNotes?.()].filter(Boolean).join('\n');
    try { await navigator.clipboard.writeText(text); status.textContent = 'Copied.'; }
    catch { status.textContent = 'Clipboard unavailable. Select the notes to copy manually.'; }
  }
  find('#copy-vcr-scene').onclick=async()=>{const text=window.TPVCRNotes?.()||'';try{await navigator.clipboard.writeText(text);status.textContent=text?'Copied.':'No VCR notes yet.';}catch{status.textContent='Clipboard unavailable.';}};
  find('#copy-access').onclick = () => copy(false);
  find('#copy-draft').onclick = () => copy(true);

  function restore(data={}) {
    if(ers&&Array.isArray(data.obstacles)){const map={'Other vehicles':'Parked vehicles','Fence / gate':'Gate or barrier','Trees':'Other','Behind home':'Other','Soft ground':'Other'};const old=data.obstacles.filter(x=>['Trees','Behind home','Soft ground'].includes(x));data={...data,obstacles:[...new Set(data.obstacles.map(x=>map[x]||x))],extra:[data.extra,...old].filter(Boolean).join('; ')};}
    for (const [id,buttons] of Object.entries(groups)) {
      buttons.forEach(b => b.setAttribute('aria-pressed',String(data[id]?.includes(b.textContent) || false)));
    }
    if(ers&&$('#sceneType'))setChoice('scene-kind',Object.keys(sceneCodes).find(k=>sceneCodes[k]===$('#sceneType').value)||'');
    previousScene=scene();
    if(ers&&selected('res-orientation')[0]==='Sideways'&&!selected('res-end').length){
      const front=data['res-front']?.[0],rear=data['res-rear']?.[0];
      setChoice('res-end',front==='Yes'&&rear==='Yes'?'Both':front==='Yes'?'Front':rear==='Yes'?'Rear':front==='No'&&rear==='No'?'Neither':'');
    }
    find('#res-other-description').value=data.resOtherDescription||'';
    find('#ground-description').value=data.groundDescription||'';
    find('#recovery-amount').value=data.charge||'';find('#recovery-reason').value=data.reason||'';
    feet.value = data.feet || '';
    extra.value = data.extra || '';
    update();
  }
  // Keep access in the existing draft lifecycle without modifying shared tools.
  const saved = window.TPSavedWorkspace;
  const read = saved.read.bind(saved), load = saved.restore.bind(saved);
  saved.read = () => ({...read(), pickupAccess:{
    ...Object.fromEntries(Object.keys(groups).map(id => [id,selected(id)])),
    feet:feet.value, extra:extra.value,groundDescription:find('#ground-description').value,resOtherDescription:find('#res-other-description').value,charge:find('#recovery-amount').value,reason:find('#recovery-reason').value
  }});
  const oldPrepare=saved.prepare?.bind(saved);
  if(ers)saved.prepare=()=>{assessmentSuspended=true;clearTimeout(assessmentTimer);assessmentTimer=setTimeout(()=>{assessmentSuspended=false;lastAssessmentSignature='';schedule();},6500);oldPrepare?.();};
  saved.restore = data => {try{restore(data.pickupAccess);load(data);}finally{clearTimeout(assessmentTimer);assessmentSuspended=false;lastAssessmentSignature='';schedule();}};


  const stages = [...document.querySelectorAll('.tp-guided-stage')];
  const prompts = ers ? [
    'Verify the existing service request and vehicle condition.',
    'Where is the unit, and can a vendor reach it?',
    'Can you reach the unit and hook up there? What’s your ETA and total price?',
    'Review coverage and any out-of-pocket amount before confirming.',
    'Read the dispatch disclaimer and copy the confirmed notes.'
  ] : [
    'What are we transporting, and where are we picking it up?',
    'What equipment, availability and rate can you confirm?',
    'Review the client quote and confirm the next step before placing the move on hold.'
  ];
  stages.forEach((stage,i) => {
    const cue = document.createElement('p');
    cue.className = 'call-cue';
    cue.textContent = prompts[i];
    stage.prepend(cue);
    const next = [...stage.querySelectorAll('.tp-guided-actions button')].find(b => b.textContent === 'Next');
    if (next) next.textContent = 'Next · '+(ers?['Scene Verification','Vendors','Coverage','Dispatch']:['Vendors','Quote'])[i];
  });
  const shortcuts=document.createElement('div');
  shortcuts.className='flow-jump';
  const jump = (label,target) => {
    const b=document.createElement('button');
    b.type='button';
    b.textContent=label;
    b.onclick=()=>{
      const node=target();
      if(node) node.scrollIntoView({block:'start'});
    };
    shortcuts.append(b);
  };
  jump('Vehicle & VCR',()=>$('#tp-unit-kind').parentElement);

  jump('Review notes',()=>ers?$('#ers-shared-notes'):$('#tp-unit-kind').value==='boat'?$('#tp-boat-vcr pre'):$('.verification-output'));
  if(ers)jump('Scene Verification →',()=>{window.TPGuided.show(1);return panel;});
  else jump('Next · Vendors →',()=>{window.TPGuided.show(1);});
  stages[0].querySelector('.call-cue').after(shortcuts);
  const guide=$(ers?'#ers-guide':'#sq-guide');
  const originalCopy=$(ers?'[data-copy="ers-guide"]':'#sq-copy-guide');
  const addendum=document.createElement('p');
  addendum.className='access-script';
  guide.after(addendum);
  const withAccess=document.createElement('button');
  withAccess.type='button';
  withAccess.textContent='Copy script + access';
  originalCopy.after(withAccess);
  const feedback=document.createElement('span');
  feedback.setAttribute('role','status');
  withAccess.after(feedback);
  function scriptSync(){
    const line=[wheelNote(),detailNotes(),ers?window.TPSceneVendorNotes():find('#access-preview').textContent].filter(Boolean).join(' · ');
    const carrier=$('#tp-unit-kind').value==='standard'?liveUnit?.carrierDetails:'';
    put(addendum,ers?[line?line.split(' · ').filter(x=>!/:\s*(No|Unknown|Unverified)\s*$/i.test(x)&&!/Wrecker access: Accessible/i.test(x)).map(x=>x.replace(/^Surface: /i,'').replace(/^Resting on tires: Yes$/i,'Resting on tires')).join(' · '):'',carrier].filter(Boolean).join('\n'):carrier||'');
    put(withAccess,'Copy vendor brief');
    if(withAccess.hidden!==!addendum.textContent) withAccess.hidden=!addendum.textContent;
    if(withAccess.disabled!==originalCopy.disabled) withAccess.disabled=originalCopy.disabled;
  }
  new MutationObserver(scriptSync).observe(originalCopy,{attributes:true,attributeFilter:['disabled']});
  withAccess.onclick=async()=>{
    if(originalCopy.disabled)return;
    try {await navigator.clipboard.writeText(ers?addendum.textContent:guide.textContent+'\n'+addendum.textContent);put(feedback,' Copied.');}
    catch {put(feedback,' Select the script and pickup details to copy manually.');}
  };
  const check=document.createElement('p');
  check.className='call-check';
  check.setAttribute('role','status');
  find('#access-preview').before(check);
  // Keep the internal notes separate from vendor-facing wording.
  const rail=ers?$('#ers-shared-notes'):document.createElement('div');
  rail.innerHTML=ers?'<h2>Verification Notes</h2><div class="shared-metrics"></div><label for="shared-vcr-text">VCR notes</label><textarea id="shared-vcr-text" rows="7" readonly></textarea><section id="shared-scene-section" hidden><label for="shared-scene-text">Scene notes</label><textarea id="shared-scene-text" rows="5" readonly></textarea></section><div class="shared-copy"><button type="button" id="shared-copy-vcr">Copy VCR</button><button type="button" id="shared-copy-scene" hidden>Copy scene</button><button type="button" id="shared-copy-combined" hidden>Copy combined notes</button><span role="status"></span></div>':'<span role="status"></span>';
  if(ers){
    // Keep a single stable set of DOM nodes. React continues to own its VCR and editor.
    const metrics=rail.querySelector('.shared-metrics');
    for(const title of ['Profile','Towability','Recommended equipment','Reason']){
      const row=document.createElement('div');row.className='shared-metric';const label=document.createElement('span');label.textContent=title;const value=document.createElement('strong');value.textContent='Pending';row.append(label,value);metrics.append(row);
    }
    $('#ers-guided-layout').classList.add('notes-ready');
    const write=async text=>{
      const result=rail.querySelector('[role=status]');
      if(!text){put(result,'No details yet.');return;}
      try{await navigator.clipboard.writeText(text);put(result,'Copied.');}catch{put(result,'Clipboard unavailable. Select and copy the notes manually.');}
    };
    $('#shared-copy-vcr').onclick=()=>write($('#shared-vcr-text').value);
    $('#shared-copy-scene').onclick=()=>write($('#shared-scene-text').value);
    $('#shared-copy-combined').onclick=()=>write([$('#shared-vcr-text').value,$('#shared-scene-text').value].filter(Boolean).join('\n'));
  }
  function showRail(){
    if(!ers)return;
    const output=native.querySelector('.verification-output'),boat=$('#tp-unit-kind').value==='boat';
    const summary=[...(output?.querySelectorAll('.summary-item')||[])].map(item=>item.querySelector(':scope > strong')?.textContent||'Pending');
    const values=boat?[liveUnit?.unit||'Boat',liveUnit?.pullable?'Towable':'Review handling',liveUnit?.equipment||'Pending',liveUnit?.logistics||'Pending']:summary;
    rail.querySelectorAll('.shared-metric strong').forEach((node,index)=>put(node,values[index]||'Pending'));
    const vcr=window.TPVCRNotes?.()||$('#ers-vcr-note')?.value||liveUnit?.notes||'';
    const notes=window.TPSceneNotes?.()||'';
    if($('#shared-vcr-text').value!==vcr)$('#shared-vcr-text').value=vcr;
    if($('#shared-scene-text').value!==notes)$('#shared-scene-text').value=notes;
    for(const [id,hide] of [['shared-scene-section',!notes],['shared-copy-scene',!notes],['shared-copy-combined',!notes||!vcr]])if($('#'+id).hidden!==hide)$('#'+id).hidden=hide;
    const btn=$('#shared-copy-vcr');if(btn.disabled!==!vcr)btn.disabled=!vcr;
  }
  const vendorFold=document.createElement('details');
  vendorFold.className='vendor-fold';
  const summary=document.createElement('summary');
  vendorFold.append(summary);
  if(ers)vendorFold.hidden=true;
  stages[ers?2:1].querySelector('.call-cue').after(vendorFold);
  function accessSummary(){
    const line=find('#access-preview').textContent;
    put(summary,line?'Scene details · '+sceneVendor.join(' · '):'Review scene details · Optional');
    put(rail.querySelector('[role=status]'),'');
    showRail();
  }
  function reviewAccess(){
    accessSummary();
    const blocked=usesAccess()&&selected('access')[0]==='Inaccessible';
    const winch=selected('winch')[0];
    put(check,blocked && winch==='No'?'Confirm how the vendor will reach the unit without winching.':
      winch==='Yes'?'Confirm the recovery plan and any extra charges with the vendor.':'');
    put(feedback,'');
    scriptSync();
  }
  for (const event of ['tp-move-opened','tp-ers-reset','tp-specialty-reset','tp-unit-kind-change']) {
    window.addEventListener(event,()=>{collapsed.clear();schedule();});
  }
  window.addEventListener('keydown',ev=>{
    if (!ev.altKey || !ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.repeat) return;
    const index=['Digit1','Digit2','Digit3','Digit4','Digit5'].indexOf(ev.code);
    if(index>=0 && index<stages.length){ev.preventDefault();window.TPGuided.show(index);}
  });
  const tip=document.createElement('p');
  tip.textContent='Jump between stages with Alt + Shift + 1–'+stages.length+'. Choose a section heading to collapse or edit it.';
  help.append(tip);
  function place() {
    if(!ers){panel.remove();vendorFold.hidden=true;return;}
    const sceneHost=$('#ers-scene');
    if(panel.parentNode!==sceneHost)sceneHost.querySelector('#tp-accident').before(panel);
    const sourcing=$('#ers-sourcing');
    if(recovery.parentNode!==sourcing)sourcing.querySelector('#tp-additional-labor').before(recovery);
    update();
  }
  window.addEventListener('tp-workflow-stage',place);
  window.addEventListener('tp-unit-kind-change',update);
  window.addEventListener(ers?'tp-ers-reset':'tp-specialty-reset',() => {assessmentSuspended=false;lastAssessmentSignature='';restore();place();});
  place();
  // Keep the summary outside the scrolling stages and their form observers.
  const dock=document.createElement('aside');
  dock.id='move-summary';
  dock.setAttribute('aria-label','Live move summary');
  dock.innerHTML='<div class="move-values" aria-live="polite"></div><div class="flag-strip"><button type="button" aria-controls="move-flags" aria-expanded="false">Flags</button><div id="move-flags"></div></div>';
  const values=dock.firstElementChild;
  const flags=dock.querySelector('#move-flags');
  const expand=dock.querySelector('button');
  if(ers){
    const original=$('.ers-sticky');
    values.append(...original.children);
    original.remove();
    values.children[1].firstElementChild.textContent='TPG';
  } else {
    values.innerHTML='<div><small>Equipment</small><strong>Pending</strong></div><div><small>TPG</small><strong>—</strong></div><div><small>Client quote</small><strong>—</strong></div>';
  }
  document.body.append(dock);
  const setOffset=()=>document.documentElement.style.setProperty('--call-offset',Math.ceil(dock.getBoundingClientRect().bottom+10)+'px');
  new ResizeObserver(setOffset).observe(dock);
  function openFlags(open){
    dock.classList.toggle('expanded',open);
    expand.setAttribute('aria-expanded',String(open));
    if(!open) flags.scrollTop=0;
    setOffset();
  }
  expand.onclick=()=>openFlags(!dock.classList.contains('expanded'));
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape')openFlags(false);});
  window.addEventListener(ers?'tp-ers-unit':'tp-specialty-unit',ev=>{liveUnit=ev.detail;});
  for(const event of ['tp-unit-kind-change','tp-ers-reset','tp-specialty-reset'])
    window.addEventListener(event,()=>{liveUnit=null;openFlags(false);});
  function visit(stage,target){
    openFlags(false);
    collapsed.clear();
    organize();
    window.TPGuided.show(stage);
    const node=$(target);
    if(node && node.getClientRects().length)node.scrollIntoView({block:'center'});
  }
  const semiBox=document.createElement('section');
  semiBox.className='semi-summary';
  semiBox.hidden=true;
  if(ers)rail.querySelector('.shared-metrics').after(semiBox);
  function semiSummary(){
    const plan=!dual && liveUnit?.semiPlan;
    if(semiBox.hidden===!!plan)semiBox.hidden=!plan;
    if(!plan)return;
    if(ers&&semiBox.parentNode!==rail)rail.querySelector('.shared-metrics').after(semiBox);
    put(semiBox,[plan.split?'Split tow · Tractor + trailer':'Semi combination · Coupled',...plan.lines].join('\n'));
  }
  function refreshDock(){
    semiSummary();
    const boat=$('#tp-unit-kind').value==='boat';
    const stage=window.TPGuided.stage();
    const entries=[];
    const add=(message,go)=>{if(message)entries.push({message,go});};
    if(!ers){
      const cells=values.querySelectorAll('strong');
      // Use the displayed offer including labor, never the vendor's cost.
      const rate=guide.textContent.match(/(?:rate is |rate of )(\$[\d,.]+)/);
      put(cells[0],liveUnit?.equipment || 'Pending');
      put(cells[1],rate?.[1]?.replace(/\.$/,'') || '—');
      put(cells[2],$('#sq-results').hidden?'—':$('#sq-price').textContent);
    }
    const intake=()=>visit(0,boat?'#tp-boat-vcr':'.verification-panel');
    const access=()=>visit(1,'.call-access');
    if(!dual && liveUnit?.semiPlan){
      const plan=liveUnit.semiPlan;
      if(plan.flags.includes("SPLIT TOW REQUIRED"))add("Split tow required · review both units",()=>visit(0,".split-layout"));
      for(const flag of plan.flags.filter(f=>/FAIRING|MARKED LOADED/.test(f)))add(flag,()=>visit(0,".split-layout"));
    }
    for(const flag of fieldFlags())add(flag,()=>visit(/verified recovery charge/i.test(flag)?2:0,/verified recovery charge/i.test(flag)?'#scene-recovery':'#rolling-check'));
    for(const flag of sceneFlags())add(flag,access);
    if(!boat && liveUnit?.fingerprint){
      const nativeState=JSON.parse(liveUnit.fingerprint);
      for(const flag of (nativeState.smartFlags||[]).filter(x=>x.startsWith('Equipment substitution')))add(flag,intake);
    }
    add(pairIssue,()=>visit(0,"#pair-plan"));
    add(wheelFlag(),()=>visit(0,"#rolling-check"));
    if(ers&&selected('winch')[0]==='Yes')add('Confirm recovery plan and charges',()=>visit(2,'#scene-recovery'));
    if(boat && $('.tp-boat-warning')?.textContent.includes('Oversized'))add('Check loaded dimensions, permits and escorts',intake);
    if(!boat)for(const alert of native.querySelectorAll('[role=alert]'))add(alert.textContent.trim(),intake);
    if(ers){
      for(const link of document.querySelectorAll('#ers-dispatch-requirements button')){
        const msg=link.textContent;
        if(/^Complete VCR/.test(msg)){add(msg,intake);continue;}
        if(stage<=1 && /^(Enter vendor|Select and calculate|Confirm appropriate)/.test(msg))continue;
        if(stage===2 && /^(Select and calculate|Confirm appropriate)/.test(msg))continue;
        add(msg,()=>{openFlags(false);link.click();});
      }
    }else{
      if(!liveUnit?.valid || liveUnit.provisional){
        const needs=liveUnit?.missingPricing?.length?liveUnit.missingPricing:liveUnit?.missingVerification?.length?liveUnit.missingVerification:liveUnit?.missing;
        add('Verify '+(needs?.join(', ') || 'vehicle and equipment'),intake);
      }
      add($('#sq-npa-warning').textContent,()=>visit(1,'#sq-npa-warning'));
      const quote=$('#sq-status').textContent;
      if(stage===2 && !/^(Client quote ready|Update Details|CDC Quote ready|Complete the VCR)/.test(quote))
        add(quote,()=>visit(2,'#sq-status'));
    }
    if(!$('#tp-additional-labor').hidden)add($('#tp-labor-suggestion').textContent,()=>visit(ers?2:1,'#tp-additional-labor'));
    const signature=JSON.stringify(entries.map(e=>e.message));
    if(flags.dataset.signature!==signature){
      flags.dataset.signature=signature;
      flags.replaceChildren();
      for(const {message} of entries){
        const item=document.createElement('button');
        item.type='button';item.textContent=message;item.title=message;
        flags.append(item);
      }
      if(!entries.length)flags.textContent='No current flags';
      expand.disabled=!entries.length;
      expand.textContent='Flags ('+entries.length+')';
      dock.classList.toggle('clear',!entries.length);
      openFlags(false);
    }
    // Requirements are rebuilt by the workspace even when their text is identical.
    entries.forEach((entry,i)=>flags.children[i].onclick=entry.go);
  }
  window.addEventListener('tp-workflow-stage',schedule);
  setOffset();
  // Two assets are an intake choice, independent of the legacy split-tow tariff.
  const pair=document.createElement('section');
  pair.id='pair-plan';
  pair.className='pair-access';
  const switcher=document.createElement('div');
  switcher.className='pair-switch call-choices';
  switcher.innerHTML='<strong>Assets on this move</strong><button type="button" aria-pressed="true">One asset</button><button type="button" aria-pressed="false">Two assets</button><button type="button" hidden>Review asset 2 ↓</button>';
  $('#tp-unit-kind').closest('label').after(switcher);
  native.after(pair);
  pair.hidden=true;
  pair.innerHTML=`
    <h3>Two assets <small>Same pickup and delivery · For a tractor and semi trailer use Semi Combination</small></h3>
    <p id="first-summary"></p>
    <h3>Asset 2 · What else needs to move?</h3>
    <div data-pick="type"></div>
    <label>Year, make and model or description (optional)<input id="second-name" maxlength="100"></label>
    <div data-pick="hitch"></div>
    <label id="length-row">Trailer length (ft)<input id="second-length" type="number" min="0" step="any"></label>
    <div data-pick="towable"></div>
    <div data-pick="roll"></div>
    <div data-pick="damage"></div>
    <label>Condition or handling notes (optional)<input id="second-notes" maxlength="220"></label>
    <h3>Transport plan</h3>
    <div data-pick="plan"></div>
    <p id="pair-advice"></p>

    <label id="verified-row"><span>Verified TPG ($)</span><input id="verified-price" type="number" min="0.01" step="0.01"></label>
    <div id="truck-row"><label>Equipment for asset 2<input id="second-truck" placeholder="Confirm with vendor" maxlength="80"></label>
    <div class="call-presets"></div></div>
    <label id="second-special-row"><input id="second-special" type="checkbox"> Verified specialty equipment for asset 2 (+65%)</label>
    <div data-pick="support"></div>
    <div id="support-row">
      <label>Additional recovery units<input id="support-count" type="number" min="1" step="1"></label>
      <label>Equipment and assignment<input id="support-kind" maxlength="100" placeholder="e.g. winch truck for trailer"></label>
      <label>Verified additional charge only ($, optional)<input id="support-price" type="number" min="0" step="0.01"></label>
      <small>Extra trucks alone do not increase TPG. Follow normal overage approval. Do not repeat this charge in Additional labor.</small>
    </div>
    <div class="pair-total" aria-live="polite"></div>
    <label id="pair-confirm"><input type="checkbox"> I verified the transport plan, equipment capacity, hookup, dimensions and rate basis for both assets.</label>
    <p id="pair-message" role="status"></p>
    <button type="button" id="pair-copy">Copy two-asset assessment</button> <span role="status" id="pair-copied"></span>`;
  const pf=s=>pair.querySelector(s);
  for(const name of ['Ball hitch','Fifth wheel','Gooseneck','Flatbed','Wrecker','Lowboy']){
    const button=document.createElement('button');
    button.type='button';button.textContent=name;
    button.onclick=()=>{pf('#second-truck').value=name;pair.dispatchEvent(new Event('input',{bubbles:true}));};
    pf('#truck-row .call-presets').append(button);
  }
  const labelFor={};
  let dual=false, picks={},primary=null,pairNote='',pairIssue='',lastScope='';
  const ack=pf('#pair-confirm input');
  function pick(key,title,options,multi=false){
    const holder=pf('[data-pick="'+key+'"]');
    holder.setAttribute('role','group');
    holder.setAttribute('aria-label',title);
    const heading=document.createElement('strong');
    heading.textContent=title;
    holder.append(heading);
    labelFor[key]=options;
    for(const [keyValue,name] of Object.entries(options)){
      const b=document.createElement('button');
      b.type='button';b.textContent=name;b.value=keyValue;
      b.onclick=()=>{
        if(multi){
          const list=picks[key]||[];
          picks[key]=list.includes(keyValue)?list.filter(x=>x!==keyValue):[...list,keyValue];
        }else picks[key]=picks[key]===keyValue?'':keyValue;
        if(key==='type'){
          picks={type:picks.type};
          for(const input of pair.querySelectorAll('input'))input.value='';
        }
        if(key==='plan'){pf('#verified-price').value='';pf('#second-truck').value='';}

        if(key==='roll' && picks.roll!=='yes')delete picks.damage;
        if(key==='support' && picks.support!=='yes')for(const input of pf('#support-row').querySelectorAll('input'))input.value='';
        pair.dispatchEvent(new Event('input',{bubbles:true}));
      };
      holder.append(b);
    }
  }
  pick('type','Classification',{'travel-trailer':'Travel trailer',dolly:'Empty car dolly',ld:'Light duty',md:'Medium duty',hd:'Heavy duty','md-rv':'MD motorhome','hd-rv':'HD motorhome','diesel-pusher-rv':'Diesel pusher',tractor:'Tractor','semi-trailer':'Semi trailer',other:'Other small asset'});
  pick('hitch','Which hitch does it use?',{Ball:'Ball','Fifth Wheel':'Fifth wheel',Gooseneck:'Gooseneck',Pintle:'Pintle',Unknown:'Unknown'});
  pick('towable','Can the second asset be towed on its own wheels?',{yes:'Yes',no:'No · haul required',unknown:'Unknown'});
  pick('roll','Is anything physically preventing its wheels from rolling?',{yes:'Yes',no:'No',unknown:'Unknown'});
  pick('damage','What is preventing it from rolling?',{brake:'Locked brakes',axle:'Seized axle',wheel:'Damaged wheel',missing:'Missing wheel',suspension:'Suspension damage',other:'Other'},true);
  pick('plan','Can one transport unit take both assets together?',{together:'Together',split:'Separate tows',unknown:'Needs review'});

  pick('support','Any additional recovery units beyond the transport trucks?',{no:'None',yes:'Add recovery units',unknown:'Unknown'});
  const cash=n=>Number.isFinite(n)?n.toLocaleString('en-US',{style:'currency',currency:'USD'}):'Pending';
  const field=id=>pf('#'+id).value.trim();
  const amount=id=>field(id)&&pf('#'+id).validity.valid?Number(field(id)):NaN;
  const pairData=()=>({dual,special:pf('#second-special').checked,picks:{...picks},fields:Object.fromEntries([...pair.querySelectorAll('input[id]')].map(f=>[f.id,f.value]))});
  const decision={no:'Towable',yes:'Haul required',unknown:'Needs review'};
  function assemble(a){
    const standard=$('#tp-unit-kind').value==='standard';
    switcher.hidden=!ers||!standard;
    const active=dual&&standard;
    pair.hidden=!active;
    document.body.classList.toggle('two-assets',active);
    switcher.children[1].setAttribute('aria-pressed',String(!dual));
    switcher.children[2].setAttribute('aria-pressed',String(dual));
    switcher.children[3].hidden=!active;
    pairIssue='';pairNote='';
    if(!active||a?.isBoat)return a;
    a=a||{};
    const split=picks.plan==='split',together=picks.plan==='together';
    const trailer=picks.type==='travel-trailer';
    const manual=['other','dolly'].includes(picks.type);
    const custom=split&&manual;
    const extra=picks.support==='yes';
    const specialtyAllowed=split&&!manual&&picks.towable==='no';
    pf('#second-special-row').hidden=!specialtyAllowed;
    if(!specialtyAllowed)pf('#second-special').checked=false;
    const conditions={hitch:trailer,damage:picks.roll==='yes'};
    for(const row of pair.querySelectorAll('[data-pick]')){
      const key=row.dataset.pick;
      row.hidden=conditions[key]===false;
      for(const b of row.querySelectorAll('button'))b.setAttribute('aria-pressed',String(key==='damage'?!!picks.damage?.includes(b.value):picks[key]===b.value));
    }
    pf('#length-row').hidden=!trailer;
    pf('#support-row').hidden=!extra;
    pf('#verified-row').hidden=!custom;
    pf('#verified-row span').textContent='Verified asset 2 TPG ($)';
    pf('#truck-row').hidden=!split;
    const miles=a.miles;
    const mileage=Number.isFinite(miles)&&miles>=0&&$('#miles')?.value.trim()!=='';
    const first=a.serviceType==='tow'&&mileage&&a.tpg>0?a.tpg:NaN;
    const length=amount('second-length');
    const canRate=picks.type&&mileage&&(!trailer||picks.hitch&&(picks.towable==='yes'||picks.hitch==='Ball'||picks.hitch!=='Unknown'&&length>0));
    const second=manual?(split?amount('verified-price'):NaN):canRate?TPSharedTPG.getTPG(trailer&&picks.hitch==='Pintle'&&picks.towable!=='yes'?TPWorkspaceRules.trailerClass(length):picks.type,miles,{serviceType:'tow',specialty:pf('#second-special').checked,hitchType:trailer&&picks.towable==='yes'?'Ball':picks.hitch,length})||NaN:NaN;
    const base=split?first+second:together?first:NaN;
    const support=extra?(field('support-price')?amount('support-price'):0):picks.support==='no'?0:NaN;
    const total=Math.round((base+support)*100)/100;
    const type=labelFor.type[picks.type]||'Unclassified';
    const name=[type,field('second-name')].filter(Boolean).join(' · ');
    const firstStatus=decision[a.damageGate]||'Towability pending';
    const causes=(picks.damage||[]).map(x=>labelFor.damage[x]).join(', ');
    const condition=[labelFor.towable[picks.towable]||'Pending',picks.roll?'Rolling restriction: '+labelFor.roll[picks.roll]:'Rolling status pending',causes,field('second-notes')].filter(Boolean).join(' · ');
    const primaryBlocked=answer()==='Yes'&&a.damageGate==='no';
    const secondaryBlocked=picks.roll==='yes'&&picks.towable==='yes';
    const scope=JSON.stringify([a.fingerprint,first,wheelNote(),pairData()]);
    if(scope!==lastScope){ack.checked=false;lastScope=scope;put(pf('#pair-copied'),'');}
    const reasons=[];
    if(a.serviceType!=='tow')reasons.push('Select Tow for asset 1. Choose separate tows here instead of the legacy Split Tow rate.');
    if(!Number.isFinite(first)||!(a.pricingReady||a.valid))reasons.push('Complete asset 1 pricing and loaded miles.');
    if(!decision[a.damageGate]||a.damageGate==='unknown'||answer()==='Unknown')reasons.push('Verify asset 1 towability.');
    if(primaryBlocked||secondaryBlocked)reasons.push('Resolve the rolling restriction and towability conflict on asset '+(primaryBlocked?'1':'2')+'.');
    if(!picks.type)reasons.push('Classify asset 2.');
    if(!['yes','no'].includes(picks.towable)||!['yes','no'].includes(picks.roll))reasons.push('Verify asset 2 towability and rolling condition.');
    if(!split&&!together)reasons.push('Confirm together or separate transport.');
    if(a.vehicleType==='semi-combination'||(a.vehicleType==='tractor'&&picks.type==='semi-trailer')||(a.vehicleType==='semi-trailer'&&picks.type==='tractor'))reasons.unshift('Use One asset and the existing Semi Combination option for a tractor and semi trailer.');
    if(split&&picks.towable==='no'&&['Ball hitch','Fifth wheel','Gooseneck'].includes(field('second-truck')))reasons.push('Asset 2 needs hauling. Verify hauling equipment instead of a hitch alone.');
    if(split&&!field('second-truck'))reasons.push('Confirm asset 2 equipment.');
    if(split&&!Number.isFinite(second))reasons.push(manual?'Enter the verified asset 2 rate.':'Complete asset 2 classification, hitch and applicable length.');
    if(custom&&!Number.isFinite(amount('verified-price')))reasons.push('Enter a verified rate.');
    if(!Number.isFinite(support)||extra&&(!Number.isInteger(amount('support-count'))||!field('support-kind')))reasons.push('Confirm additional recovery needs and pricing.');
    if(!Number.isFinite(total)||total<=0)reasons.push('TPG pending.');
    const advice=primaryBlocked||secondaryBlocked?'Resolve conflicting answers before quoting.':
      picks.towable==='no'||picks.roll==='yes'||a.damageGate==='yes'||answer()==='Yes'?'Review separate hauling or recovery. Only move together if the configuration is verified.':
      'Verify hookup, clearance and capacity before choosing one truck. If the pair cannot move together, select separate tows.';
    put(pf('#pair-advice'),advice);
    put(pf('#first-summary'),'Asset 1 · '+(a.unit||'Pending')+' · '+firstStatus+' · '+(a.equipment||'Equipment pending')+(mileage?' · '+miles+' loaded miles':''));
    const count=(split?2:together?1:NaN)+(extra?amount('support-count'):picks.support==='no'?0:NaN);
    const plan=labelFor.plan[picks.plan]||'Plan pending';
    const detail=[plan,split?'Second truck: '+(field('second-truck')||'pending'):'',extra?'Extra recovery: '+field('support-count')+' × '+field('support-kind'):'',Number.isInteger(count)?count+(count===1?' total unit':' total units'):''].filter(Boolean).join(' · ');
    const breakdown='Asset 1 '+cash(first)+'  /  Asset 2 '+(pf('#second-special').checked?'(+65%) ':'')+(together?'included at primary TPG':cash(second))+'\n'+detail+'\n'+(together?'Combined':'Transport')+' '+cash(base)+' + recovery '+cash(support)+' = '+cash(total)+' before labor';
    put(pf('.pair-total'),breakdown);
    ack.disabled=!!reasons.length;
    if(!reasons.length&&!ack.checked)reasons.push('Confirm the plan for both assets.');
    const ready=!reasons.length;
    pairIssue=reasons[0]||'';
    put(pf('#pair-message'),pairIssue||'Plan confirmed. Review remaining VCR flags.');
    const description='Asset 2: '+name+(trailer?' · '+[picks.hitch, length>0?length+' ft':''].filter(Boolean).join(' '):'')+' · Towability: '+condition;
    pairNote=['Asset 1: '+(a.unit||'Pending')+' · '+firstStatus,description,breakdown,ready?'Plan confirmed':'Draft — '+pairIssue].join('\n');
    const missing=[...(a.missingVerification||[]),...reasons];
    return {...a,unit:(a.unit||'Asset 1')+' and '+name+' ('+detail+')',equipment:ready?[a.equipment,split?field('second-truck'):'',extra?field('support-kind'):''].filter(Boolean).join(' + '):'Plan pending',
      vehicleType:'two-assets',serviceType:split?'split-tow':'tow',equipmentReviewed:false,
      tpg:ready?total:0,pricingReady:ready,valid:ready&&!!a.valid,provisional:!ready||!a.valid||a.provisional,
      missingPricing:reasons,missingVerification:missing,notes:[a.notes,wheelNote(),pairNote].filter(Boolean).join('\n'),
      carrierDetails:[a.carrierDetails,description,detail].filter(Boolean).join('\n'),
      fingerprint:JSON.stringify({...JSON.parse(a.fingerprint||'{}'),pair:scope,confirmed:ready})};
  }
  // Recovery extras are verified separately. Existing labor rules still use the primary class.
  const laborUpdate=window.TPLabor.update;
  window.TPLabor.update=unit=>laborUpdate(unit?.vehicleType==="two-assets"?{...unit,vehicleType:primary?.vehicleType}:unit);
  const conflict=window.TPPortalPolicy.ldFlatbedConflict;
  window.TPPortalPolicy.ldFlatbedConflict=(unit,equipment)=>conflict(unit?.vehicleType==="two-assets"?(primary||unit):unit,equipment);
  const unitEvent=ers?'tp-ers-unit':'tp-specialty-unit';
  const derived=new WeakSet();
  function publish(){
    const detail=assemble(primary);
    const event=new CustomEvent(unitEvent,{detail});
    derived.add(event);
    window.dispatchEvent(event);
  }
  window.addEventListener(unitEvent,event=>{
    if(derived.has(event)||event.detail?.isBoat)return;
    primary=event.detail;
    if(dual&&$('#tp-unit-kind').value==='standard'){
      event.stopImmediatePropagation();
      publish();
    }
  },true);
  function clearPair(){
    dual=false;picks={};lastScope='';ack.checked=false;pf('#second-special').checked=false;
    for(const input of pair.querySelectorAll('input[id]'))input.value='';
    assemble(null);
  }
  switcher.children[1].onclick=()=>{
    if(dual && confirm('Remove asset 2 and its transport plan?')){clearPair();publish();}
  };
  switcher.children[2].onclick=()=>{
    if(dual)return;
    dual=true;
    if(!$('#serviceType')?.value && $('#serviceType')){
      $('#serviceType').value='tow';
      $('#serviceType').dispatchEvent(new Event('change',{bubbles:true}));
    }
    publish();
  };
  switcher.children[3].onclick=()=>pair.scrollIntoView({block:'start'});
  pair.addEventListener('input',publish);
  panel.addEventListener('input',()=>{if(dual)publish();});
  window.addEventListener(ers?'tp-ers-reset':'tp-specialty-reset',()=>{primary=null;clearPair();});
  window.addEventListener('tp-unit-kind-change',()=>{primary=null;clearPair();});
  const saveSingle=saved.read,restoreSingle=saved.restore;
  saved.read=()=>({...saveSingle(),twoAssets:pairData()});
  saved.restore=data=>{
    restoreSingle(data);
    const state=data.twoAssets;
    if(!ers||!state?.dual)return;
    picks=state.picks||{};
    for(const input of pair.querySelectorAll('input[id]'))input.value=state.fields?.[input.id]||'';
    pf('#second-special').checked=!!state.special;
    dual=true;ack.checked=false;publish();
  };
  pf('#pair-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(pairNote);put(pf('#pair-copied'),'Copied.');}
    catch{put(pf('#pair-copied'),'Clipboard unavailable.');}
  };
  // Close a completed section only after the dispatcher moves on to another one.
  let previous;
  native.addEventListener('focusin',event=>{
    const group=event.target.closest('.field-grid > .field-group');
    if(!group)return;
    const index=Math.floor(Number(group.style.order)/10);
    if(previous!=null&&previous!==index&&!collapsed.has(previous)){
      const nodes=[...native.querySelectorAll('.field-grid > .field-group')].filter(n=>Math.floor(Number(n.style.order)/10)===previous);
      const items=nodes.flatMap(n=>[...n.querySelectorAll('input,select')]).filter(f=>!f.disabled&&!f.hidden&&!f.closest('.inch-pair')&&f.id!=='vin'&&f.type!=='checkbox');
      if(items.length&&items.every(f=>f.value.trim()&&f.value.toLowerCase()!=='unknown')&&previous!==1){
        const y=group.getBoundingClientRect().top;
        collapsed.add(previous);organize();
        window.scrollBy(0,group.getBoundingClientRect().top-y);
      }
    }
    previous=index;
  });
  if(ers){
    const b=document.createElement('button');b.type='button';b.id='ers-copy-move-summary';b.textContent='Copy move summary';
    b.onclick=async()=>{
      const text=[window.TPVCRNotes?.(),window.TPSceneNotes?.(),window.TPLabor.read().selected.includes('recovery')&&val('recovery-reason'),$('#ers-oop-note')?.value].filter(Boolean).join('\n');
      try{if(text)await navigator.clipboard.writeText(text);put($('#ers-copy-status'),text?'Copied.':'No details yet.');}catch{put($('#ers-copy-status'),'Clipboard unavailable. Copy notes separately.');}
    };
    $('#ers-notes').append(b);
  }
  if(ers)window.TPVCRNotes=()=>[$('#ers-vcr-note')?.value||liveUnit?.notes,window.TPERSCondition?Object.keys(fields9).filter(k=>!['suspension','resting','tire','position','spare','diesel','engine'].includes(k)&&!fields9[k].row.hidden&&picked(k).length&&(!['tag','attached','jacks'].includes(k)||has(k,'Yes'))).map(k=>titles[k]+': '+picked(k).join(', ')).join(' · '):[wheelNote(),detailNotes()].filter(Boolean).join('\n'),pairNote].filter(Boolean).join('\n');
  panel.addEventListener('input',()=>{
    if($('#tp-unit-kind').value==='boat'){if(ers)window.TPLabor.refresh();return;}
    if(ers&&has('attached','Yes')&&!dual)switcher.children[2].click();
    if(has('engine','Rear')&&rv()&&val('vehicleType')!=='diesel-pusher-rv'){
      const type=$('#vehicleType');type.value='diesel-pusher-rv';type.dispatchEvent(new Event('change',{bubbles:true}));
    }
    window.TPLabor.refresh();
  });
  assemble(null);
});

