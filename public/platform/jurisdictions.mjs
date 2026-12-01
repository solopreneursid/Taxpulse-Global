const registry=Object.freeze({IN:Object.freeze({name:"India",currency:"INR"}),US:Object.freeze({name:"United States",currency:"USD"}),GB:Object.freeze({name:"United Kingdom",currency:"GBP"})});
export function jurisdiction(code){if(!Object.hasOwn(registry,code))throw Error("Unsupported jurisdiction.");return registry[code]}
export function isoDate(s){if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<"2000-01-01"||s>"2100-12-31")throw Error("Invalid date.");const d=new Date(s+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==s)throw Error("Invalid date.");return s}
export function period(start,end){isoDate(start);isoDate(end);if(start>=end)throw Error("Invalid effective period.");return {start,end}}
export const supportedMarkets=Object.freeze(Object.keys(registry));
