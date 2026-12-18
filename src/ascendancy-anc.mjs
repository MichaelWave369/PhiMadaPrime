import {ledgerKey,replay} from "./payroll.mjs";
import {PERSONNEL} from "./office-themes.mjs";

const recentLimit=8;
const maxLedgerChars=8*1024*1024;

export function inspectAnc({store,id,desk}){
  if(!Number.isInteger(desk)||!PERSONNEL[desk-1]||PERSONNEL[desk-1].id!==id)throw Error("Desk identity mismatch.");
  const raw=store.getItem(ledgerKey);
  if(raw!==null&&(typeof raw!=="string"||raw.length>maxLedgerChars))throw Error("Payroll ledger exceeds the review limit.");
  const {accounts}=replay(raw);
  const {available,education,compute,lifetime,verified,history}=accounts[desk-1];
  return {schema:"phimada.ascendancy.anc-view.v1",authority:"none",classification:"LOCAL_SIMULATION",
    id,desk,ledgerPresent:raw!==null,available,education,compute,lifetime,verified,decisions:history.length,
    recent:history.slice(-recentLimit).reverse().map(({activity,at,amount,passed,task,finish})=>
      ({activity,at:at<=8640000000000000?at:null,amount,passed,task,finish}))};
}
