import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
// Lightweight source check, not a substitute for GitHub secret scanning or a penetration test.
const forbidden=[
 /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
 /AIza[0-9A-Za-z_-]{35}/,
 /gh[pousr]_[A-Za-z0-9]{30,}/,
 /github_pat_[A-Za-z0-9_]{40,}/,
 /ya29\.[A-Za-z0-9_-]{20,}/,
 /"type"\s*:\s*"service_account"/
];
let count=0;
async function scan(dir){
 for(const e of await readdir(dir,{withFileTypes:true})){
  if(['dist','node_modules','.git'].includes(e.name))continue;
  const p=join(dir,e.name);
  if(e.isDirectory())await scan(p);else{
   if(['.clasp.json','.clasprc.json','.env'].includes(e.name)||/\.(pem|key|p12)$/.test(e.name))throw Error('Unexpected credentials file: '+p);
   if(!/\.(gs|html|js|mjs|json|md|yml|yaml|txt)$/.test(e.name)||p==='scripts/security-check.mjs')continue;
   const s=await readFile(p,'utf8');count++;
   if(forbidden.some(re=>re.test(s)))throw Error('Potential secret in '+p);
  }
 }
}
for(const dir of ['src','tests','docs','scripts','.github'])await scan(dir);
console.log('Lightweight credential-pattern scan passed ('+count+' files).');
