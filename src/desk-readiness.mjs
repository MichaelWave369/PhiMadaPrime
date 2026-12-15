import {readRoster} from "./staffing.mjs";

export function matchRoster(saved,inventory){
  return saved.current.map(({pin,locked,basis})=>{
    const matches=pin?inventory.filter(m=>m.name===pin.name):[];
    const tag=matches[0];
    const hold=!pin?"Unassigned":!tag?"Missing tag":matches.length!==1?"Ambiguous tag":
      tag.digest!==pin.digest?"Digest changed":tag.compatible!==true?"Completion unconfirmed":
      !Number.isSafeInteger(tag.bytes)||tag.bytes<=0?"Size unconfirmed":null;
    return {pin,locked,basis,hold,model:hold?null:tag};
  });
}

export function checkRoster(store,snapshot){
  if(JSON.stringify(readRoster(store))!==JSON.stringify(snapshot))
    throw Error("Roster changed. Check saved roster again.");
}
