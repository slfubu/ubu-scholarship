// Google Cloud KMS; no local encryption key, no client OAuth credential.
function b64Text_(v){return Utilities.base64Encode(v,Utilities.Charset.UTF_8);}
function kms_(action,body){
  const c=config_();
  const response=UrlFetchApp.fetch('https://cloudkms.googleapis.com/v1/'+c.KMS_KEY+':'+action,{
    method:'post',contentType:'application/json',payload:JSON.stringify(body),
    headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true
  });
  if(response.getResponseCode()!==200)fail_('CRYPTO','บริการเข้ารหัสไม่พร้อม');
  return JSON.parse(response.getContentText());
}
function aad_(type,id,version){return b64Text_(JSON.stringify([config_().INSTANCE_ID,type,id,String(version)]));}
function encrypt_(type,id,version,value){
  const plain=b64Text_(JSON.stringify(value));if(plain.length>40000)fail_('VALIDATION','ข้อมูลยาวเกินกำหนด');
  const r=kms_('encrypt',{plaintext:plain,additionalAuthenticatedData:aad_(type,id,version)});
  if(typeof r.ciphertext!=='string'||r.ciphertext.length>48000)fail_('CRYPTO','การเข้ารหัสไม่สำเร็จ');return r.ciphertext;
}
function decrypt_(type,id,version,ciphertext){
  const r=kms_('decrypt',{ciphertext,additionalAuthenticatedData:aad_(type,id,version)});
  if(typeof r.plaintext!=='string')fail_('CRYPTO','การถอดรหัสไม่สำเร็จ');
  return JSON.parse(Utilities.newBlob(Utilities.base64Decode(r.plaintext)).getDataAsString('UTF-8'));
}
