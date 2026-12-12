export const VERSION = 1;
export const KEY = 'taxpulse-preclose-v1';
export const STATUSES = ['open','in-review','ready','closed'];
export const TYPES = ['Indirect tax','Income tax','Payroll','Information reporting','Other'];
export const STATUS_TEXT = {open:'Open','in-review':'In review',ready:'Ready',closed:'Closed'};
const MAX_ROWS=500;
export const MAX_BACKUP=2_000_000;
const list=(x,max=MAX_ROWS)=>{if(!Array.isArray(x)||x.length>max) throw Error('A list in this file is invalid or too large.');return x};
const word=(x, max, field, required=false)=>{
  if(typeof x!=='string' || x.trim().length>max || (required&&!x.trim())) throw Error(field+' is invalid.');
  return x.trim();
};
const id=(x)=>{if(typeof x!=='string'||!/^[a-zA-Z0-9_-]{1,70}$/.test(x))throw Error('A record ID is invalid.');return x};
const unique=(array,field)=>{if(new Set(array.map(x=>x.id)).size!==array.length)throw Error('Duplicate '+field+' IDs.');return array};
export function actualDate(date){
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'1900-01-01'||date>'2200-12-31')return false;
  const d=new Date(date+'T00:00:00.000Z');
  return !isNaN(+d)&&d.toISOString().slice(0,10)===date;
}
export function localDate(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function shifted(date,n) {
  if(!actualDate(date)) throw Error('Date is invalid.');
  const d=new Date(date+'T00:00:00.000Z');
  d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
export function daysUntil(due,today=localDate()){
  if(!actualDate(due)||!actualDate(today))return null;
  return (Date.parse(due+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000;
}
export function readiness(obligation){
  const required=obligation.evidence.filter(e=>e.required);
  const missing=required.filter(e=>!e.checked||!e.reference);
  const ready=required.length>0 && missing.length===0;
  return {required:required.length,done:required.length-missing.length,missing:missing.map(e=>e.label),ready};
}
export const empty=()=>({version:VERSION,mode:'workspace',entities:[],obligations:[]});
export function validate(data){
  if(!data||typeof data!=='object'||data.version!==VERSION||!['demo','workspace'].includes(data.mode))throw Error('This is not a supported TaxPulse workspace backup.');
  const entities=unique(list(data.entities).map(e=>{
    if(!e||typeof e!=='object')throw Error('An organization is invalid.');
    const item={id:id(e.id),name:word(e.name,90,'Organization name',true),jurisdiction:word(e.jurisdiction,70,'Jurisdiction label',true)};
    // Optional on v1 backups. Old labels remain exactly as entered.
    if(e.countryCode!==undefined){
      if(typeof e.countryCode!=='string'||!/^[a-z]{2,3}$/.test(e.countryCode))throw Error('Organization country code is invalid.');
      item.countryCode=e.countryCode;
    }
    return item;
  }),'organization');
  const entitiesSet=new Set(entities.map(e=>e.id));
  const obligations=unique(list(data.obligations).map(o=>{
    if(!o||typeof o!=='object')throw Error('An obligation is invalid.');
    if(!entitiesSet.has(o.entityId))throw Error('An obligation has no matching organization.');
    if(!actualDate(o.due))throw Error('Due date is invalid.');
    if(!STATUSES.includes(o.status)||!TYPES.includes(o.type))throw Error('An obligation type or status is invalid.');
    const evidence=unique(list(o.evidence,30).map(e=>{
      if(!e||typeof e!=='object'||typeof e.required!=='boolean'||typeof e.checked!=='boolean')throw Error('An evidence item is invalid.');
      const reference=word(e.reference,240,'Evidence reference');
      if(e.checked&&!reference)throw Error('Add a reference before marking evidence checked.');
      return {id:id(e.id),label:word(e.label,100,'Evidence item',true),required:e.required,checked:e.checked,reference};
    }),'evidence');
    const item={id:id(o.id),entityId:id(o.entityId),title:word(o.title,100,'Obligation name',true),type:o.type,period:word(o.period,40,'Period',true),due:o.due,
      owner:word(o.owner,80,'Owner'),status:o.status,source:word(o.source,240,'Deadline source'),notes:word(o.notes,600,'Notes'),evidence};
    if(['ready','closed'].includes(item.status)&&!readiness(item).ready)throw Error('Complete and reference every required evidence item before marking ready or closed.');
    return item;
  }),'obligation');
  const normalized={version:VERSION,mode:data.mode,entities,obligations};
  if(new TextEncoder().encode(JSON.stringify(normalized,null,2)).length>MAX_BACKUP)throw Error('This workspace exceeds the 2 MB backup limit.');
  return normalized;
}
export function parseBackup(text){
  if(typeof text!=='string'||text.length>MAX_BACKUP||new TextEncoder().encode(text).byteLength>MAX_BACKUP)throw Error('The backup is over the 2 MB limit.');
  let data;try{data=JSON.parse(text)}catch{throw Error('This is not a valid JSON backup.')}
  return validate(data);
}
export function selectObligations(state,filter={}){
  const match=(filter.query||'').trim().toLowerCase();
  return state.obligations.filter(o=>{
    const entity=state.entities.find(e=>e.id===o.entityId);
    const target=[o.title,o.period,o.owner,o.type,entity?.name,entity?.jurisdiction].join(' ').toLowerCase();
    const n=daysUntil(o.due,filter.today);
    return (!match||target.includes(match))&&(!filter.entity||o.entityId===filter.entity)&&(!filter.status||o.status===filter.status)
      &&(!filter.window||(o.status!=='closed'&&(filter.window==='overdue'?n<0:filter.window==='upcoming'?n>=0&&n<=30:false)));
  }).sort((a,b)=>a.due.localeCompare(b.due)||a.title.localeCompare(b.title));
}
export function summary(state,today=localDate()){
  const active=state.obligations.filter(o=>o.status!=='closed');
  return {overdue:active.filter(o=>daysUntil(o.due,today)<0).length,due:active.filter(o=>{let n=daysUntil(o.due,today);return n>=0&&n<=30}).length,
  ready:active.filter(o=>o.status==='ready').length,missing:active.reduce((n,o)=>n+readiness(o).missing.length,0),active:active.length};
}
export function cell(value){
  let s=String(value??'');
  if(typeof value!=='number'&&/^[\u0000-\u0020]*[=+\-@\t\r\n＝＋－＠]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function csv(rows){return rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'}
export function handoffRows(state,selected,today=localDate()){
  return [['Organization','Jurisdiction label','Obligation','Type','Period','User-entered due date','Days from today','Deadline source','Owner','Workflow status','Required checked','Required total','Missing evidence','Evidence references','Notes'],
  ...selected.map(o=>{
    const e=state.entities.find(e=>e.id===o.entityId),r=readiness(o);
    return [e?.name,e?.jurisdiction,o.title,o.type,o.period,o.due,daysUntil(o.due,today),o.source,o.owner,STATUS_TEXT[o.status],r.done,r.required,
      r.required?r.missing.join(' | '):'No required evidence added',o.evidence.filter(x=>x.reference).map(x=>x.label+' = '+x.reference).join(' | '),o.notes];
  })];
}
export function demo(today=localDate()){
  const ent=[{id:'saffron',name:'Saffron Studio',jurisdiction:'India'},{id:'bluepine',name:'Bluepine Services',jurisdiction:'United Kingdom'},{id:'northline',name:'Northline Design',jurisdiction:'United States'},{id:'coast',name:'Coastline Studio',jurisdiction:'Australia'},{id:'marais',name:'Marais Workshop',jurisdiction:'France'},{id:'harbour',name:'Harbour Works',jurisdiction:'United Arab Emirates'}];
  const sample=[
    ['sample-a','saffron','GST review','Indirect tax','Sample month',4,'Meera','in-review',2],
    ['sample-b','saffron','Withholding workpapers','Payroll','Sample quarter',-3,'Arun','open',1],
    ['sample-c','bluepine','VAT evidence check','Indirect tax','Sample quarter',9,'Kiran','open',1],
    ['sample-d','northline','Estimated payment file','Income tax','Sample quarter',16,'Sam','ready',3],
    ['sample-e','saffron','Income tax pre-close','Income tax','Sample year',36,'Meera','open',0],
    ['sample-f','bluepine','Payroll review archive','Payroll','Prior sample period',-13,'Kiran','closed',3],
    ['sample-g','coast','Activity statement evidence','Indirect tax','Sample quarter',12,'Alex','open',1],
    ['sample-h','marais','Invoice status follow-up','Indirect tax','Sample month',6,'Camille','in-review',2],
    ['sample-i','harbour','VAT control totals','Indirect tax','Sample quarter',7,'Noor','open',1]
  ];
  const o=sample.map(([id,entityId,title,type,period,delta,owner,status,done])=>({
    id,entityId,title,type,period,due:shifted(today,delta),owner,status,source:'Fictional example; not a statutory date.',notes:'',
    evidence:['Books extract','Supporting records','Reconciliation notes'].map((label,i)=>({id:'sample-'+(i+1),label,required:true,checked:i<done,reference:i<done?'Demo ref '+(i+1):''}))
  }));
  return {version:VERSION,mode:'demo',entities:ent,obligations:o};
}
function splitCsv(raw,limit){
  if(typeof raw!=='string'||raw.length>2_000_000)throw Error('Each CSV must be under 2 MB.');
  const source=raw.replace(/^\uFEFF/,'');
  const rows=[];let row=[],value='',quoted=false,closed=false;
  const endCell=()=>{row.push(value);if(row.length>3)throw Error('CSV rows must contain three fields.');value='';closed=false;};
  const endRow=()=>{endCell();if(row.some(v=>v.trim()))rows.push(row);row=[];if(rows.length>limit+1)throw Error('Use at most '+limit.toLocaleString()+' records per file.');};
  for(let i=0;i<source.length;i++){
    const c=source[i];
    if(quoted){
      if(c==='"'){if(source[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}
      else value+=c;
    }else if(c===',')endCell();
    else if(c==='\n'||c==='\r'){if(c==='\r'&&source[i+1]==='\n')i++;endRow();}
    else if(c==='"'&&!value&&!closed)quoted=true;
    else if(closed||c==='"')throw Error('CSV quotation is invalid.');
    else value+=c;
    if(value.length>400)throw Error('A CSV field is too long.');
  }
  if(quoted)throw Error('A quoted CSV field did not close.');
  if(value||row.length||closed)endRow();
  return rows;
}
function normalizedAmount(s){
  const m=/^(-?)(\d{1,15})(?:\.(\d{1,6}))?$/.exec(s);
  if(!m)throw Error('Use a plain decimal amount with up to six decimal places.');
  const whole=m[2].replace(/^0+(?=\d)/,'');
  const frac=(m[3]||'').replace(/0+$/,'');
  return (whole==='0'&&!frac?'':m[1])+whole+(frac?'.'+frac:'');
}
export function parseRecords(raw,max=10000){
  const rows=splitCsv(raw,max);
  const headers=rows[0]?.map(v=>v.trim().toLowerCase());
  if(headers?.length!==3||headers.join(',')!=='reference,amount,currency')throw Error('Use exactly these headers, in order: reference,amount,currency.');
  return rows.slice(1).map((row,index)=>{
    try{
      if(row.length!==3)throw Error('Use three fields.');
      const reference=word(row[0],100,'Reference',true);
      if(/[\u0000-\u001F\u007F]/.test(reference))throw Error('Reference must fit on one line.');
      const amount=normalizedAmount(row[1].trim());
      const currency=row[2].trim().toUpperCase();
      if(!/^[A-Z]{3}$/.test(currency))throw Error('Use a three-letter currency label, such as INR.');
      return {reference,amount,currency,record:index+1};
    }catch(e){throw Error('Record '+(index+1)+': '+e.message);}
  });
}
export function compare(a,b){
  const group=(input)=>{const map=new Map();for(const r of input){const l=map.get(r.reference)||[];l.push(r);map.set(r.reference,l);}return map;};
  const A=group(a),B=group(b);
  return [...new Set([...A.keys(),...B.keys()])].sort((a,b)=>a.localeCompare(b)).map(reference=>{
    const left=A.get(reference)||[],right=B.get(reference)||[];
    let type='Match';
    if(left.length>1||right.length>1)type='Duplicate reference';
    else if(!left.length)type='Missing in A';
    else if(!right.length)type='Missing in B';
    else if(left[0].currency!==right[0].currency)type='Currency mismatch';
    else if(left[0].amount!==right[0].amount)type='Amount mismatch';
    return {reference,type,left,right};
  });
}
export const demoCsv=(side)=>side==='A'?'reference,amount,currency\nINV-001,1200.00,INR\nINV-002,530,INR\nINV-003,980,INR\nINV-004,250,INR\nINV-004,250,INR\nINV-006,100,USD\n':'reference,amount,currency\nINV-001,1200,INR\nINV-002,500,INR\nINV-004,250,INR\nINV-005,145,INR\nINV-006,100,EUR\n';
export function exceptionRows(results){
  const fmt=(list)=>list.map(r=>r.amount+' '+r.currency).join(' | ');
  const positions=(list)=>list.map(r=>r.record).join(' | ');
  return [['Reference','Exception','A record positions','A values','B record positions','B values'],...results.filter(x=>x.type!=='Match').map(x=>[x.reference,x.type,positions(x.left),fmt(x.left),positions(x.right),fmt(x.right)])];
}
