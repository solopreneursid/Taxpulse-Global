export const currencies=Object.freeze({INR:2,USD:2,GBP:2});
const MAX=10n**15n;
export function money(currency,minor){
 if(!Object.hasOwn(currencies,currency)||typeof minor!=="bigint"||minor>MAX||minor< -MAX)throw Error("Unsupported currency or amount outside range.");
 return Object.freeze({currency,minor});
}
export function parseMoney(currency,input){
 if(!Object.hasOwn(currencies,currency)||typeof input!=="string"||!/^\d{1,12}(\.\d{1,2})?$/.test(input))throw Error("Enter a non-negative decimal with at most two fractional digits.");
 const [whole,fraction=""]=input.split(".");return money(currency,BigInt(whole)*100n+BigInt(fraction.padEnd(2,"0")));
}
export function add(a,b){if(a.currency!==b.currency)throw Error("Currency mismatch; provide an explicit conversion first.");return money(a.currency,a.minor+b.minor)}
export function subtract(a,b){return add(a,money(b.currency,-b.minor))}
export function multiply(a,n){if(!Number.isSafeInteger(n)||n<0||n>600)throw Error("Invalid period multiplier.");return money(a.currency,a.minor*BigInt(n))}
export function encode(a){return {currency:a.currency,minor:a.minor.toString()}}
export function decimal(a){const n=a.minor<0n?-a.minor:a.minor;return (a.minor<0n?"-":"")+(n/100n).toString()+"."+(n%100n).toString().padStart(2,"0")}
export function format(a){const [whole,fraction]=decimal(a).split(".");return a.currency+" "+whole.replace(/\B(?=(\d{3})+(?!\d))/g,",")+"."+fraction}
