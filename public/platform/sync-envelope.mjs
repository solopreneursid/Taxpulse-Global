// Shape validation only; authentication of ciphertext is the client's responsibility.
export const MAX_ENVELOPE=180000;
const keys=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join(",")===k.slice().sort().join(",");
function base64(s,min,max){if(typeof s!=="string"||s.length>Math.ceil(max/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return false;try{const raw=atob(s);return raw.length>=min&&raw.length<=max&&btoa(raw)===s}catch{return false}}
export function validateEnvelope(raw){if(typeof raw!=="string"||raw.length>MAX_ENVELOPE)throw Error("Encrypted book exceeds limit.");const x=JSON.parse(raw);if(!keys(x,["schema","iterations","salt","iv","cipher"])||x.schema!==1||x.iterations!==600000||!base64(x.salt,16,16)||!base64(x.iv,12,12)||!base64(x.cipher,17,131088))throw Error("Invalid encrypted envelope.");return JSON.stringify(x)}
export function validateWrite(x){if(!keys(x,["expectedRevision","envelope"])||!Number.isSafeInteger(x.expectedRevision)||x.expectedRevision<0||x.expectedRevision>=2147483647)throw Error("Invalid sync revision.");return {expectedRevision:x.expectedRevision,envelope:x.envelope===null?null:validateEnvelope(x.envelope)}}
