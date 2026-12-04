import {rules,sources} from './registry.js';
export {rules,sources};
export function calculate(id,raw) {
 const r=rules.find(x=>x.id===id);
 if(!r) throw new Error('Unsupported tax rule');
 if(typeof raw!=='string'||!/^\d{1,10}(\.\d{1,2})?$/.test(raw))throw new Error('Enter a non-negative amount with at most two decimal places.');
 let cents=Math.round(Number(raw)*100);
 if(cents>r.limit*100)throw new Error('Amount exceeds supported limit: '+r.limit);
 if(r.adjustments.rounding) cents=Math.round(cents/(r.adjustments.rounding*100))*(r.adjustments.rounding*100);
 let lower=0, numerator=0;
 const lines=[];
 for(const [upper,rate] of r.bands){
 const cap=upper===null?cents:Math.min(cents,upper*100);
 const slice=Math.max(0,cap-lower);
 if(slice>0){const n=slice*rate;numerator+=n;lines.push({label:rate+'% on '+(slice/100).toFixed(2),amount:n/10000});}
 if(upper===null||cap===cents)break;
 lower=upper*100;
 }
 let base=numerator/10000,tax=base;
 if(r.adjustments.rebate){
 const income=cents/100;
 const {threshold,maximum,marginal}=r.adjustments.rebate; const rebate=income<=threshold?Math.min(base,maximum):marginal?Math.max(0,base-(income-threshold)):0;
 tax-=rebate;if(rebate)lines.push({label:'Section 87A rebate / marginal relief',amount:-rebate});
 }
 if(r.adjustments.surcharge){const surcharge=tax*r.adjustments.surcharge/100;tax+=surcharge;lines.push({label:'Surcharge ('+r.adjustments.surcharge+'%)',amount:surcharge});}
 if(r.adjustments.cess){const cess=tax*r.adjustments.cess/100;tax+=cess;lines.push({label:'Health and education cess ('+r.adjustments.cess+'%)',amount:cess});const rounded=Math.round(tax/r.adjustments.rounding)*r.adjustments.rounding;if(Math.abs(rounded-tax)>.00001)lines.push({label:'Statutory rounding',amount:rounded-tax});tax=rounded;}
 else tax=Math.round(numerator/100)/100;
 return {rule:r.id,revision:r.revision,period:r.period,currency:r.currency,taxable:cents/100,tax,effectiveRate:cents?tax/(cents/100)*100:0,lines:lines.map(x=>({...x,amount:Math.round(x.amount*100)/100})),source:sources.find(x=>x.id===r.source),scope:r.scope,preview:true};
}