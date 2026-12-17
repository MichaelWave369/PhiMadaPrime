// IB01 models policy and transitions; nothing here can run or reserve a real resource.
import {SCHEMA,canonical,context,exact,fingerprint,graphStatus,int,mission,need,parseCanonical,sha,uuid} from "./ironbridge-plan.mjs";

export const POLICY=Object.freeze({schema:"IronBridge.Policy.fixture.v1",execution_repo:"901",workflow:"5".repeat(64),
  recipe:"6".repeat(64),toolchain:"7".repeat(64),fresh_ms:5000,arm_ms:60000,deadline_ms:900000,
  max_vcpu:8,max_ram_mib:12288,host_ram_reserve_mib:8192,desktop_ram_reserve_mib:2048,disk_reserve_mib:51200});
const maxTime=8_640_000_000_000_000-POLICY.deadline_ms;
const outcomes=["success","failed","canceled","timed_out","unknown"];
const actions=Object.freeze({preview:"at,context,graph,id,kind,plan",review:"at,context,decision,expected,id,kind",
  reserve:"approval,at,context,expected,id,kind",simulate_start:"at,context,expected,id,kind,lease",
  finish:"at,expected,id,kind,lease,outcome",interrupt:"at,expected,id,kind",
  revoke:"at,expected,id,kind",emergency_stop:"at,id,kind",restart:"at,id,kind",reset:"at,id,kind"});

export async function evaluateIronBridge({plan,witness,graph,at,stopped=false,otherLease=false,dependencyReceipts=new Map()}){
  mission(plan);context(witness);need(int(at,0,maxTime),"Invalid synthetic observation time.");
  const n=witness.telemetry,b=plan.budget,reasons=[];
  const hold=(bad,reason)=>{if(bad)reasons.push(reason);};
  hold(stopped,"emergency_stop");
  hold(n?.user!=="available","desktop_busy_or_unknown");
  hold(n?.native!=="idle","native_busy_or_unknown");
  hold(otherLease,"competing_simulated_lease");
  hold(plan.execution.visibility!=="private_fixture"||plan.execution.repo!==POLICY.execution_repo,"public_or_unapproved_execution_repo");
  hold(plan.policy!==await fingerprint(POLICY),"policy_pin_changed");
  hold(plan.recipe.id!=="fixed_artifact"||plan.recipe.version!==1||plan.pins.recipe!==POLICY.recipe||
    plan.pins.workflow!==POLICY.workflow||plan.toolchain!==POLICY.toolchain,"recipe_or_workflow_unreviewed");
  hold(canonical(plan.pins)!==canonical(witness.witness.pins)||plan.execution.source_repo!==witness.witness.source_repo||
    plan.desk.profile!==witness.witness.desk_profile||plan.toolchain!==witness.witness.toolchain||plan.input!==witness.witness.input,
    "revision_or_digest_changed");
  hold(witness.grant!=="unchanged",witness.grant==="expired"?"grant_expired":"grant_canceled");
  hold(at>=plan.expires,"plan_expired");
  if(!n)reasons.push("telemetry_missing");
  else {
    hold(at<n.at||at-n.at>POLICY.fresh_ms,"telemetry_stale_or_future");
    hold(n.epoch!==witness.expected_epoch,"epoch_mismatch");
    hold(n.os!=="windows"||n.arch!=="x64"||n.runner!=="idle","fixture_lane_unavailable");
    hold(n.cpu===null||n.ram===null||n.disk===null,"resource_unknown");
    hold(n.cpu!==null&&n.cpu.logical<b.cpu,"cpu_capacity");
    hold(n.ram!==null&&n.ram.free<b.ram_mib+POLICY.host_ram_reserve_mib+POLICY.desktop_ram_reserve_mib,"ram_reserve");
    hold(n.disk!==null&&n.disk.free<b.disk_mib+POLICY.disk_reserve_mib,"disk_reserve");
  }
  hold(b.cpu>POLICY.max_vcpu||b.ram_mib>POLICY.max_ram_mib||b.deadline_ms>POLICY.deadline_ms,"budget_over_ceiling");
  if(b.capability!=="cpu")reasons.push(n?.[b.capability]?"accelerator_lane_not_qualified":"accelerator_unknown");
  else hold(b.accelerator_mib!==0||plan.pins.model!==null,"cpu_fixture_cannot_use_model_or_accelerator");
  const g=graphStatus(graph,plan);if(g)reasons.push(g);
  else hold(plan.dependencies.some(d=>dependencyReceipts.get(d.id)!==d.receipt),"dependency_receipt_missing_or_changed");
  return {schema:"IronBridge.PolicyReview.v1",classification:"SYNTHETIC_ONLY",status:reasons.length?"HOLD":"READY_FOR_REVIEW",
    reasons,policy_sha256:await fingerprint(POLICY),plan_sha256:await fingerprint(plan),context_sha256:await fingerprint(witness),
    graph_sha256:await fingerprint(graph),authority:"none",reward:"none"};
}

