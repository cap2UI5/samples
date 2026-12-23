import {download} from "./project.js";
import {abap} from "./abap.js";
import {createEditor} from "./editor.js";
import {LRLanguage} from "@codemirror/language";
import {js,highlight} from "./syntax.js";
import {parser as xml} from "@lezer/xml";
const el=k=>document.getElementById(k);
const frame=document.querySelector("iframe");
const editor=createEditor(el("code"),changed);
function loadSource(source, typescript) {
  const parser = typescript ? js.configure({dialect: "ts"}) : js;
  editor.load(source, LRLanguage.define({parser}), typescript ? "TypeScript" : "JavaScript");
}
const ts=`import { defineApp, type Client } from "@cap2ui5/cds-plugin";

defineApp("COUNTER", class {
  count: number = 0;
  main(client: Client<{count:number}>) {
    if (client.check_on_event("ADD")) this.count++;
    if (client.check_on_navigated()) {
      client.view_display(\`<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m">
        <Page title="Counter">
          <Title text="Clicks: \${client._bind('count')}"/>
          <Button text="Add one" press="\${client._event('ADD')}"/>
        </Page>
      </mvc:View>\`);
    }
  }
});`;
let worker,timer,tab="messages",info={},events=[];
const status=s=>el("status").textContent=s;
function show(){
  for(const b of document.querySelectorAll("[data-tab]"))b.setAttribute("aria-pressed",b.dataset.tab===tab);
  const output=el("output");
  if(tab==="xml")highlight(output,info.xml||"",xml);
  else if(tab==="messages")output.textContent=(info.messages||[]).join("\n");
  else highlight(output,JSON.stringify(tab==="events"?events:tab==="changes"?events.at(-1)?.changes??[]:info.model,null,2)??"");
}
function send(data){
  clearTimeout(timer);
  timer=setTimeout(()=>{worker?.terminate();status("Stopped · time limit");},10000);
  worker.postMessage(data);
}
function execute(source){
  el("snapshot").hidden=true;frame.hidden=false;el("snapshot").replaceChildren();
  editor.diagnose();
  frame.contentWindow.postMessage({clear:true},location.origin);
  worker?.terminate();events=[];info={};show();status("Running…");
  worker=new Worker("worker.js",{type:"module"});
  worker.onerror=()=>{clearTimeout(timer);status("Could not start worker");};
  worker.onmessage=({data})=>{
    clearTimeout(timer);
    if(data.error || !data.xml){
      if(data.line)editor.diagnose(data.error,data.line);
      status((data.line?"Line "+data.line+": ":"")+(data.error||"Use the ZIP for this sample"));
      return;
    }
    const before=info.model||{};
    const changes=[...new Set([...Object.keys(before),...Object.keys(data.model)])]
      .filter(field=>before[field]!==data.model[field])
      .map(field=>({field,before:before[field],after:data.model[field]}));
    info=data;
    events.push({event:data.action||"INIT",values:data.values,changes,ms:+data.ms.toFixed(2)});
    if(events.length>50)events.shift();
    status(events.at(-1).event+" · "+events.at(-1).ms+" ms");
    frame.contentWindow.postMessage({xml:data.xml,model:data.model,messages:data.messages},location.origin);show();
  };
  send({source});
}
window.addEventListener("message",e=>{
  if(e.source!==frame.contentWindow||e.origin!==location.origin)return;
  if(e.data.ready && info.xml)frame.contentWindow.postMessage(info,location.origin);
  if(e.data.error)status(e.data.error);
  if(worker && e.data.action)send(e.data);
});
for(const b of document.querySelectorAll("[data-tab]"))b.onclick=()=>{tab=b.dataset.tab;show();};
const starter=el("starter"),lang=el("lang"),live=el("live");
const params=new URLSearchParams(location.hash.slice(1));
async function getFile(name,format="json"){
  const response=await fetch(name);
  if(!response.ok)throw Error("Unable to load "+name);
  return response[format]();
}
const {catalog}=await getFile("catalog.json").catch(error=>{
  status("Catalog unavailable. Reload the page to retry.");
  throw error;
});
for(const x of catalog)if(!["493","494"].includes(x.id))starter.add(new Option(x.id+" · "+x.title,x.id));
const injected=params.has("code")||params.has("studio");
if(injected)starter.add(new Option("Imported app","import"));
const incoming=params.get("code")??(params.has("studio")?sessionStorage.getItem("studio-source"):null);
const schema=params.has("studio")?sessionStorage.getItem("studio-schema"):null;
starter.value=injected?"import":catalog.some(x=>x.id===params.get("id"))||["hello","ts"].includes(params.get("id"))?params.get("id"):"494";
let pending,version=0,sample,translation;
const key=()=>"cap-draft:"+starter.value+":"+lang.value;
function changed(source){
  clearTimeout(pending);
  try{
    if(starter.value!=="import")localStorage.setItem(key(),source);
    el("saveState").textContent=starter.value==="import"?"Imported · download to keep":"Saved on this device";
  }catch{el("saveState").textContent="Storage unavailable"}
  if(live.checked)pending=setTimeout(run,650);
}
function cancel(){
  clearTimeout(pending);clearTimeout(timer);translation?.terminate();worker?.terminate();worker=null;
}
function run(){
  cancel();
  if(lang.value!=="abap")return execute(editor.value);
  status("Translating…");
  const w=translation=new Worker("convert.js");
  timer=setTimeout(()=>{w.terminate();status("Translation timeout")},20000);
  w.onmessage=({data})=>{
    clearTimeout(timer);w.terminate();
    if(data.error){if(data.line)editor.diagnose(data.error,data.line);return status(data.error);}
    execute(data);
  };
  w.postMessage(editor.value);
}
async function openStarter(reset=false,keepLanguage=false){
  const turn=++version;
  cancel();info={};events=[];show();status("Loading example…");
  for(const name of ["run","reset","zip","share","live"])el(name).disabled=true;
  el("code").inert=true;el("saveState").textContent="";
  const id=starter.value;
  sample=catalog.find(x=>x.id===id);
  if(!keepLanguage)lang.value=id==="ts"?"ts":"js";
  lang.querySelector('[value=abap]').disabled=!sample;
  let data;
  try{
    data=sample?await getFile(id+".json"):{js:id==="hello"?await getFile("hello.js","text"):id==="import"?incoming||"":ts};
  }catch{
    if(turn===version){
      status("Example unavailable. Select another example or reload to retry.");
      starter.disabled=false;
    }
    return;
  }
  if(turn!==version)return;

  let draft=null;
  try{
    if(reset)localStorage.removeItem(key());
    else if(id!=="import")draft=localStorage.getItem(key());
  }catch{}
  const source=draft??(lang.value==="abap"?data.abap:lang.value==="ts"?data.ts??data.js:data.js);
  if(lang.value==="abap")editor.load(source,abap,"ABAP");
  else loadSource(source,lang.value==="ts");
  el("back").href="./"+(sample?"#"+id:"");
  if(id!=="import")history.replaceState(null,"","#"+new URLSearchParams({id,lang:lang.value}));
  el("scope").textContent=sample?.partial?"Partial view. Run locally for custom controls, templates and formatting.":sample&&!sample.interactive?"Original first screen. Run edited code for a limited browser simulation. Use ZIP for full CAP behavior.":"";
  status("");
  el("code").inert=false;
  for(const name of ["run","reset","share","starter","lang","live"])el(name).disabled=false;
  el("zip").disabled=lang.value==="abap";
  el("run").textContent=lang.value==="abap"?"Translate & run":"▶ Run";
  el("snapshot").hidden=true;frame.hidden=false;el("snapshot").replaceChildren();
  frame.contentWindow.postMessage({clear:true},location.origin);
  if(id==="import"||draft!==null){
    live.checked=false;
    return status((draft!==null?"Local draft restored":"Imported code")+" · review and press Run");
  }
  if(sample&&!sample.interactive){
    if(sample.screen){
      frame.hidden=true;el("snapshot").hidden=false;
      const preview=document.createElement("iframe");
      preview.title="Original first screen";preview.src="preview.html#"+id;
      el("snapshot").replaceChildren(preview);
    }else status("Download ZIP to run this app locally");
  }else run();
}
el("reset").onclick=()=>openStarter(true,true);
starter.onchange=()=>openStarter();
lang.onchange=()=>openStarter(false,true);
el("run").onclick=run;
live.onchange=()=>{if(live.checked)run();else clearTimeout(pending)};
el("size").oninput=e=>document.documentElement.style.setProperty("--left",e.target.value+"%");
const drag=el("drag");
drag.onpointerdown=e=>{
  drag.setPointerCapture(e.pointerId);
  document.body.classList.add("resizing");
};
drag.onlostpointercapture=()=>document.body.classList.remove("resizing");
drag.onpointermove=e=>{
  if(!drag.hasPointerCapture(e.pointerId))return;
  const box=drag.parentElement.getBoundingClientRect();
  el("size").value=String(100*(e.clientX-box.left)/box.width);
  document.documentElement.style.setProperty("--left",el("size").value+"%");
};
el("wide").onclick=async()=>{
  const wide=document.body.classList.toggle("wide");
  el("wide").textContent=wide?"Exit full screen":"Full screen";
  try{if(wide)await document.documentElement.requestFullscreen();else if(document.fullscreenElement)await document.exitFullscreen()}catch{}
};
document.onfullscreenchange=()=>{if(!document.fullscreenElement){document.body.classList.remove("wide");el("wide").textContent="Full screen"}};
el("share").onclick=async()=>{
  if(lang.value==="abap")return status("Share the original via the sample permalink or translate it in the converter.");
  const link=new URL(location.href);
  link.hash=new URLSearchParams({lang:lang.value,code:editor.value}).toString();
  if(link.href.length>30000)return status("Share the ZIP for large programs");
  try{await navigator.clipboard.writeText(link.href);status("Link copied")}
  catch{info.messages=[link.href];tab="messages";show()}
};
el("zip").onclick=()=>download(editor.value,{typescript:lang.value==="ts",sample:sample?.id,schema:starter.value==="import"?schema:null}).catch(e=>status(e.message));
if(params.get("lang")==="ts"||params.get("lang")==="abap"&&catalog.some(x=>x.id===starter.value))lang.value=params.get("lang");
await openStarter(false,!!params.get("lang")&&lang.value!=="js");
// Only a same-origin embedding document may request its own displayed example.
if(window.parent!==window && params.has("code")){
  window.addEventListener("message",e=>{
    if(e.origin===location.origin && e.source===parent && e.data?.example===editor.value && editor.value===incoming)run();
  });
}
