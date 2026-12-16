const exact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).sort().join(",")===keys;
const pin=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const bounded=(s,n)=>typeof s==="string"&&s.length>0&&s.length<=n&&new TextEncoder().encode(s).length<=n&&!s.includes("\0");
export function inspectInbox(x){
  if(!exact(x,"authority,classification,count,head,messages,schema")||x.schema!=="phimada.xi-inbox.view.v1"||
    x.classification!=="SYNTHETIC_ONLY"||x.authority!=="none"||!pin(x.head)||
    !Number.isInteger(x.count)||x.count<0||x.count>512||!Array.isArray(x.messages)||
    x.messages.length!==(x.count===0?0:2)||(x.count===0)!==(x.head==="0".repeat(64))||
    x.messages.some((r,i)=>{
      if(!exact(r,"projection,stage")||!["unread","reviewed","archived"].includes(r.stage))return true;
      const p=r.projection;
      return !exact(p,"author_claim,body,created_claim,id,reply_ref,source_digest")||
        p.id!==i+1||!pin(p.source_digest)||!bounded(p.author_claim,96)||!bounded(p.body,4096)||
        !Number.isSafeInteger(p.created_claim)||p.created_claim<0||![null,1,2].includes(p.reply_ref);
    }))throw Error("Invalid synthetic inbox view");
  return x;
}
