// XI02 rehearsal. IDs and mappings below are invented, not a partner protocol.
export const FIXTURE_PIN="d91ff473d020315a29a8bc3c62528d8257025cf82bd29f80b7fc189029888cc0";
export const ADDRESS_SCHEMA="phimada.xi-address-review.v1";
const ORIGIN="fixture:xi02",ROOM="fixture:main",SEAT="fixture:phi-seat";
const senders=new Set([SEAT,"fixture:researcher","fixture:reviewer"]);
const recipientIds=new Set([SEAT,"fixture:other-seat","fixture:broadcast"]);
const utf8=s=>new TextEncoder().encode(s);
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const exact=(v,k)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===k;
const number=v=>Number.isSafeInteger(v)&&v>0&&v<=2147483647;
const fixtureId=s=>typeof s==="string"&&/^fixture:[a-z0-9-]{1,48}$/.test(s);
const text=(s,n)=>typeof s==="string"&&s.length>0&&s.length<=n&&utf8(s).length<=n&&!s.includes("\0");
const hash=async raw=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",utf8(raw)))].map(b=>b.toString(16).padStart(2,"0")).join("");
const sourceKey=r=>JSON.stringify([r.origin,r.room,SEAT,r.id]);

function checkedRows(packet){
  need(exact(packet,"authority,classification,rows,schema")&&packet.schema==="phimada.xi-address-fixture.v1"&&
    packet.classification==="SYNTHETIC_ONLY"&&packet.authority==="none"&&Array.isArray(packet.rows)&&
    packet.rows.length>0&&packet.rows.length<=32,"Unsupported synthetic fixture envelope.");
  return packet.rows.map(r=>{
    need(exact(r,"author_claim,body,id,origin,recipient,reply_to,room,sender")&&
      r.origin===ORIGIN&&fixtureId(r.room)&&number(r.id)&&[r.sender,r.recipient].every(x=>x===null||fixtureId(x))&&
      (r.reply_to===null||number(r.reply_to))&&text(r.author_claim,160)&&text(r.body,4096),"Invalid synthetic message shape.");
    // Fixed field order. Display claims and body are fingerprinted but never consulted as addresses.
    return {origin:r.origin,room:r.room,id:r.id,sender:r.sender,author_claim:r.author_claim,
      recipient:r.recipient,reply_to:r.reply_to,body:r.body};
  });
}

export async function evaluateSyntheticAddressing(packet){
  const rows=checkedRows(packet);
  const digests=await Promise.all(rows.map(r=>hash(JSON.stringify(r))));
  const group=new Map();
  for(const [i,r] of rows.entries()){
    const key=sourceKey(r),seen=group.get(key);
    if(seen)seen.digests.add(digests[i]);
    else group.set(key,{first:i,digests:new Set([digests[i]])});
  }
  const results=[];
  for(const [i,r] of rows.entries()){
    const bucket=group.get(sourceKey(r));
    let status,linked_parent=null,duplicate_of=null;
    if(bucket.digests.size!==1)status="conflicting_source_id";
    else if(i!==bucket.first){status="exact_duplicate";duplicate_of=bucket.first+1;}
    else if(r.room!==ROOM)status="outside_room";
    else if(r.sender===null||!senders.has(r.sender))status="unresolved_sender";
    else if(r.sender===SEAT)status="self_echo";
    else if(r.recipient===null||r.recipient==="fixture:broadcast"||!recipientIds.has(r.recipient))status="unresolved_address";
    else if(r.recipient!==SEAT)status="other_recipient";
    else if(r.reply_to!==null){
      const parent=group.get(sourceKey({...r,id:r.reply_to}));
      if(!parent||parent.first>=i||results[parent.first]?.status!=="address_matched"){
        status="unresolved_reply";
      }else{
        status="address_matched";
        linked_parent={id:r.reply_to,row:parent.first+1,sha256:digests[parent.first]};
      }
    }else status="address_matched";
    results.push({row:i+1,source_id:r.id,room:r.room,sender:r.sender,recipient:r.recipient,
      author_claim:r.author_claim,sha256:digests[i],status,reply_claim:r.reply_to,linked_parent,duplicate_of});
  }
  return results;
}

export async function reviewPinnedAddressing(raw){
  need(typeof raw==="string"&&raw.length<=65536&&utf8(raw).length<=65536&&await hash(raw)===FIXTURE_PIN,
    "Embedded synthetic fixture pin differs.");
  const packet=JSON.parse(raw);
  const results=await evaluateSyntheticAddressing(packet);
  const body={classification:"SYNTHETIC_ONLY",authority:"none",fixture_sha256:FIXTURE_PIN,
    mapping:{origin:ORIGIN,room:ROOM,seat:SEAT},identity:"invented_not_authenticated",
    delivery:"not_attempted",results};
  return {schema:ADDRESS_SCHEMA,body,sha256:await hash(JSON.stringify([ADDRESS_SCHEMA,body]))};
}
