import golden from "../integrations/episteme/ft0-golden.json" with {type:"json"};
function matches(value,expected){
  if(Array.isArray(expected))return Array.isArray(value)&&value.length===expected.length&&expected.every((v,i)=>matches(value[i],v));
  if(expected!==null&&typeof expected==="object")return value!==null&&typeof value==="object"&&!Array.isArray(value)&&
    Object.keys(value).length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>Object.hasOwn(value,k)&&matches(value[k],v));
  return value===expected;
}
// The UI accepts only the one committed, independently reproducible finite receipt.
// This compares data against a fixture; it is not authentication or formal proof.
export function isFt0Receipt(r){return matches(r,golden);}
