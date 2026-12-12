import {actualDate, validate} from './model.mjs';

const fold=(s)=>s.trim().normalize('NFC').toLowerCase();
const key=(o)=>JSON.stringify([o.entityId,o.type,fold(o.title),fold(o.period)]);
const escape=(s)=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));

export function createRollover(state, input, newId) {
  const {entityId,sourcePeriod, rows, copyOwners=false}=input;
  const target=String(input.targetPeriod??'').trim();
  if(!state.entities.some(o=>o.id===entityId)) throw Error('Choose a source organization.');
  if(typeof sourcePeriod!=='string'||!sourcePeriod||!target||target.length>40||/[\u0000-\u001f]/.test(target)) throw Error('Enter a new period label of 1–40 characters.');
  if(fold(sourcePeriod)===fold(target)) throw Error('Choose a different period from the source.');
  if(!Array.isArray(rows)||!rows.length||rows.length>100) throw Error('Select between 1 and 100 obligations.');
  if(typeof newId!=='function') throw Error('Could not allocate new record IDs.');
  const allowed=new Map(state.obligations.filter(o=>o.entityId===entityId&&o.period===sourcePeriod).map(o=>[o.id,o]));
  const seenIds=new Set();
  const occupied=new Set(state.obligations.map(key));
  const next=[];
  for(const row of rows){
    const old=allowed.get(row?.id);
    if(!old||seenIds.has(old.id)) throw Error('A selected obligation is missing, duplicated or outside the source period.');
    seenIds.add(old.id);
    if(!actualDate(row.due)) throw Error('Enter a valid new due date for “'+old.title+'”.');
    const item={
      id:newId(),entityId:old.entityId,title:old.title,type:old.type,period:target,due:row.due,
      owner:copyOwners===true?old.owner:'',status:'open',source:'',notes:'',
      evidence:old.evidence.map(e=>({id:newId(),label:e.label,required:e.required,checked:false,reference:''}))
    };
    const identity=key(item);
    if(occupied.has(identity)) throw Error('“'+old.title+'” already exists for this organization and target period. Nothing was created.');
    occupied.add(identity);next.push(item);
  }
  return validate({...state,obligations:[...state.obligations,...next]});
}

let organization='', from='', destination='', copy=false, selected=new Set(), dates=new Map();
const opts=(arr,current,placeholder)=>'<option value="">'+escape(placeholder)+'</option>'+arr.map(([id,label])=>'<option value="'+escape(id)+'"'+(current===id?' selected':'')+'>'+escape(label)+'</option>').join('');

