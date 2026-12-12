import {CASES, FEEDBACK_OPTIONS, feedbackLink, runCase} from './cases.mjs';
const $ = id => document.getElementById(id);
const select = $('case'), status=$('status'), results=$('results'), rows=$('rows'), run=$('run'), choice=$('exceptions');
let active=null, report=null;
const setOptions=(el, entries)=>el.replaceChildren(...entries.map(([value,label])=>new Option(label,value)));
const groups = ['Cross-country tools','Country reviews','United States · State reviews'].map(label=>{
  const group=document.createElement('optgroup');group.label=label;select.append(group);return group;
});
for(const [id,meta] of Object.entries(CASES)){
  const group=id==='us'||id.startsWith('us-')?2:meta.name==='Any country'?0:1;
  groups[group].append(new Option(meta.name+' · '+meta.title,id));
}
for(const [id,map] of Object.entries(FEEDBACK_OPTIONS)){
  setOptions($(id),[['','Choose an answer'],...Object.entries(map)]);
  $(id).addEventListener('change',refreshFeedback);
}
function refreshFeedback(){
  const a=$('email'), note=$('feedback-readiness');
  const url=active&&report&&feedbackLink(active,{role:$('role').value,outcome:$('outcome').value,priority:$('priority').value});
  a.hidden=!url;
  if(url){a.href=url;note.textContent='Draft is for: '+CASES[active].title+' ('+CASES[active].name+').';}
  else {a.removeAttribute('href');note.textContent='Run an example and choose three answers to open a draft.';}
}
function updateCase(){
  $('case-detail').textContent=CASES[select.value]?.description||'Choose a case.';
  active=null;report=null;results.hidden=true;status.textContent='';rows.replaceChildren();refreshFeedback();
}
function paintRows(){
  const all=report.rows, flags=all.filter(x=>x.check);
  $('summary').textContent=flags.length+' to review · '+all.length+' total results · fictional records';
  const visible=choice.checked?flags:all;
  rows.replaceChildren(...visible.map(x=>{
    const tr=document.createElement('tr');
    for(const value of [x.ref,x.status,x.a||'Not present',x.b||'Not present']){
      const td=document.createElement('td');td.textContent=value;tr.append(td);
    }
    if(x.detail){const p=document.createElement('div');p.className='detail';p.textContent=x.detail;tr.children[1].append(p);}
    return tr;
  }));
}
select.addEventListener('change',updateCase);
choice.addEventListener('change',paintRows);
run.addEventListener('click',async()=>{
  const id=select.value;
  run.disabled=true;select.disabled=true;results.hidden=true;report=null;active=null;
  status.textContent='Running example…';refreshFeedback();
  try {
    report=await runCase(id);active=id;choice.checked=true;
    const m=CASES[id];
    for(const [el,txt] of [['tip',m.tip],['first',m.first],['second',m.second]])$(el).textContent=txt;
    const sources=$('sources'); sources.replaceChildren();
    if(report.sources?.length){
      sources.append(document.createTextNode('Official guidance: '));
      report.sources.forEach((source,i)=>{
        if(i)sources.append(document.createTextNode(' · '));
        const link=document.createElement('a');link.href=source.url;link.textContent=source.label;link.target='_blank';link.rel='noopener noreferrer';sources.append(link);
      });
    }
    sources.hidden=!report.sources?.length;
    paintRows();results.hidden=false;status.textContent='Example complete.';
    $('results-title').focus();
  } catch {status.textContent='This example couldn’t run. Refresh and try again.';}
  finally {run.disabled=false;select.disabled=false;refreshFeedback();}
});
$('download').addEventListener('click',()=>{
  if(!report||!active)return;
  const url=URL.createObjectURL(report.export()), a=document.createElement('a');
  a.href=url;a.download='taxpulse-fictional-'+active+'-review.csv';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
updateCase();
