import {inspectCsv,reconcileBulk,makeBenchmark,pageBulk,exportBulk} from './bulk-csv.mjs';

let report=null,busy=false;
const send=(type,details={})=>self.postMessage({type,...details});
self.onmessage=async ({data:m})=>{
  if(!m||typeof m.type!=='string')return;
  if(m.type==='inspect'){
    try{send('header',{side:m.side,request:m.request,headers:await inspectCsv(m.file,m.opts)});}
    catch(e){send('header-error',{side:m.side,request:m.request,message:e.message});}
    return;
  }
  if(m.type==='page'||m.type==='export'){
    if(!report||busy)return;
    try{
      if(m.type==='page')send('page',{request:m.request,...pageBulk(report,m.options)});
      else send('download',{kind:m.kind,blob:exportBulk(report,m.kind)});
    }catch(e){send('error',{message:e.message});}
    return;
  }
  if(busy||!['run','benchmark'].includes(m.type))return;
  report=null;busy=true;
  try{
    if(m.type==='benchmark')send('progress',{side:'Sample',bytes:0,total:0});
    const data=m.type==='benchmark'?makeBenchmark():m;
    report=await reconcileBulk(data.a,data.b,data.setup,p=>send('progress',p));
    send('completed',{summary:report.summary,sample:m.type==='benchmark'});
  }catch(e){send('error',{message:e.message});}
  finally{busy=false;}
};
