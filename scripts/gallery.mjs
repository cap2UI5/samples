import {typescript} from "./typescript.mjs";
import {build} from "esbuild";
import {fileURLToPath} from "node:url";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { strToU8, zipSync, unzipSync } from "fflate";
import cds from "@sap/cds";
import { post, slot } from "../test/server.mjs";

const pin = fs.readFileSync("ABAP2UI5_SAMPLES_PIN", "utf8").trim();
const originals = path.resolve(process.env.ABAP_SAMPLES || ".deps/gallery");
const git = (...args) => execFileSync("git", ["-C", originals, ...args], {encoding:"utf8"}).trim();
if (!fs.existsSync(originals)) {
  fs.mkdirSync(originals, { recursive:true });
  git("init","-q");
  git("fetch","--depth=1","https://github.com/abap2UI5/samples.git",pin);
  git("checkout","-q","--detach","FETCH_HEAD");
}
assert.equal(git("rev-parse","HEAD"),pin,"Set ABAP_SAMPLES to a checkout at ABAP2UI5_SAMPLES_PIN");
const groups = [
  ["Tables", /table|list|row|column/], ["Navigation", /navigate|routing|nav_app|navigation/],
  ["Dialogs", /dialog|popover|popup|message/], ["Forms", /input|select|form|edit/],
  ["Files", /upload|download|file/], ["Dates", /time|date|calendar/]
];
const out = "app/playground";
fs.mkdirSync(out,{recursive:true});
fs.cpSync("gallery",out,{recursive:true});
execFileSync(process.execPath,["scripts/coverage.mjs"],{stdio:"inherit"});
await (await import("./browser-translator.mjs")).translator(out);
const files = fs.readdirSync("srv/apps").filter(n => /^z2ui5_cl_smp_app_\d+\.js$/.test(n)).sort();
const read = f => fs.readFileSync("srv/apps/"+f,"utf8");
const manifest = {
  private:true, type:"module", scripts:{ start:"cds-serve" },
  dependencies:{"@sap/cds":"^10","@cap-js/sqlite":"^3","@cap2ui5/cds-plugin":JSON.parse(fs.readFileSync("package.json")).devDependencies["@cap2ui5/cds-plugin"]},
  cds:{requires:{db:{kind:"sqlite",credentials:{url:":memory:"}}}}
};
fs.writeFileSync(out+"/starter.json", JSON.stringify(manifest));
fs.copyFileSync("LICENSE",out+"/LICENSE.txt");
fs.writeFileSync(out+"/ABAP-LICENSE.txt",git("show",pin+":LICENSE"));
fs.copyFileSync(fileURLToPath(import.meta.resolve("@jitl/quickjs-wasmfile-release-sync/wasm")),out+"/emscripten-module.wasm");
await build({entryPoints:["scripts/batch.js","scripts/translated.js","scripts/project.js","scripts/abap.js","scripts/syntax.js","scripts/lab.js","scripts/worker.js"],bundle:true,format:"esm",outdir:out,minify:true,legalComments:"linked"});
// Reduce the module fan-out on the browser tools route. Keep the generated
// record class readable, including when exported from the built site.
await build({entryPoints:["gallery/studio.js"],bundle:true,format:"esm",outdir:out,
  external:["./abap.js","./translated.js","./project.js","./syntax.js"]});
const catalog = [];
await cds.plugins;
assert.equal(cds.env.requires.db.kind,"sqlite");
assert.equal(cds.env.requires.db.credentials.url,":memory:");
const server = await cds.server({port:0,silent:true,in_memory:true});
try {
  for (const file of files) {
    const stem = file.slice(0,-3), app = stem.toUpperCase(), id = stem.split("_").at(-1);
    const js = read(file);
    const abap = git("show",pin+":src/"+stem+".clas.abap");
    const keys = js.match(/^\/\/ @keywords (.*)/m)?.[1] || "";
    const summary = js.match(/^\/\/ @summary (.*)/m)?.[1] || app;
    const group = groups.find(([,re])=>re.test(keys.toLowerCase()))?.[0] || "Essentials";
    const r = await post("http://127.0.0.1:"+server.address().port+"/rest/root/z2ui5",{app});
    assert.equal(r.status,200,app);
    const xml = slot(r,"MAIN") || slot(r,"POPUP");
    assert.ok(xml,app);
    const title = xml.match(/title="abap2UI5 - ([^"]+)/)?.[1] || summary.split(":")[0];
    const project = {
      "package.json":strToU8(JSON.stringify(manifest,null,2)),
      "README.md":strToU8("# "+app+"\n\nUse Node 22+. Run npm install and npm start. Open http://localhost:4004/rest/root/z2ui5?app_start="+app+" and sign in as alice with an empty password.\n"),
      "LICENSE":fs.readFileSync("LICENSE"), "ABAP-LICENSE":strToU8(git("show",pin+":LICENSE")),
      ["original/"+stem+".clas.abap"]:strToU8(abap)
    };
    for(const f of files) if(f===file || js.includes(f.slice(0,-3).toUpperCase())) project["srv/apps/"+f]=strToU8(read(f));
    const zip = zipSync(project);
    assert.deepEqual(unzipSync(zip)["srv/apps/"+file],strToU8(js));
    fs.writeFileSync(out+"/"+id+".zip",zip);
    fs.writeFileSync(out+"/"+id+".json",JSON.stringify({js,ts:typescript(js),abap,xml,model:r.json.MODEL||{}}));
    const controls=[...new Set(Array.from(xml.matchAll(/<(?:[\w.]+:)?([A-Z]\w*)\b/g),m=>m[1]))].sort();
    const level=js.length<3000?"Starter":js.length<6000?"Intermediate":"Advanced";
    const interactive=["050","382","493","494","516","519"].includes(id);
    const partial=/<z2ui5:|core:require="[^"]*z2ui5\/model\/formatter|<template:/.test(xml);
    const screen=fs.existsSync("gallery/screens/"+id+".jpg");
    catalog.push({id,app,group,title,keys,summary,controls,level,interactive,screen,partial});
  }
  assert.equal(new Set(catalog.map(x=>x.id)).size,files.length);
  fs.writeFileSync(out+"/catalog.json",JSON.stringify({pin,catalog,live:!process.argv.includes("--static")}));
  console.log("Built "+catalog.length+" projects");
} finally { server.close(); await cds.disconnect?.(); }
process.exitCode = 0;
