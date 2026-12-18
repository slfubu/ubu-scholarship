import { mkdir, readdir, copyFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
const output='dist';
await rm(output,{recursive:true,force:true});await mkdir(output);
const names=new Set();
for(const dir of ['src/backend','src/frontend']){
 for(const name of await readdir(dir)){
  if(!/\.(gs|html)$/.test(name))throw new Error('Unexpected file: '+name);
  if(names.has(name))throw new Error('Duplicate GAS filename '+name);names.add(name);
  await copyFile(join(dir,name),join(output,name));
 }
}
await copyFile('src/appsscript.json',join(output,'appsscript.json'));
console.log('Built '+(names.size+1)+' files in dist/');
