import React from "react";
import {dreamBlocks,dreamInline} from "./dream-markdown.mjs";

function inline(text){
  return dreamInline(text).map(([kind,value],i)=>kind==="code"?<code key={i}>{value}</code>
    :kind==="bold"?<strong key={i}>{value}</strong>:kind==="italic"?<em key={i}>{value}</em>:value);
}
export function DreamMarkdown({raw}){
  return <div className="dream-markdown">{dreamBlocks(raw).map((b,i)=>{
    if(b.type==="code") return <pre key={i} className="native-planning-result"><code>{b.text}</code></pre>;
    if(b.type==="table")return <div key={i} className="dream-table"><table aria-label="Proposal table">
      <thead><tr>{b.head.map((x,j)=><th key={j} scope="col">{inline(x)}</th>)}</tr></thead>
      <tbody>{b.rows.map((row,j)=><tr key={j}>{row.map((x,k)=><td key={k}>{inline(x)}</td>)}</tr>)}</tbody>
    </table></div>;
    if(b.type==="heading"){const H="h"+Math.min(6,4+b.level);return <H key={i}>{inline(b.text)}</H>;}
    if(b.type==="list"){const L=b.ordered?"ol":"ul";return <L key={i}>{b.items.map((x,j)=><li key={j}>{inline(x)}</li>)}</L>;}
    return <p key={i}>{inline(b.text)}</p>;
  })}</div>;
}
