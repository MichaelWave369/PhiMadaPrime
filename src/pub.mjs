// Fiction only. No profiles, tasks, prompts, native calls or wall clock.
export const pub="The Stack Overflow";
export const voices=["Builder","Storyteller","Analyst","Dreamer"];
export const rounds=[1155,1180,1205];
export const defaults=()=>({frequency:2,humor:1,words:64,voices:Array.from({length:12},(_,i)=>i%4)});
export const startClub=minute=>({version:1,start:minute,settings:defaults(),history:[]});

function settings(s){
  if(!s||![0,1,2,3].includes(s.frequency)||![0,1,2].includes(s.humor)||
    ![32,64,96].includes(s.words)||!Array.isArray(s.voices)||s.voices.length!==12||
    !s.voices.every(i=>Number.isInteger(i)&&!!voices[i]))throw Error("Invalid social settings");
  return {frequency:s.frequency,humor:s.humor,words:s.words,voices:[...s.voices]};
}
export function decodeClub(c,minute){
  if(c===undefined)return startClub(minute);
  if(c?.version!==1||!Number.isInteger(c.start)||c.start<360||c.start>minute||
    !Array.isArray(c.history)||c.history.length>24)throw Error("Invalid social history");
  let last=c.start;
  const history=c.history.map(e=>{
    const n=rounds.indexOf(e.at%1440);
    if(!Number.isInteger(e.at)||e.at-e.at%1440+1140<c.start||e.at<=last||e.at>minute||n<0||n>=e.frequency||
      e.at<=minute-8*1440)throw Error("Invalid social round");
    last=e.at;
    return {...settings(e),at:e.at};
  });
  return {version:1,start:c.start,settings:settings(c.settings),history};
}
export function tickClub(c,from,to){
  // Keep an extra day so the seven-day friendship window can replay yesterday.
  const cut=to-8*1440,history=c.history.filter(e=>e.at>cut);
  for(let d=Math.floor(Math.max(from,cut)/1440);d<=Math.floor(to/1440);d++){
    for(const slot of rounds.slice(0,c.settings.frequency)){
      const at=d*1440+slot;
      if(d*1440+1140>=c.start&&at>from&&at>cut&&at<=to)history.push({...c.settings,at});
    }
  }
  return {...c,history};
}
export function partner(i,at,seed){
  // Round robin with seat 11 fixed. Rotate every other night so regulars can become friends.
  const pivot=(Math.floor(at/2880)+seed+rounds.indexOf(at%1440))%11;
  return i===11?pivot:i===pivot?11:(2*pivot-i+11)%11;
}
export function socialView(c,minute,i,seed){
  const counts=Array(12).fill(0),talks=[];
  for(const e of c.history){
    if(e.at>minute||e.at<=minute-7*1440)continue;
    const j=partner(i,e.at,seed);
    counts[j]++;
    talks.push({at:e.at,j,lines:dialogue(e,i,j,seed)});
  }
  return {counts,talks:talks.reverse()};
}

const topics=[
  ["A record skips every eighth bar.","Try a lighter needle.","Sounds like my first live set.","Does it repeat at half speed?","Maybe the groove wants a chorus."],
  ["The garden lights stayed on till dawn.","Give the timer a new battery.","The basil had a late night.","Did the sunset sensor drift?","Imagine fireflies with a curfew."],
  ["I spent lunch chasing a timing bug.","I would start with a smaller test.","I once raced two kitchen timers.","Which clock was the reference?","Picture two drummers sharing one beat."],
  ["My bookshelf is running out of room.","Time for another shelf.","I used to stack books as chairs.","How many are you actually reading?","Let's open a tiny lending library."],
  ["I sketched a solar arcade today.","Let's prototype a single cabinet.","I remember playing until closing time.","What happens after sunset?","Save sunshine for the night shift."]
];
const intros=["I need a second pair of hands.","Here's today's story.","I've noticed a pattern.","I keep imagining this."];
const mischief=[
  "The Infinite Stinkerer called it a weekend project. Which weekend?",
  "The Infinite Stinkerer wants a progress bar for the progress bar.",
  "The Infinite Stinkerer has a tiny idea. Hide the whiteboard.",
  "The Infinite Stinkerer asked if coffee counts as liquid cooling.",
  "The Infinite Stinkerer scheduled a meeting about fewer meetings."
];
const jokes=["The jukebox only takes cache.","Even the coasters have a backlog."];
function dialogue(e,i,j,seed){
  const a=Math.min(i,j),b=Math.max(i,j),mix=seed+2*Math.floor(e.at/1440)+rounds.indexOf(e.at%1440)+a*7+b*13;
  const topic=topics[mix%topics.length],lines=[
    [a,intros[e.voices[a]]+" "+topic[0]],[b,topic[1+e.voices[b]]]
  ];
  let left=e.words;
  const add=(who,text)=>{
    const cost=text.split(/\s+/).length;
    if(cost<=left){left-=cost;return {who,text};}
    return null;
  };
  if(e.humor)lines.push([a,e.humor===2?mischief[mix%mischief.length]:jokes[mix%2]]);
  if(e.words>=64)lines.push([b,["I'll bring my toolkit tomorrow.","That one's going in my notebook.","Let's compare notes tomorrow.","I think there’s a song in that."][e.voices[b]]]);
  if(e.words===96)lines.push([a,"Same table next time?"],[b,"Save me the seat by the window."]);
  return lines.map(([who,text])=>add(who,text)).filter(Boolean);
}
