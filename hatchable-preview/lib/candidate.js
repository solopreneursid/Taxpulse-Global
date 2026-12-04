export const candidateSources=[
'https://www.gov.uk/vat-rates',
'https://www.legislation.gov.uk/ukpga/1994/23/section/2'
];
export function extractVat(guide,law){
 const strip=x=>x.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/\s+/g,' ');
 const rates=[...strip(guide).matchAll(/Standard rate\s+(\d+(?:\.\d+)?)\s*%/gi)].map(x=>Number(x[1]));
 const legal=[...strip(law).matchAll(/VAT shall be charged at the rate of\s*(?:\[?\s*F\d+\s*)?(\d+(?:\.\d+)?)\s+per cent/gi)].map(x=>Number(x[1]));
 if(rates.length!==1||legal.length!==1||rates[0]!==legal[0]||rates[0]<0||rates[0]>100)throw new Error('No unique corroborated rate');
 return rates[0];
}
export async function candidate(fetcher=fetch){
 const urls=['https://www.gov.uk/api/content/vat-rates',candidateSources[1]];
 const [a,b]=await Promise.all(urls.map(u=>fetcher(u,{redirect:'error'})));
 if(!a.ok||!b.ok)throw new Error('Official source unavailable');
 const guide=(await a.json()).details?.body,law=await b.text();
 if(typeof guide!=='string'||law.length>2000000)throw new Error('Unexpected evidence format');
 const rate=extractVat(guide,law);
 const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
 return {ruleId:'uk-vat-2026',rate,evidence:[{url:candidateSources[0],sha256:await hash(guide)},{url:candidateSources[1],sha256:await hash(law)}],status:'candidate-only',effectiveDate:null,observedAt:new Date().toISOString()};
}