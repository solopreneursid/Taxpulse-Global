import {COUNTRY_CATALOG,countryCards,countryOf,hasMarketScope} from './country-packs.mjs';
export const ALL='all',OTHER='other',SCOPE_KEY='taxpulse-workspace-country-v1';
export const cleanScope=x=>x===OTHER||Object.hasOwn(COUNTRY_CATALOG,x)?x:ALL;
export const scopeLabel=x=>COUNTRY_CATALOG[cleanScope(x)]?.country||(x===OTHER?'Other jurisdictions':'All countries');
export const scopeOptions=()=>[[ALL,'All countries'],...countryCards.map(p=>[p.id,p.country]),[OTHER,'Other jurisdictions']];
export const withinScope=(entity,scope)=>{
 const id=cleanScope(scope),p=countryOf(entity);
 return id===ALL||(id===OTHER?!p:p?.id===id);
};
export function scopedWorkspace(state,scope){
 if(cleanScope(scope)===ALL)return state;
 const entities=state.entities.filter(e=>withinScope(e,scope));
 const ids=new Set(entities.map(e=>e.id));
 return {...state,entities,obligations:state.obligations.filter(o=>ids.has(o.entityId))};
}
export function checklistFor(entity){
 const p=countryOf(entity);
 // State-limited prompts require an explicit regional label.
 return p?.checklist?.length&&hasMarketScope(p,entity)?p.checklist:[];
}
