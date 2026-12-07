import test from "node:test";
import assert from "node:assert/strict";
import {dreamBlocks,dreamInline} from "./dream-markdown.mjs";

test("Dream text projection supports pipe tables and fenced code",()=>{
  const raw="# Plan\r\n\r\n|thing|other|\r\n|---|:---:|\r\n|a\\|b|**safe**|\r\n\r\n~~~html\r\n<a href='https://test.invalid/'>text</a>\r\n~~~\r\n";
  const blocks=dreamBlocks(raw);
  assert.deepEqual(blocks[1],{type:"table",head:["thing","other"],rows:[["a|b","**safe**"]]});
  assert.deepEqual(blocks[2],{type:"code",text:"<a href='https://test.invalid/'>text</a>"});
  assert.deepEqual(dreamInline("hi **safe**"),[["text","hi "],["bold","safe"]]);
});
test("Dream HTML, images and links are inert text",()=>{
  const payload="<iframe src='https://test.invalid/'>plain</iframe> ![x](https://test.invalid/) [x](javascript:example)";
  assert.deepEqual(dreamBlocks(payload),[{type:"text",text:payload}]);
  assert.deepEqual(dreamInline(payload),[["text",payload]]);
});
test("Dream preview bounds are explicit without truncating custody",()=>{
  const raw="x\n".repeat(2300);
  assert.match(dreamBlocks(raw).at(-1).text,/Preview limited/);
  assert.equal(raw.length,4600);
});
