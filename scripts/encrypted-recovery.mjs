import {createCipheriv,createDecipheriv,randomBytes,createHash} from "node:crypto";
import {readFile,writeFile,stat} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const magic=Buffer.from("TPBACKUP1");
const maxBytes=64*1024*1024;
const sha=v=>createHash("sha256").update(v).digest("hex");
function checkKey(key){if(!Buffer.isBuffer(key)||key.length!==32)throw Error("A 32-byte backup key is required.")}
export function encryptBackup(bytes,key){
 checkKey(key);if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>maxBytes)throw Error("Invalid backup size.");
 const nonce=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key,nonce);cipher.setAAD(magic);
 return Buffer.concat([magic,nonce,cipher.update(bytes),cipher.final(),cipher.getAuthTag()]);
}
export function decryptBackup(bytes,key){
 checkKey(key);if(!Buffer.isBuffer(bytes)||bytes.length<=magic.length+28||bytes.length>maxBytes+magic.length+28||!bytes.subarray(0,magic.length).equals(magic))throw Error("Invalid backup envelope.");
 const nonce=bytes.subarray(magic.length,magic.length+12),tag=bytes.subarray(-16),ciphertext=bytes.subarray(magic.length+12,-16);
 const cipher=createDecipheriv("aes-256-gcm",key,nonce);cipher.setAAD(magic);cipher.setAuthTag(tag);
 return Buffer.concat([cipher.update(ciphertext),cipher.final()]);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const [mode,input,output]=process.argv.slice(2);if(!["encrypt","decrypt"].includes(mode)||!input||!output||resolve(input)===resolve(output))throw Error("Use encrypt|decrypt <input-file> <new-output-file>.");
 const keyText=process.env.TAXPULSE_BACKUP_KEY_HEX;if(typeof keyText!=="string"||!/^[0-9a-fA-F]{64}$/.test(keyText))throw Error("Set a 32-byte key through a protected secret, not a command argument.");
 const info=await stat(input);if(!info.isFile()||info.size>maxBytes+magic.length+28)throw Error("Invalid input file.");
 const key=Buffer.from(keyText,"hex");try{const data=await readFile(input);const result=mode==="encrypt"?encryptBackup(data,key):decryptBackup(data,key);await writeFile(output,result,{flag:"wx",mode:0o600});console.log(JSON.stringify({mode,outputBytes:result.length,sha256:sha(result)}));}finally{key.fill(0);}
 }catch(e){console.error("Backup operation failed:",e.message);process.exitCode=1;}
}
