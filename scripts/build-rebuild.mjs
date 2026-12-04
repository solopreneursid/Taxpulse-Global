import {mkdir,copyFile,writeFile,rm} from "node:fs/promises";
import {dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {countryPages} from "./rebuild-country-pages.mjs";
const root=fileURLToPath(new URL("../",import.meta.url)),src=join(root,"public"),dest=join(root,"dist-rebuild");
const files=[
 "rebuild/index.html","rebuild/style.css","rebuild/model.mjs","rebuild/ui.mjs",
 ...["global-tax","tax-calculator","england-income-core","england-income-rules","england-regular-nic","jurisdictions","advanced-tax","advanced-tax-extension","country-onboarding","england-rule-trust"].map(x=>"platform/"+x+".mjs"),
 ...["country","taxable-income","business-tax","primitives","us-filing-statuses","statutory-context","national-registry","payroll-registry","india-salary-registry","regional-registry"].map(x=>"tax-engine/engine/"+x+".mjs"),
 ...["IN","US","GB","CA","DE","AU","SG","AE"].map(x=>"tax-engine/rules/2026/"+x+".json"),
 ...["business-tax-2026","national-investment-2026","payroll-versions","india-salary-versions","regional-versions"].map(x=>"tax-engine/rules/"+x+".json")
];
await rm(dest,{recursive:true,force:true});
for(const file of files){const target=join(dest,file);await mkdir(dirname(target),{recursive:true});await copyFile(join(src,file),target);}
await copyFile(join(src,"rebuild/index.html"),join(dest,"index.html"));
for(const [path,html] of Object.entries(countryPages())){const target=join(dest,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,html);}
await writeFile(join(dest,"robots.txt"),"User-agent: *\nDisallow: /\n");
await writeFile(join(dest,"_headers"),"/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'\n");
console.log("Built isolated development preview in dist-rebuild; production authorization remains false.");
