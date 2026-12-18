function audit_(a,request,operation,target,outcome){
  put_('AUDIT_LOGS',{time:now_(),requestId:request,actor:a.email,operation,target:target||'',outcome});
}
function auditList_(p){const n=page_(p),all=rows_('AUDIT_LOGS').reverse();return {items:all.slice(n,n+50).map(({_row,...r})=>r),total:all.length};}