export async function replayIronBridge(traceRaw,{expectedHead}={}){
  const trace=parseCanonical(traceRaw);
  need(exact(trace,"events,schema")&&trace.schema===SCHEMA.trace&&Array.isArray(trace.events)&&trace.events.length<=64,
    "Invalid bounded rehearsal trace.");
  const plans=new Map(),events=[],verified=new Map();
  let stopped=false,head=null,lastAt=0,holder=null;
  for(const input of trace.events){
    need(input&&Object.hasOwn(actions,input.kind)&&exact(input,actions[input.kind])&&int(input.at,lastAt,maxTime)&&
      (["emergency_stop","restart","reset"].includes(input.kind)?input.id===null:uuid(input.id)),"Invalid event or clock rollback.");
    lastAt=input.at;
    const old=plans.get(input.id);
    let status="HOLD",reason=null,review=null,receipt=null,slot=old;
    const gate=async (current,witness)=>evaluateIronBridge({plan:current.plan,witness,at:input.at,graph:current.graph,
      stopped,otherLease:holder!==null&&holder!==input.id,dependencyReceipts:verified});
    if(input.kind==="preview"){
      mission(input.plan);context(input.context);
      need(input.id===input.plan.id,"Mission event does not match its plan.");
      const projected={plan:input.plan,graph:input.graph};
      review=await gate(projected,input.context);
      if(old)reason="duplicate_mission";
      else if(input.plan.expected_head!==head)reason="stale_expected_head";
      else {
        status=review.status;
        slot={...projected,digest:review.plan_sha256,state:status,anchor:null,approval:null,lease:null};
        plans.set(input.id,slot);
      }
    }else if(input.kind==="emergency_stop"){
      if(stopped)reason="already_stopped";
      else{
        stopped=true;status="STOPPED";
        for(const s of plans.values()){
          if(["RESERVED_SIMULATED","RUNNING_SIMULATED"].includes(s.state))s.state="UNKNOWN";
          else if(["READY_FOR_REVIEW","HOLD","APPROVED_SIMULATED"].includes(s.state))s.state="STOPPED";
        }
      }
    }else if(input.kind==="restart"){
      stopped=true;status="RECOVERY_HOLD";
      for(const s of plans.values()){
        if(["RESERVED_SIMULATED","RUNNING_SIMULATED"].includes(s.state))s.state="UNKNOWN";
        else if(["READY_FOR_REVIEW","HOLD","APPROVED_SIMULATED"].includes(s.state))s.state="INTERRUPTED";
      }
    }else if(input.kind==="reset"){
      if(!stopped||holder!==null)reason="reset_requires_stop_and_no_unresolved_lease";
      else{stopped=false;status="RESET_NO_RESUME";}
    }else{
      need(sha(input.expected),"Exact mission digest required.");
      if(input.kind==="review"){
        context(input.context);need(["approve","decline"].includes(input.decision),"Invalid synthetic review decision.");
      }
      if(input.kind==="reserve"){context(input.context);need(sha(input.approval),"Exact synthetic approval receipt required.");}
      if(input.kind==="simulate_start"){context(input.context);need(sha(input.lease),"Exact synthetic lease receipt required.");}
      if(input.kind==="finish")need(sha(input.lease)&&outcomes.includes(input.outcome),"Invalid synthetic outcome.");
      if(!old||old.digest!==input.expected)reason="unbound_mission";
      else if(input.kind==="review"){
        if(stopped||!["READY_FOR_REVIEW","HOLD"].includes(old.state))reason="decision_not_available";
        else if(input.decision==="decline")slot.state=status="DECLINED";
        else {
          review=await gate(old,input.context);
          if(review.status==="HOLD")reason="policy_hold";
          else{
            slot.state=status="APPROVED_SIMULATED";
            slot.anchor={node:input.context.telemetry.node,epoch:input.context.telemetry.epoch};
            slot.approval={pin:null,expires:Math.min(input.at+POLICY.arm_ms,old.plan.expires)};
          }
        }
      }else if(input.kind==="reserve"||input.kind==="simulate_start"){
        const isStart=input.kind==="simulate_start",required=isStart?"RESERVED_SIMULATED":"APPROVED_SIMULATED";
        if(stopped||old.state!==required)reason="no_valid_unspent_basis";
        else if(isStart&&(holder!==input.id||input.lease!==old.lease?.pin))reason="lease_pin_changed";
        else if(!isStart&&input.approval!==old.approval?.pin)reason="approval_pin_changed";
        else if(input.at>=old.approval.expires)reason="approval_expired";
        else {
          review=await gate(old,input.context);
          if(review.status==="HOLD")reason="policy_hold";
          else if(old.anchor.node!==input.context.telemetry.node||old.anchor.epoch!==input.context.telemetry.epoch)reason="observation_identity_changed";
          else if(isStart){
            slot.state=status="RUNNING_SIMULATED";
            slot.lease.deadline=input.at+slot.plan.budget.deadline_ms;
          }else{
            holder=input.id;slot.state=status="RESERVED_SIMULATED";
            slot.lease={pin:null,deadline:null,classification:"SYNTHETIC_ONLY",authority:"none"};
          }
        }
      }else if(input.kind==="revoke"){
        if(old.state!=="APPROVED_SIMULATED")reason="approval_not_revocable";
        else slot.state=status="REVOKED";
      }else if(input.kind==="interrupt"){
        if(["RESERVED_SIMULATED","RUNNING_SIMULATED"].includes(old.state))slot.state=status="UNKNOWN";
        else if(["READY_FOR_REVIEW","HOLD","APPROVED_SIMULATED"].includes(old.state))slot.state=status="INTERRUPTED";
        else reason="not_interruptible";
      }else if(input.kind==="finish"){
        if(old.state!=="RUNNING_SIMULATED"||holder!==input.id||old.lease?.pin!==input.lease)reason="outcome_unbound";
        else {
          const outcome=input.outcome==="success"&&input.at>=old.lease.deadline?"unknown":input.outcome;
          slot.state=status=outcome==="unknown"?"UNKNOWN":"SIMULATED_"+outcome.toUpperCase();
          if(outcome!=="unknown")holder=null;
          const body={schema:"IronBridge.Result.v1",classification:"SYNTHETIC_ONLY",mission:old.plan.id,
            plan_sha256:old.digest,lease_sha256:old.lease.pin,outcome,at:input.at,authority:"none",reward:"none",
            execution:"not_performed",fixture_artifact:outcome==="success"?await fingerprint(["fixed-artifact-fixture",old.digest]):null};
          receipt={...body,sha256:await fingerprint(body)};
          if(outcome==="success")verified.set(old.plan.id,receipt.sha256);
        }
      }
    }
    const record={schema:SCHEMA.event,sequence:events.length+1,prior:head,input,status,reason,policy:review,result:receipt,
      classification:"SYNTHETIC_ONLY",authority:"none"};
    head=await fingerprint(record);
    if(status==="APPROVED_SIMULATED")slot.approval.pin=head;
    if(status==="RESERVED_SIMULATED")slot.lease.pin=head;
    events.push({...record,sha256:head});
  }
  if(expectedHead!==undefined)need(sha(expectedHead)&&head===expectedHead,"Independent rehearsal chain head differs.");
  // A reconstructed active state is evidence, not permission to resume. Unknown retains its simulated fence.
  const missions=[...plans.values()].map(s=>({id:s.plan.id,plan_sha256:s.digest,phase:s.state,
    recovery:["RESERVED_SIMULATED","RUNNING_SIMULATED"].includes(s.state)?"hold_unresolved_no_resume":
      s.state==="APPROVED_SIMULATED"?"historical_approval_only":"no_automatic_action",
    lease:s.lease,authority:"none"}));
  return {schema:"IronBridge.Replay.v1",classification:"SYNTHETIC_ONLY",head,stopped,simulated_holder:holder,
    missions,events,execution:"not_performed",authority:"none",reward:"none"};
}
