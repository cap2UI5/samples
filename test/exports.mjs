import fs from "node:fs";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {unzipSync,strFromU8} from "fflate";
import {archive} from "../scripts/project.js";
const dir=fs.mkdtempSync(".exports-");
try {
  const files=fs.readdirSync("app/playground").filter(f=>/^\d+\.json$/.test(f));
  assert.ok(files.length>=76);
  fs.mkdirSync(dir+"/src");
  globalThis.fetch=async f=>new Response(fs.readFileSync("app/playground/"+f));
  for (const f of files) {
    const sample=f.split(".")[0];
    const {ts}=await (await fetch(f)).json();
    const zip=unzipSync(await archive(ts,{typescript:true,sample}));
    assert.equal(strFromU8(zip["src/app.ts"]),ts);
    assert.ok(!zip["srv/apps/z2ui5_cl_smp_app_"+sample+".js"]);
    fs.writeFileSync(dir+"/src/"+sample+".ts",ts);
    fs.writeFileSync(dir+"/tsconfig.json",zip["tsconfig.json"]);
    fs.writeFileSync(dir+"/package.json",zip["package.json"]);
  }
  for(const name of ["typescript-browser","typescript"])
    execFileSync(process.execPath,["node_modules/"+name+"/bin/tsc","--noEmit","-p",dir],{stdio:"inherit"});
  console.log(files.length+" TypeScript archives checked");
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
