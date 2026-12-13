import {FLAGSHIPS} from "./fleet.mjs";

export const THEME_KEY="phimada.office-theme.v1";
export const THEMES=Object.freeze([
  Object.freeze({id:"retro-1995",name:"Silicon Valley 1995"}),
  Object.freeze({id:"foundry",name:"Foundry"})
]);

export function initialTheme(){
  try{
    const id=localStorage.getItem(THEME_KEY);
    if(THEMES.some(theme=>theme.id===id))return id;
  }catch{/* Storage may be disabled. The floor must still open. */}
  return THEMES[0].id;
}

// Immutable citizen IDs, independent of the visible project, name, role and artwork.
// Slots preserve the original profile keys. Never derive a worker from a filtered row.
const ids=["c01","c02","c03","c04","c05","c06","c07","c08","c09","c10","c11","c12"];
export const PERSONNEL=Object.freeze(ids.map((id,i)=>Object.freeze({
  id:"office-"+id,slot:i+1,flagship:FLAGSHIPS[i],profileKey:"phimada.desk-worker.v1."+(i+1)
})));
