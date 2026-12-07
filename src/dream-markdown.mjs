// A link-free Markdown subset. Output is typed text, never markup, URLs or attributes.
const tableCells=line=>line.trim().replace(/^\|/,"").replace(/\|$/,"").split(/(?<!\\)\|/).map(x=>x.trim().replace(/\\\|/g,"|"));
const tableRule=line=>line?.includes("|")&&tableCells(line).every(x=>/^:?-{3,}:?$/.test(x));
const heading=/^ {0,3}(#{1,6})\s+(.+)$/;
const listItem=/^ {0,3}([-+*]|\d{1,6}[.)])\s+(.+)$/;
const fence=/^ {0,3}(`{3,}|~{3,})(.*)$/;
export function dreamBlocks(raw){
  const lines=String(raw??"").slice(0,131072).replace(/\r\n?/g,"\n").split("\n").slice(0,2001);
  const blocks=[];
  for(let i=0;i<Math.min(2000,lines.length);){
    const line=lines[i];
    if(!line.trim()){i++;continue;}
    const open=fence.exec(line);
    if(open){
      i++;const code=[];
      while(i<lines.length){
        const end=fence.exec(lines[i]);
        if(end&&end[1][0]===open[1][0]&&end[1].length>=open[1].length&&!end[2].trim()){i++;break;}
        code.push(lines[i++]);
      }
      blocks.push({type:"code",text:code.join("\n")});continue;
    }
    if(line.includes("|")&&tableRule(lines[i+1])){
      const head=tableCells(line);
      if(head.length>=2&&head.length<=12&&head.length===tableCells(lines[i+1]).length){
        i+=2;const rows=[];
        while(i<lines.length&&rows.length<100&&lines[i].trim()&&lines[i].includes("|")&&!fence.test(lines[i])){
          const row=tableCells(lines[i]); if(row.length!==head.length)break;
          rows.push(row);i++;
        }
        blocks.push({type:"table",head,rows});continue;
      }
    }
    const h=heading.exec(line);
    if(h){blocks.push({type:"heading",level:h[1].length,text:h[2]});i++;continue;}
    const li=listItem.exec(line);
    if(li){
      const ordered=/^\d/.test(li[1]); const items=[];
      while(i<lines.length&&items.length<100){
        const match=listItem.exec(lines[i]);if(!match||/^\d/.test(match[1])!==ordered)break;
        items.push(match[2]);i++;
      }
      blocks.push({type:"list",ordered,items});continue;
    }
    blocks.push({type:"text",text:line});i++;
  }
  if(String(raw??"").length>131072||lines.length>2000)blocks.push({type:"text",text:"Preview limited. Use Raw text or the full export."});
  return blocks;
}

export function dreamInline(text){
  const source=text.slice(0,4096);
  const out=[];let offset=0;
  for(const m of source.matchAll(/`([^`]{1,256})`|\*\*([^*]{1,256})\*\*|\*([^*]{1,256})\*/g)){
    if(m.index>offset)out.push(["text",source.slice(offset,m.index)]);
    out.push([m[1]?"code":m[2]?"bold":"italic",m[1]??m[2]??m[3]]);
    offset=m.index+m[0].length;
  }
  if(offset<source.length)out.push(["text",source.slice(offset)]);
  if(source.length<text.length)out.push(["text"," … (see raw)"]);
  return out;
}
