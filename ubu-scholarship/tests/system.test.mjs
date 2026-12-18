import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
const source=fs.readdirSync('src/backend').filter(x=>x.endsWith('.gs')).map(x=>fs.readFileSync('src/backend/'+x,'utf8')).join('\n');
const clone=x=>JSON.parse(JSON.stringify(x));
function harness(){
 let active='owner@example.edu',effective=active,locked=false,kmsDown=false;
 const properties={SHEET_ID:'sheet',DRIVE_FOLDER_ID:'folder',OWNER_EMAIL:active,ALLOWED_DOMAIN:'example.edu',KMS_KEY:'projects/demo/locations/global/keyRings/ring/cryptoKeys/key',INSTANCE_ID:'test-instance'};
 const sheets=new Map(),cache=new Map(),files=new Map(),key=crypto.randomBytes(32);
 const person=email=>({getEmail:()=>email});
 function sheet(name){
  const data=[];return {data,getLastRow:()=>data.length,setFrozenRows(){},getRange(row,col,rows,cols){
   return {getValues:()=>Array.from({length:rows},(_,i)=>Array.from({length:cols},(_,j)=>data[row+i-1]?.[col+j-1]??'')),
    setValues(v){v.forEach((line,i)=>{data[row+i-1]??=[];line.forEach((v,j)=>data[row+i-1][col+j-1]=v);});return this;},setNumberFormat(){return this;},setFontWeight(){return this;}};
  }};
 }
 const ss={getSheetByName:n=>sheets.get(n)||null,insertSheet:n=>{const s=sheet(n);sheets.set(n,s);return s;}};
 function driveObj(id){return {getId:()=>id,getOwner:()=>person(properties.OWNER_EMAIL),getSharingAccess:()=> 'PRIVATE',getEditors:()=>[],getViewers:()=>[],isTrashed:()=>false};}
 const folder={...driveObj('folder'),createFile(blob){const id=crypto.randomUUID(),f={...driveObj(id),getBlob:()=>blob,getMimeType:()=> 'application/pdf',getSize:()=>blob.getBytes().length,getParents:()=>{let i=0;return {hasNext:()=>i===0,next:()=>{i++;return folder;}}}};files.set(id,f);return f;}};
 function blob(bytes){const b=Buffer.from(bytes);return {getDataAsString:()=>b.toString('utf8'),getBytes:()=>[...b]};}
 const c=vm.createContext({console:{log(){},warn(){},error(){}},PropertiesService:{getScriptProperties:()=>({getProperties:()=>properties})},Session:{getActiveUser:()=>person(active),getEffectiveUser:()=>person(effective)},SpreadsheetApp:{openById:()=>ss,flush(){}},LockService:{getScriptLock:()=>({tryLock(){if(locked)return false;locked=true;return true;},releaseLock(){locked=false;}})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k)||null,put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},
 DriveApp:{Access:{PRIVATE:'PRIVATE'},getFolderById:()=>folder,getFileById:id=>id==='sheet'?driveObj(id):files.get(id)},
 Utilities:{getUuid:()=>crypto.randomUUID(),Charset:{UTF_8:'UTF-8'},DigestAlgorithm:{SHA_256:'SHA_256'},base64Encode:x=>Buffer.from(x).toString('base64'),base64Decode:x=>[...Buffer.from(x,'base64')],base64EncodeWebSafe:x=>Buffer.from(x).toString('base64url'),computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()],newBlob:blob},
 ScriptApp:{getOAuthToken:()=> 'mock-owner-token'},
 UrlFetchApp:{fetch(url,options){
   assert.match(url,/^https:\/\/cloudkms.googleapis.com\/v1\//);assert.equal(options.followRedirects,false);
   const p=JSON.parse(options.payload),aad=Buffer.from(p.additionalAuthenticatedData,'base64');let status=200,result;
   try{
    if(kmsDown)throw Error('network');
    if(url.endsWith(':encrypt')){
     const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(aad);const ct=Buffer.concat([cipher.update(Buffer.from(p.plaintext,'base64')),cipher.final()]);
     result={ciphertext:Buffer.concat([iv,cipher.getAuthTag(),ct]).toString('base64')};
    }else{
     const ct=Buffer.from(p.ciphertext,'base64'),dec=crypto.createDecipheriv('aes-256-gcm',key,ct.subarray(0,12));dec.setAAD(aad);dec.setAuthTag(ct.subarray(12,28));result={plaintext:Buffer.concat([dec.update(ct.subarray(28)),dec.final()]).toString('base64')};
    }
   }catch{status=400;result={error:'mock error'};}
   return {getResponseCode:()=>status,getContentText:()=>JSON.stringify(result)};
 }}
 });
 vm.runInContext(source,c);c.setup_();
 function call(op,payload={},token){return clone(c.api({operation:op,payload,token}));}
 function login(email=active){active=email;return call('auth.profile');}
 const own=login().data.token;
 function admin(op,p={}){active=properties.OWNER_EMAIL;return call(op,p,own);}
 return {c,sheets,files,cache,call,admin,login,own,setActive:x=>active=x,setEffective:x=>effective=x,down:x=>kmsDown=x};
}
const data={code:'SCH-001',name:'ทุนตัวอย่าง',address:'secret address',postalCode:'01234',email:'fund@example.edu',website:'https://example.edu'};
const success=r=>{assert.equal(r.ok,true,JSON.stringify(r));return r.data;};
const failure=(r,code)=>{assert.equal(r.ok,false,JSON.stringify(r));assert.equal(r.error.code,code);};
test('setup, create, search, get, update, archive/restore, print and audit',()=>{
 const h=harness(),id=success(h.admin('scholarship.create',data)).id;
 assert.equal(success(h.admin('scholarship.search',{query:'sch',mode:'code'})).total,1);
 assert.equal(success(h.admin('scholarship.search',{query:'ทุน',mode:'name'})).total,1);
 const d=success(h.admin('scholarship.get',{id}));assert.equal(d.record.postalCode,'01234');assert.equal(d.record.address,data.address);
 assert.ok(!JSON.stringify(h.sheets.get('SCHOLARSHIPS').data).includes('secret address'));
 failure(h.admin('scholarship.create',data),'DUPLICATE');
 success(h.admin('scholarship.update',{...data,name:'ทุนใหม่',id,version:1}));
 failure(h.admin('scholarship.update',{...data,id,version:1}),'CONFLICT');
 success(h.admin('detail.save',{id,notes:'private note',version:0}));
 assert.ok(!JSON.stringify(h.sheets.get('SCHOLARSHIP_DETAILS').data).includes('private note'));
 failure(h.admin('detail.save',{id,notes:'stale',version:0}),'CONFLICT');
 assert.equal(success(h.admin('scholarship.get',{id})).details.notes,'private note');
 assert.equal(success(h.admin('print.envelope',{id})).postalCode,'01234');
 assert.equal(h.sheets.get('PRINT_LOGS').data.length,2);
 success(h.admin('scholarship.archive',{id,version:2}));
 failure(h.admin('scholarship.get',{id}),'NOT_FOUND');
 assert.equal(success(h.admin('scholarship.search',{archived:true})).total,1);
 success(h.admin('scholarship.restore',{id,version:3}));
 assert.equal(success(h.admin('scholarship.get',{id})).record.version,4);
 assert.ok(success(h.admin('audit.list')).total>15);
 assert.ok(!JSON.stringify(h.sheets.get('AUDIT_LOGS').data).includes('secret address'));
});
test('deny empty/external/unknown user and wrong deployment identity',()=>{
 const h=harness();
 for(const email of ['', 'owner@example.edu.evil.test','unknown@example.edu','outside@gmail.com'])failure(h.login(email),'DENIED');
 h.setEffective('wrong@example.edu');failure(h.login('owner@example.edu'),'DENIED');
});
test('role matrix and token bound to actor, revocation and internal notes private',()=>{
 const h=harness(),id=success(h.admin('scholarship.create',data)).id;
 success(h.admin('detail.save',{id,notes:'private',version:0}));
 success(h.admin('users.save',{email:'viewer@example.edu',role:'VIEWER',status:'ACTIVE'}));
 const viewer=success(h.login('viewer@example.edu')).token;
 failure(h.call('scholarship.get',{id},h.own),'SESSION');
 assert.equal(success(h.call('scholarship.get',{id},viewer)).details,null);
 failure(h.call('scholarship.create',data,viewer),'DENIED');
 failure(h.call('attachment.download',{id,attachmentId:id},viewer),'DENIED');
 failure(h.call('audit.list',{},viewer),'DENIED');
 success(h.admin('users.save',{email:'viewer@example.edu',role:'VIEWER',status:'DISABLED'}));
 h.setActive('viewer@example.edu');failure(h.call('scholarship.get',{id},viewer),'DENIED');
 failure(h.admin('users.save',{email:'owner@example.edu',role:'VIEWER',status:'DISABLED'}),'DENIED');
});
test('PDF and link attachments: max 10, binding, removal, no direct Drive IDs',()=>{
 const h=harness(),id=success(h.admin('scholarship.create',data)).id,other=success(h.admin('scholarship.create',{...data,code:'SCH-002'})).id;
 const pdf=Buffer.from('%PDF-1.7\nmock test file').toString('base64');
 failure(h.admin('attachment.add',{id,title:'bad',kind:'PDF',base64:Buffer.from('not PDF file').toString('base64')}),'VALIDATION');
 failure(h.admin('attachment.add',{id,title:'bad',kind:'LINK',url:'javascript:alert(1)'}),'VALIDATION');
 const aid=success(h.admin('attachment.add',{id,title:'ประกาศ',kind:'PDF',base64:pdf})).id;
 assert.equal(success(h.admin('attachment.download',{id,attachmentId:aid})).base64,pdf);
 failure(h.admin('attachment.download',{id:other,attachmentId:aid}),'NOT_FOUND');
 for(let i=0;i<9;i++)success(h.admin('attachment.add',{id,title:'เอกสาร '+i,kind:'LINK',url:'https://example.edu/test'}));
 failure(h.admin('attachment.add',{id,title:'excess',kind:'LINK',url:'https://example.edu'}),'LIMIT');
 const d=success(h.admin('scholarship.get',{id}));assert.equal(d.attachments.length,10);
 assert.ok(!JSON.stringify(d).includes([...h.files.keys()][0]));
 success(h.admin('attachment.remove',{id,attachmentId:aid}));failure(h.admin('attachment.download',{id,attachmentId:aid}),'NOT_FOUND');
 assert.equal(success(h.admin('scholarship.get',{id})).attachments.length,9);
});
test('server validation, formula safety, prototype routes and KMS fail closed',()=>{
 const h=harness();failure(h.admin('constructor'),'DENIED');failure(h.admin('__proto__'),'DENIED');
 failure(h.admin('scholarship.create',{...data,postalCode:'1234'}),'VALIDATION');
 failure(h.admin('scholarship.create',{...data,email:'bad'}),'VALIDATION');
 failure(h.admin('scholarship.create',{...data,website:'http://example.edu'}),'VALIDATION');
 const id=success(h.admin('scholarship.create',{...data,name:'=IMPORTDATA("https://evil.test")'})).id;
 assert.ok(h.sheets.get('SCHOLARSHIPS').data[1][2].startsWith('v:='));
 assert.equal(success(h.admin('scholarship.get',{id})).record.name,'=IMPORTDATA("https://evil.test")');
 h.down(true);failure(h.admin('scholarship.get',{id}),'CRYPTO');failure(h.admin('scholarship.create',{...data,code:'NEW'}),'CRYPTO');
 assert.equal(h.sheets.get('SCHOLARSHIPS').data.length,2);
});
test('AAD rejects ciphertext swap; no unencrypted fallback',()=>{
 const h=harness(),a=success(h.admin('scholarship.create',data)).id,b=success(h.admin('scholarship.create',{...data,code:'DIFFERENT'})).id;
 const sheet=h.sheets.get('SCHOLARSHIPS').data;sheet[2][3]=sheet[1][3];
 failure(h.admin('scholarship.get',{id:b}),'CRYPTO');success(h.admin('scholarship.get',{id:a}));
});
test('rate limiting and invalid token',()=>{
 const h=harness();failure(h.call('scholarship.search',{},'wrong'),'SESSION');
 for(let i=0;i<59;i++){const r=h.admin('scholarship.search');if(r.error?.code==='RATE')return;}
 failure(h.admin('scholarship.search'),'RATE');
});
test('static surface checks: only api/doGet public, private domain, UI no raw HTML sinks',()=>{
 const names=[...source.matchAll(/^function\s+(\w+)\(/gm)].map(m=>m[1]).filter(x=>!x.endsWith('_')).sort();
 assert.deepEqual(names,['api','doGet']);
 const manifest=JSON.parse(fs.readFileSync('src/appsscript.json'));assert.equal(manifest.webapp.access,'DOMAIN');assert.equal(manifest.webapp.executeAs,'USER_DEPLOYING');
 const app=fs.readFileSync('src/frontend/App.html','utf8').replace(/^<script>\s*|\s*<\/script>\s*$/g,'');
 new vm.Script(app);
 assert.doesNotMatch(app,/\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML\(|\beval\(/);
 assert.doesNotMatch(app,/getOAuthToken|KMS_KEY/);
});
test('officer cannot archive or inspect audit; admin cannot manage users',()=>{
 const h=harness(),id=success(h.admin('scholarship.create',data)).id;
 success(h.admin('users.save',{email:'officer@example.edu',role:'OFFICER',status:'ACTIVE'}));
 success(h.admin('users.save',{email:'admin@example.edu',role:'ADMIN',status:'ACTIVE'}));
 const o=success(h.login('officer@example.edu')).token;
 success(h.call('detail.save',{id,version:0,notes:'officer note'},o));
 failure(h.call('scholarship.archive',{id,version:1},o),'DENIED');
 failure(h.call('audit.list',{},o),'DENIED');
 failure(h.call('users.list',{},o),'DENIED');
 const a=success(h.login('admin@example.edu')).token;
 success(h.call('scholarship.archive',{id,version:1},a));
 success(h.call('scholarship.restore',{id,version:2},a));
 success(h.call('audit.list',{},a));
 failure(h.call('users.save',{email:'other@example.edu',role:'SUPER_ADMIN',status:'ACTIVE'},a),'DENIED');
});
