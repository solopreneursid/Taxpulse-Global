import {parseBackup, validate, MAX_BACKUP} from './model.mjs';

const encoder = new TextEncoder();
const kind = 'taxpulse-workspace-encrypted';
const context = encoder.encode(kind + ':v1:PBKDF2-SHA256:600000:AES-256-GCM');
const iterations = 600_000;
const tagBytes = 16;
export const MAX_ENCRYPTED_BACKUP = 4 * Math.ceil((MAX_BACKUP + tagBytes) / 3) + 512;
const badFormat = 'This is not a supported encrypted TaxPulse backup.';
const base64Pattern = /^[A-Za-z0-9+/]+={0,2}$/;

function encode(bytes) {
  let value = '';
  for (let i = 0; i < bytes.length; i += 8192) value += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(value);
}
function decode(value, min, max) {
  if (typeof value !== 'string' || value.length % 4 || value.length > 4 * Math.ceil(max / 3) ||
      value.length < 4 * Math.ceil(min / 3) || !base64Pattern.test(value)) throw Error(badFormat);
  let decoded;
  try { decoded = atob(value); } catch { throw Error(badFormat); }
  if (decoded.length < min || decoded.length > max || btoa(decoded) !== value) throw Error(badFormat);
  return Uint8Array.from(decoded, c => c.charCodeAt(0));
}
function cryptoAPI() {
  if (!globalThis.crypto?.subtle) throw Error('Encrypted backups require an up-to-date browser over HTTPS.');
  return globalThis.crypto;
}
function passwordBytes(passphrase) {
  if (typeof passphrase !== 'string' || !passphrase.trim() || passphrase.length > 256) throw Error('Enter the backup passphrase (up to 256 characters).');
  return encoder.encode(passphrase);
}
async function keyFor(crypto, bytes, salt, usage) {
  try {
    const base = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', salt, iterations}, base,
      {name:'AES-GCM', length:256}, false, [usage]);
  } finally { bytes.fill(0); }
}
function algorithm(iv) {
  return {name:'AES-GCM', iv, additionalData:context, tagLength:tagBytes * 8};
}

export async function sealWorkspace(state, passphrase) {
  const snapshot = validate(state);
  if (typeof passphrase !== 'string' || [...passphrase.trim()].length < 16) throw Error('Use a unique backup passphrase of at least 16 characters.');
  const crypto = cryptoAPI();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(crypto, passwordBytes(passphrase), salt, 'encrypt');
  const bytes = encoder.encode(JSON.stringify(snapshot));
  try {
    const ciphertext = await crypto.subtle.encrypt(algorithm(iv), key, bytes);
    return JSON.stringify({format:kind, version:1, salt:encode(salt), iv:encode(iv), ciphertext:encode(new Uint8Array(ciphertext))});
  } finally { bytes.fill(0); }
}

export function inspectBackup(text) {
  if (typeof text !== 'string' || text.length > MAX_ENCRYPTED_BACKUP || encoder.encode(text).byteLength > MAX_ENCRYPTED_BACKUP) {
    throw Error('This backup exceeds the file size limit.');
  }
  let item;
  try { item = JSON.parse(text); }
  catch { throw Error('This is not a valid TaxPulse backup.'); }
  if (item?.format !== kind) return {encrypted:false, state:parseBackup(text)};
  if (item.version !== 1 || Object.keys(item).length !== 5) throw Error(badFormat);
  return {encrypted:true, salt:decode(item.salt,16,16), iv:decode(item.iv,12,12),
    ciphertext:decode(item.ciphertext,tagBytes+1, MAX_BACKUP+tagBytes)};
}

export async function openWorkspace(backup, passphrase) {
  if (!backup?.encrypted) throw Error(badFormat);
  const crypto = cryptoAPI();
  const key = await keyFor(crypto, passwordBytes(passphrase), backup.salt, 'decrypt');
  let payload;
  try {
    payload = await crypto.subtle.decrypt(algorithm(backup.iv), key, backup.ciphertext);
  } catch { throw Error('The passphrase is incorrect or the backup was changed. Nothing was restored.'); }
  const bytes = new Uint8Array(payload);
  try { return parseBackup(new TextDecoder('utf-8',{fatal:true}).decode(bytes)); }
  finally { bytes.fill(0); }
}
