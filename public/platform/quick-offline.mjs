const PREFIX="taxpulse-quick-offline-";
export function initOffline(){
const $=id=>document.getElementById(id),enable=$("offline-enable"),remove=$("offline-remove"),update=$("offline-update"),install=$("offline-install"),status=$("offline-status");if(!enable)return;
if(!("serviceWorker" in navigator)||!("caches" in window)){status.textContent="Offline access is not supported in this browser.";enable.disabled=true;return}
let reg=null,prompt=null,busy=false;
const say=s=>status.textContent=s;
function display(){const active=!!reg?.active;enable.hidden=active||busy||!!reg?.installing;remove.hidden=!reg;update.hidden=!reg?.waiting;install.hidden=!active||!prompt;if(reg?.waiting)say("Update ready. Close all TaxPulse tabs and reopen to use the new release. Unsaved inputs will be lost.");else if(active)say("Offline calculators available. "+(navigator.onLine?"Online.":"Currently offline.")+" Your numbers are not cached.");else if(!busy)say("Offline access is off. Enable it to download the public quick tools.")}
function watch(r){reg=r;const observe=w=>w?.addEventListener("statechange",()=>{if(w.state==="installed"||w.state==="activated")display();if(w.state==="redundant"&&!r.active){busy=false;display();say("Offline download failed. Online tools still work.")}});observe(r.installing);r.addEventListener("updatefound",()=>observe(r.installing));display()}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();prompt=e;display()});window.addEventListener("appinstalled",()=>{prompt=null;display()});
navigator.serviceWorker.addEventListener("controllerchange",()=>{display()});
for(const name of ["online","offline"])window.addEventListener(name,()=>{display();if(navigator.onLine)reg?.update().catch(()=>{})});
enable.addEventListener("click",async()=>{if(busy)return;busy=true;enable.disabled=true;say("Downloading public calculator files…");try{const r=await navigator.serviceWorker.register("/quick-sw.js",{scope:"/",updateViaCache:"none"});watch(r)}catch{say("Offline setup failed. Continue online.")}finally{busy=false;enable.disabled=false;display()}});
remove.addEventListener("click",async()=>{if(busy)return;busy=true;try{await reg?.unregister();for(const k of await caches.keys())if(k.startsWith(PREFIX))await caches.delete(k);reg=null;location.reload()}catch{say("Could not clear offline files. Use browser site-data settings.")}finally{busy=false}});
update.textContent="How to apply update";update.addEventListener("click",()=>say("Close all TaxPulse tabs (including this one), then reopen. This prevents mixing old and new calculator files. Save anything important first."));
install.addEventListener("click",async()=>{if(!prompt)return;const p=prompt;prompt=null;try{await p.prompt();await p.userChoice}catch{}display()});
navigator.serviceWorker.getRegistration("/").then(r=>{if(r&&[r.active,r.waiting,r.installing].some(w=>w?.scriptURL===new URL("/quick-sw.js",location.origin).href)){watch(r);if(navigator.onLine)r.update().catch(()=>{})}else display()}).catch(()=>say("Offline access unavailable."));
}
