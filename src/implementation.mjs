// The native history reader verifies the files. Only summarize a matching task.
export function followup(row,task){
  const {manifest:m,report:r,digest}=row;
  if(row.state!=="verified"||!m||!r||r.authority!=="none"||digest!==r.manifestSha||
    !task||task.stage==="archived"||task.id!==m.taskId||task.desk!==m.desk||
    !Number.isInteger(m.desk)||m.desk<1||m.desk>12||
    ![digest,m.original,m.proposed].every(x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)))return null;
  const checks=[
    ["required","Required text",true],
    ["forbiddenAbsent","Forbidden text absent",!!m.forbidden],
    ["jsonObject","JSON object",m.file==="package.json"]
  ];
  const valid=v=>v&&checks.every(([key,,active])=>active?typeof v[key]==="boolean":v[key]===null);
  if(!valid(r.before)||!valid(r.after))return null;
  const active=checks.filter(c=>c[2]);
  const passes=v=>active.every(([key])=>v[key]);
  const outcome=!passes(r.after)?"failed":passes(r.before)?"already_passed":"improved";
  if(outcome!==r.outcome)return null;
  const repair=outcome==="failed";
  const status=b=>b?"pass":"fail";
  const brief=[
    repair?"Repair proposal · identify the smallest correction and a regression check.":
      "Peer verification · challenge the checks and propose an independent regression test.",
    "Task "+task.id+" · desk "+m.desk,
    "Worktree receipt "+digest,
    "Original SHA-256 "+m.original,
    "Proposal SHA-256 "+m.proposed,
    ...active.map(([key,label])=>label+" (original → proposal) "+status(r.before[key])+" → "+status(r.after[key])),
    outcome==="already_passed"?"Both versions passed. No improvement demonstrated.":"",
    "Only private copy checks ran. No project tests. No source or check literals attached.",
    "Request missing evidence before making claims. No execution, writes or approval authority."
  ].filter(Boolean).join("\n");
  return {repair,brief};
}
