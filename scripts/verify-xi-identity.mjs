// Reproduce the embedded fixture trace, with no inputs, enrollment, writes, or network.
import {readFileSync} from "node:fs";
import {replayXiIdentity} from "../src/xi-identity.mjs";

const raw=name=>readFileSync(new URL("../src/fixtures/"+name,import.meta.url),"utf8");
try{
  const r=await replayXiIdentity({addressRaw:raw("xi-addressing-v1.json"),
    registryRaw:raw("xi-identity-registry-v1.json"),traceRaw:raw("xi-identity-trace-v1.json")});
  console.log(JSON.stringify(r));
}catch{
  console.error("Fixture replay refused; pinned evidence or Ed25519 was unavailable.");
  process.exitCode=1;
}
