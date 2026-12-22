import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
import {build} from "esbuild";

export async function translator(out) {
  const require=createRequire(import.meta.url);
  const runtime=path.dirname(require.resolve("@abap2ui5/node-runtime/package.json"));
  const dir=path.join(runtime,"downport");
  const files={};
  for(const name of fs.readdirSync(dir,{recursive:true}).sort()){
    if(/\.(clas|intf)\.abap$/.test(name))
      files[path.basename(name)] ??= fs.readFileSync(path.join(dir,name),"utf8");
  }
  if (!files["z2ui5_if_client.intf.abap"]) throw Error("Runtime sources missing");
  fs.copyFileSync(path.join(runtime,"LICENSE"),out+"/runtime-license.txt");
  const {metafile}=await build({
    metafile:true,
    entryPoints:["scripts/convert.js"], outfile:out+"/convert.js",
    bundle:true,keepNames:true,minify:true,legalComments:"linked",
    plugins:[{name:"browser-library",setup(builder){
      // Supply the translator's read-only library from the installed runtime.
      // Only its Node package discovery needs replacing. Keep parsing and generation intact.
      builder.onLoad({filter:/abap2js[/\\]lib[/\\]abap2js\.js$/},({path:file})=>{
        const src=fs.readFileSync(file,"utf8");
        const contents=src.replace(/function runtimeSources\(\) \{[\s\S]*?\n\}/,
          'function runtimeSources(){return "downport"}');
        if(src===contents)throw Error("Check runtime lookup in the new translator");
        return {contents,resolveDir:path.dirname(file)};
      });
      builder.onResolve({filter:/^(fs|path|crypto)$/},({path})=>({path,namespace:"library"}));
      builder.onLoad({filter:/.*/,namespace:"library"},({path})=>({
        contents:path==="fs" ? `const files=${JSON.stringify(files)};
          exports.existsSync=d=>d==="downport"||d==="uploaded";
          exports.readdirSync=dir=>Object.keys(dir==="uploaded"?globalThis.sources:files).map(name=>({name,isDirectory:()=>false}));
          exports.readFileSync=name=>name.startsWith("uploaded/")?globalThis.sources[name.slice(9)]:files[name];`
          :path==="path"?'exports.join=(dir,name)=>dir==="uploaded"?dir+"/"+name:name;exports.basename=p=>p.split("/").pop()'
          :'module.exports={}' // abaplint rename and downport rules are not used
      }));
    }}]
  });
  const packages=new Set(Object.keys(metafile.inputs).filter(f=>f.startsWith("node_modules/"))
    .map(f=>f.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)[0]));
  const notices=[];
  for(const root of packages){
    const license=fs.readdirSync(root).find(f=>/^licen[cs]e(\.md|\.txt)?$/i.test(f));
    if(license)notices.push(root.slice(13)+"\n"+fs.readFileSync(path.join(root,license),"utf8"));
  }
  fs.writeFileSync(out+"/translator-licenses.txt",notices.join("\n\n"));
}
