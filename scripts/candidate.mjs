// Exercise a sibling translator against a disposable copy of the samples.
// Never replace the public catalog or its generated sources in this checkout.
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const translator=path.resolve(process.argv[2]||"../core/abap2js");
const src=path.resolve(process.env.ABAP_SAMPLES||".deps/gallery");
const pin=fs.readFileSync("ABAP2UI5_SAMPLES_PIN","utf8").trim();
assert.equal(execFileSync("git",["-C",src,"rev-parse","HEAD"],{encoding:"utf8"}).trim(),pin);
const dir=fs.mkdtempSync(path.resolve(".candidate-"));
try {
  for(const item of ["package.json","ABAP2UI5_SAMPLES_PIN","scripts","test","srv"])
    fs.cpSync(item,path.join(dir,item),{recursive:true,filter:f=>!f.includes(".originals")});
  // Resolve only the candidate translator locally. All other dependencies
  // (including the CAP plugin) come from this repository's npm installation.
  const scope=path.join(dir,"node_modules/@cap2ui5");
  fs.mkdirSync(scope,{recursive:true});
  fs.symlinkSync(translator,path.join(scope,"abap2js"),"junction");
  const run=(...args)=>execFileSync(process.execPath,args,{cwd:dir,stdio:"inherit",env:{...process.env,ABAP_SAMPLES:src}});
  run("scripts/coverage.mjs","report.json");
  const {results}=JSON.parse(fs.readFileSync(path.join(dir,"report.json")));
  const accepted=results.filter(row=>row.translated);
  assert.ok(accepted.length>=100,"Expected at least 100 accepted translations");
  const file=path.join(dir,"scripts/samples.json");
  const manifest=JSON.parse(fs.readFileSync(file));
  for(const id of ["006","011","045","097","098","362","363","381","452","463","512","538","539","540"]){
    assert.ok(accepted.some(row=>row.id===id),id);
    const name="z2ui5_cl_smp_app_"+id;
    delete manifest.handwritten[name];
    if(!manifest.generated.includes(name))manifest.generated.push(name);
  }
  fs.writeFileSync(file,JSON.stringify(manifest));
  run("scripts/generate.mjs","--samples",src);
  run("scripts/originals.mjs","--samples",src);
  run("--test","test/differential.mjs");
} finally {fs.rmSync(dir,{recursive:true,force:true});}
