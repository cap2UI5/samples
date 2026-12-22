import {zipSync,unzipSync,strToU8} from "fflate";
export async function archive(source,{typescript=false,sample,schema,original}={}){
  const manifest=await (await fetch("starter.json")).json();
  const files=sample?unzipSync(new Uint8Array(await (await fetch(sample+".zip")).arrayBuffer())):{};
  if(sample)delete files["srv/apps/z2ui5_cl_smp_app_"+sample+".js"];
  if(schema){
    files["db/schema.cds"]=strToU8(schema);
    files["srv/records.cds"]=strToU8("using { workspace.Records } from '../db/schema'; service DataService { entity Items as projection on Records; }");
  }
  if(original)files["original/source.clas.abap"]=strToU8(original);
  if(typescript){
    manifest.devDependencies={typescript:"^5.9.3"};
    manifest.scripts.prestart="tsc";
    files["tsconfig.json"]=strToU8(JSON.stringify({compilerOptions:{target:"ES2022",module:"NodeNext",strict:false,rootDir:"src",outDir:"srv/apps"},include:["src/*.ts"]}));
  }
  files["package.json"]=strToU8(JSON.stringify(manifest,null,2));
  files[typescript?"src/app.ts":"srv/apps/app.js"]=strToU8(source);
  const name=source.match(/defineApp\(\s*["'](\w+)/)?.[1]||"APP";
  files["README.md"]=strToU8("Run npm install and npm start. Open http://localhost:4004/rest/root/z2ui5?app_start="+name+" as alice with a blank password.");
  for(const f of ["LICENSE","ABAP-LICENSE"])files[f]=new Uint8Array(await (await fetch(f+".txt")).arrayBuffer());
  return zipSync(files);
}
export async function download(source,options){
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([await archive(source,options)]));a.download="cap2ui5-lab.zip";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
