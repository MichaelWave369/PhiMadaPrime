import {PERSONNEL} from "./office-themes.mjs";
import {inspectSkillPack} from "./academy-skillpack.mjs";
import {readHogPhiEnvelope} from "./hogphi-hf01.mjs";

export async function inspectEnrollment({raw,expectedReceipt=null,id,desk,pin,inventoryConfirmed=false}){
  if(!Number.isInteger(desk)||!PERSONNEL[desk-1]||PERSONNEL[desk-1].id!==id)throw Error("Desk identity mismatch.");
  const {record,receipt}=await readHogPhiEnvelope(raw,expectedReceipt);
  const a=record.admission;
  const student="phimada:desk-"+String(desk).padStart(2,"0");
  if(a.home_ecosystem!=="phimada"||a.student_id!==student)throw Error("Enrollment is not for this PhiMadaPrime desk.");
  const compared=!!pin&&inventoryConfirmed===true;
  return {schema:"phimada.ascendancy.education.v1",authority:"none",id,desk,receipt,student,
    stage:a.stage,claimedModel:{...a.model},competence:record.competence_status,
    modelStatus:!compared?"not compared":pin.name===a.model.name&&pin.digest===a.model.digest?
      "matches last advertised pin":"historical or different model",
    receiptStatus:expectedReceipt!==null?"matches supplied receipt":"self-check only"};
}

export async function inspectCurriculum(raw){
  const {body,sha256}=await inspectSkillPack(raw);
  return {classification:"instruction_and_public_practice_only",authority:"none",
    stage:body.stageName,courses:body.courseIds,version:body.curriculum,fixtures:body.fixtures.length,sha256};
}