export function renderRollover(root,{getState,getOrganizations,scopeName,save,go,makeId,notify}){
  const state=getState();
  const options=getOrganizations?getOrganizations():state.entities;
  if(!options.some(o=>o.id===organization)){organization='';from='';selected=new Set();dates=new Map();}
  const periods=[...new Set(state.obligations.filter(o=>o.entityId===organization).map(o=>o.period))].sort();
  if(!periods.includes(from)){from='';selected=new Set();dates=new Map();}
  const sources=state.obligations.filter(o=>o.entityId===organization&&o.period===from).sort((a,b)=>a.title.localeCompare(b.title));
  root.innerHTML='<header class="page-head"><div><p class="eyebrow">PERIOD CLOSE</p><h1>Close Rollover</h1><p class="subtitle">Start the next close from a checklist you already use. New dates are entered by you, and previous evidence and decisions stay in the original period.</p></div></header>'+
    '<ol class="workflow-steps no-print" aria-label="Close rollover steps"><li><b>01</b> Pick an existing period</li><li><b>02</b> Set new dates</li><li><b>03</b> Create drafts</li></ol>'+
    '<div class="notice"><strong>Copies structure only.</strong><span>Obligation name, type and checklist labels are copied. Evidence references, checks, status, notes and deadline sources are reset.</span></div>'+
    '<section class="panel rollover"><div class="panel-head"><div><h2>Choose the source and the next period</h2><p class="note">'+escape(scopeName||'All countries')+' · Nothing changes until you create the new draft obligations.</p></div></div>'+
    '<form class="panel-in" id="rollover-form"><div class="form-grid"><label>Organization<select id="rollover-org">'+opts(options.map(o=>[o.id,o.name+' · '+o.jurisdiction]),organization,'Select an organization')+'</select></label>'+
    '<label>Source period<select id="rollover-from"'+(!periods.length?' disabled':'')+'>'+opts(periods.map(p=>[p,p]),from,'Select a period')+'</select></label>'+
    '<label>New period label<input id="rollover-destination" type="text" maxlength="40" value="'+escape(destination)+'" placeholder="Example: January 2027" required></label>'+
    '<label class="rollover-owner"><input id="rollover-owner" type="checkbox"'+(copy?' checked':'')+'> Copy owner labels</label></div>'+
    '<div class="rollover-sources">'+(sources.length?'<h3>Select obligations and enter new dates</h3><div class="rollover-rows">'+sources.map(o=>
      '<div class="rollover-row"><label class="rollover-choice"><input type="checkbox" data-roll-select="'+escape(o.id)+'"'+(selected.has(o.id)?' checked':'')+'><span><strong>'+escape(o.title)+'</strong><small>'+escape(o.type)+' · '+o.evidence.length+' evidence item'+(o.evidence.length===1?'':'s')+'</small></span></label>'+
      '<label>New due date for '+escape(o.title)+'<input type="date" data-roll-date="'+escape(o.id)+'" value="'+escape(dates.get(o.id)||'')+'" min="1900-01-01" max="2200-12-31"'+(selected.has(o.id)?' required':' disabled')+'></label></div>').join('')+'</div>':
      '<p class="note rollover-empty">'+(options.length?'Choose an organization and an existing period to see its obligations.':'There are no organizations in this country view.')+'</p>')+
    '</div><p class="rollover-error" role="alert" hidden></p><p class="note rollover-selection" aria-live="polite"></p>'+
    '<div class="page-actions"><button class="btn primary" type="submit">Create new draft obligations</button><a class="btn secondary" href="#obligations">View obligations</a></div></form></section>';
  const q=(s)=>root.querySelector(s);
  const form=q('#rollover-form');
  const error=q('.rollover-error');
  const update=()=>{q('.rollover-selection').textContent=selected.size+' selected. Verify each new date independently.';form.querySelector('[type=submit]').disabled=!selected.size||form.hasAttribute('aria-busy');};
  const resetSelection=()=>{selected=new Set();dates=new Map();renderRollover(root,{getState,getOrganizations,scopeName,save,go,makeId,notify});};
  q('#rollover-org').addEventListener('change',e=>{organization=e.target.value;from='';resetSelection();});
  q('#rollover-from').addEventListener('change',e=>{from=e.target.value;resetSelection();});
  q('#rollover-destination').addEventListener('input',e=>destination=e.target.value);
  q('#rollover-owner').addEventListener('change',e=>copy=e.target.checked);
  form.addEventListener('change',e=>{
    const x=e.target;
    if(x.dataset.rollSelect){
      const row=x.closest('.rollover-row'),input=row.querySelector('[data-roll-date]');
      if(x.checked) selected.add(x.dataset.rollSelect);else selected.delete(x.dataset.rollSelect);
      input.disabled=!x.checked;input.required=x.checked;
    }
    if(x.dataset.rollDate)dates.set(x.dataset.rollDate,x.value);
    update();
  });
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(form.hasAttribute('aria-busy'))return;
    error.hidden=true;
    const request={entityId:organization,sourcePeriod:from,targetPeriod:q('#rollover-destination').value,copyOwners:copy,rows:[]};
    for(const row of q('.rollover-sources').querySelectorAll('.rollover-row')){
      const toggle=row.querySelector('[data-roll-select]');
      if(toggle.checked)request.rows.push({id:toggle.dataset.rollSelect,due:row.querySelector('[data-roll-date]').value});
    }
    form.setAttribute('aria-busy','true');
    form.querySelector('[type=submit]').disabled=true;
    try{
      const next=createRollover(getState(),request,makeId);
      await save(next);
      const n=request.rows.length;destination='';selected=new Set();dates=new Map();
      if(form.isConnected)go('obligations');
      notify(n+' new draft obligation'+(n===1?'':'s')+' created. Evidence checks start empty.');
    }catch(err){error.textContent=err.message;error.hidden=false;}
    finally{form.removeAttribute('aria-busy');if(form.isConnected)update();}
  });
  update();
}
