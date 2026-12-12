import {inspectGSTBooks} from './gst-preset.mjs';
import {GST_BYTES,runGST,pageGST,exportGST} from './gst-review.mjs';

let current=null;
self.onmessage=async({data:m})=>{
 const reply=(type,extra={})=>self.postMessage({type,id:m.id,...extra});
 try{
   if(m.type==='drop'){current=null;}
   else if(m.type==='inspect'){
     if(!m.file?.size||m.file.size>GST_BYTES)throw Error('Choose a non-empty CSV or TSV no larger than 24 MiB.');
     reply('headers',{data:await inspectGSTBooks(m.file,m.options)});
   }else if(m.type==='run'){
     current=null;
     const result=await runGST(m.a,m.b,m.options,message=>reply('progress',{message}));
     current={id:m.id,result};
     reply('summary',{summary:result.summary,page:pageGST(result)});
   }else if(m.type==='page'&&current?.id===m.run)reply('page',{page:pageGST(current.result,m.options)});
   else if(m.type==='export'&&current?.id===m.run)reply('export',{blob:exportGST(current.result)});
 }catch(e){reply('error',{operation:m.type,message:e instanceof Error?e.message:'The file could not be reviewed.'});}
};
