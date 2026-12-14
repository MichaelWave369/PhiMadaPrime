import test from "node:test";
import assert from "node:assert/strict";
import {sprites} from "../src/office-silhouettes.mjs";

// The art remains in original sheet coordinates. Test the same even-odd fill
// used by the SVG clipPath, including negative space inside a silhouette.
function contains(index,x,y){
  let inside=false;
  const paths=sprites[index][1].split("Z").slice(0,-1);
  for(const path of paths){
    const points=path.slice(1).split(" ").map(Number);
    for(let j=0,k=points.length-2;j<points.length;k=j,j+=2){
      const [x1,y1,x2,y2]=[points[j],points[j+1],points[k],points[k+1]];
      if((y1>y)!==(y2>y)&&x<x1+(y-y1)*(x2-x1)/(y2-y1))inside=!inside;
    }
  }
  return inside;
}

test("all twelve office silhouettes are closed and fit their own viewport",()=>{
  assert.equal(sprites.length,12);
  for(const [bounds,path] of sprites){
    const [x,y,w,h]=bounds.split(" ").map(Number);
    assert.ok(x>=0&&y>=0&&x+w<=1024&&y+h<=1024);
    assert.match(path,/^(M\d+ \d+( \d+ \d+){2,}Z)+$/);
    for(const contour of path.split("Z").slice(0,-1)){
      const coords=contour.slice(1).split(" ").map(Number);
      for(let i=0;i<coords.length;i+=2){
        assert.ok(x<=coords[i]&&coords[i]<=x+w);
        assert.ok(y<=coords[i+1]&&coords[i+1]<=y+h);
      }
    }
  }
});

test("hair, headphones, braids, hands and feet retain their negative space",()=>{
  for(const [i,x,y] of [[0,201,117],[0,190,856],[1,501,809],[2,778,232],
    [2,854,222],[3,143,181],[4,425,596],[5,783,320],[5,851,320],
    [6,220,860],[7,510,901],[8,796,828],[9,298,584],[10,501,875],[11,728,555]]){
    assert.equal(contains(i,x,y),false,`Exterior of worker ${i+1} at ${x},${y}`);
  }
  for(const [i,x,y] of [[0,200,196],[1,501,385],[2,863,196],[3,185,257],
    [4,454,234],[5,756,379],[6,233,405],[7,515,217],[8,903,432],
    [9,263,455],[10,541,249],[11,759,429]]){
    assert.equal(contains(i,x,y),true,`Detail of worker ${i+1} at ${x},${y}`);
  }
});
