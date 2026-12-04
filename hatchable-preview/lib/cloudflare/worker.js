import {rules,sources,calculate} from '../rules.js';
import {scan} from '../monitor.js';
import {createStore} from './d1-store.js';
import {candidateJob} from './candidate-job.js';
const headers={'Content-Type':'application/json;charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
export default {
 async fetch(request,env){
 const path=new URL(request.url).pathname;
 try{
 if(path==='/api/catalog'){if(request.method!=='GET')return json({error:'Method not allowed'},405);return json({rules,sources,status:await createStore(env.DB).list(),release:'Research preview — not filing-approved'});}
 if(path==='/api/calculate'){
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required'},415);
 const reader=request.body?.getReader();if(!reader)return json({error:'Body required'},400);
 let size=0,raw='';const decoder=new TextDecoder();
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return json({error:'Body too large'},413);}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();
 try{const input=JSON.parse(raw);if(input?.confirmed!==true)throw new Error('Confirm the scope first');return json(calculate(input.rule,input.amount));}catch(e){return json({error:e.message},400);}
 }
 if(path.startsWith('/api/'))return json({error:'Not found'},404);
 const response=await env.ASSETS.fetch(request);
 const result=new Response(response.body,response);
 result.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 result.headers.set('X-Content-Type-Options','nosniff');result.headers.set('Referrer-Policy','no-referrer');return result;
 }catch{return json({error:'Service unavailable'},503);}
 },
 async scheduled(event,env,ctx){ctx.waitUntil(event.cron==='30 4 * * *'?candidateJob(env.DB):scan(createStore(env.DB),(url,options)=>fetch(url,{...options,signal:AbortSignal.timeout(15000)})));}
};