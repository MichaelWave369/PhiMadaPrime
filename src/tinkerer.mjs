export const allDesks=Array.from({length:12},(_,i)=>i+1);
export function transmit(log,online,to,text,at){
  const desks=Array.isArray(to)?[...new Set(to)]:[];
  if(online!==true||!desks.length||desks.some(n=>!allDesks.includes(n))||
    typeof text!=="string"||!text.trim()||text.length>1200)return log;
  return [{desks,text:text.trim(),at},...log.slice(0,23)];
}
export const forDesk=(log,n)=>log.filter(m=>m.desks.includes(n));
