import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
import {abap2js,Abap2jsError} from "@cap2ui5/abap2js";
const checkout=path.resolve(process.env.ABAP_SAMPLES||".deps/gallery");
const pin=fs.readFileSync("ABAP2UI5_SAMPLES_PIN","utf8").trim();
assert.equal(execFileSync("git",["-C",checkout,"rev-parse","HEAD"],{encoding:"utf8"}).trim(),pin);
const src=path.join(checkout,"src");
const {generated,handwritten}=JSON.parse(fs.readFileSync("scripts/samples.json"));
const results=[], reasons={};
for(const file of fs.readdirSync(src).filter(f=>/^z2ui5_cl_smp_app_\d+\.clas\.abap$/.test(f)).sort()){
  const name=file.split(".")[0],id=name.split("_").pop();
  const status=generated.includes(name)?"generated":Object.hasOwn(handwritten,name)?"manual":"remaining";
  const item={id,status};
  try{
    const code=abap2js(fs.readFileSync(path.join(src,file),"utf8"),{file,lib:[src],origin:"abap2UI5/samples src/"+file,format:"esm"}).code;
    if(status==="generated")assert.equal(fs.readFileSync("srv/apps/"+name+".js","utf8").trim(),code.trim(),name);
    item.translated=true;
  }catch(e){
    if(!(e instanceof Abap2jsError)||status==="generated")throw e;
    item.translated=false;item.line=e.row;
    item.reason=e.message.split(" - ").slice(1).join(" - ").slice(0,200);
    const category=item.reason.split(/[:(]/)[0].slice(0,80);
    reasons[category]=(reasons[category]||0)+1;
  }
  results.push(item);
}
assert.equal(results.filter(x=>x.status==="generated").length,generated.length);
assert.equal(results.filter(x=>x.status==="manual").length,Object.keys(handwritten).length);
const report={pin,results,reasons};
fs.writeFileSync(process.argv[2]||"app/playground/coverage.json",JSON.stringify(report,null,2));
console.log(results.length,"classes,",results.filter(x=>x.translated).length,"accepted",Object.entries(reasons).sort((a,b)=>b[1]-a[1]).slice(0,10));
