// Run exactly the editor worker in Node against the built catalog.
import fs from "node:fs";
import assert from "node:assert/strict";
globalThis.onmessage=null;
let output;
globalThis.postMessage=data=>output=data;
await import("../scripts/worker.js");
const read=name=>JSON.parse(fs.readFileSync("app/playground/"+name+".json"));
const events={"050":"BUTTON_POST","382":"confirm","516":"NUMERIC","519":"GREET"};
for(const [id,action] of Object.entries(events)){
  assert.ok(read("catalog").catalog.find(x=>x.id===id).interactive);
  await onmessage({data:{source:read(id).js}});
  assert.ok(output.xml?.includes('press="'+action+'"'),id);
  await onmessage({data:{action}});
  assert.equal(output.error,undefined);
  assert.ok(output.xml);
  assert.equal(output.action,action);
}
