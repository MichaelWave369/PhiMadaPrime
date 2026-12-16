// Offline embedded-fixture replay only. No arbitrary input, credentials or endpoints.
import {readFile} from "node:fs/promises";
import {reviewPinnedAddressing} from "../src/xi-addressing.mjs";
if(process.argv.length!==2)throw Error("This replay accepts no input arguments.");
const raw=await readFile(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url));
const report=await reviewPinnedAddressing(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(raw));
process.stdout.write(JSON.stringify(report)+"\n");
