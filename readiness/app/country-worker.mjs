import {pageCountry,exportCountry} from './country-review.mjs';
import {reviewCountryFiles} from './country-input.mjs';
let run;
self.onmessage=async({data:m})=>{
 const send=(type,data)=>self.postMessage({type,data});
 try{
   if(m.type==='review'){run=await reviewCountryFiles(m.a,m.b,m.options,text=>send('progress',text));send('ready',{summary:run.summary,page:pageCountry(run)});}
   else if(run&&m.type==='page')send('page',pageCountry(run,m.mode,m.offset));
   else if(run&&m.type==='export')send('export',exportCountry(run));
 }catch(error){send('error',error.message||'Could not review these files.');}
};
