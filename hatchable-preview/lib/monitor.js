import {sources} from './rules.js';
export async function scan(store, fetcher=fetch){
 return Promise.all(sources.map(async s=>{
 try {
 const gov=s.url.startsWith('https://www.gov.uk/');
 const url=gov?s.url.replace('https://www.gov.uk/','https://www.gov.uk/api/content/'):s.url;
 const response=await fetcher(url,{redirect:'follow',headers:{accept:gov?'application/json':'text/html'}});
 if(!response.ok)throw new Error('HTTP '+response.status);
 let body;
 if(gov){body=(await response.json()).details?.body;}
 else {const html=await response.text();body=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1];}
 if(typeof body!=='string')throw new Error('Expected official content region missing');
 const clean=body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
 if(clean.length<100||clean.length>1000000||/access denied|captcha|verify you are human/i.test(clean.slice(0,500)))throw new Error('Unexpected official content');
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(clean));
 const fingerprint=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
 return await store.observe(s.id,fingerprint);
 }catch(e){await store.fail(s.id,String(e.message).slice(0,180));return {source:s.id,state:'error'};}
 }));
}