import {unzipSync,zipSync,strFromU8,strToU8} from "fflate";
import {abap2js} from "@cap2ui5/abap2js";
export function batch(files) {
  let total=0,count=0;
  const sources=Object.create(null),out={},lines=[],results=[];
  function accept(file,size) {
    if(!/\.(clas|intf)\.abap$/i.test(file)) return false;
    if(++count>100 || size>60000 || (total+=size)>2000000) throw Error("Limit: 100 sources, 60 KB each, 2 MB total");
    return true;
  }
  for(const [name,bytes] of files) {
    const entries=/\.zip$/i.test(name)?unzipSync(bytes,{filter:f=>accept(f.name,f.originalSize)}):accept(name,bytes.length)?{[name]:bytes}:{};
    for(const [path,data] of Object.entries(entries)){
      const file=path.split("/").pop().toLowerCase();
      if(!/^\w+\.(clas|intf)\.abap$/.test(file)||sources[file])throw Error("Invalid or duplicate file: "+file);
      sources[file]=strFromU8(data);
    }
  }
  globalThis.sources=sources;
  for(const [file,source] of Object.entries(sources)){
    if(!file.endsWith(".clas.abap"))continue;
    try {
      const code=abap2js(source,{file,lib:["uploaded"],format:"esm"}).code;
      out[file.replace(".clas.abap",".js")]=strToU8(code);
      results.push({file,translated:true});
      lines.push(file+" → translated, needs review");
    } catch(e) {results.push({file,translated:false,line:e.row,column:e.col,error:e.message});lines.push(file+" → "+e.message);}
  }
  if(!lines.length)throw Error("Choose at least one .clas.abap");
  const report=lines.join("\n");
  out["report.txt"]=strToU8(report);
  out["report.json"]=strToU8(JSON.stringify(results,null,2));
  const safe=report.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  out["report.html"]=strToU8('<!doctype html><meta charset="utf-8"><title>Translation report</title><h1>Translation report</h1><p>Run translated applications in CAP to verify behavior.</p><pre>'+safe+'</pre>');
  return {report,zip:zipSync(out)};
}
