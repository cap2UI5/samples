import {zipSync,strToU8} from "fflate";
import {createEditor} from "./editor.js";
import {LRLanguage} from "@codemirror/language";
import {js,highlight} from "./syntax.js";
import {parser as xml} from "@lezer/xml";
const el=k=>document.getElementById(k);
const frame=document.querySelector("iframe");
const editor=createEditor(el("code"));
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
  else highlight(output,JSON.stringify(tab==="events"?events:info.model,null,2)??"");
}
function send(data){
  clearTimeout(timer);
  timer=setTimeout(()=>{worker?.terminate();status("Stopped · time limit");},10000);
  worker.postMessage(data);
}
function run(){
  worker?.terminate();events=[];info={};show();status("Running…");
  worker=new Worker("worker.js",{type:"module"});
  worker.onerror=()=>{clearTimeout(timer);status("Could not start worker");};
  worker.onmessage=({data})=>{
    clearTimeout(timer);
    if(data.error || !data.xml){status(data.error||"Use the ZIP for this sample");return;}
    info=data;events.push({event:data.action||"INIT",ms:+data.ms.toFixed(2)});
    status(events.at(-1).event+" · "+events.at(-1).ms+" ms");
    frame.contentWindow.postMessage({xml:data.xml,model:data.model},location.origin);show();
  };
  send({source:editor.value});
}
window.addEventListener("message",e=>{
  if(e.source!==frame.contentWindow||e.origin!==location.origin)return;
  if(e.data.ready && info.xml)frame.contentWindow.postMessage(info,location.origin);
  if(e.data.error)status(e.data.error);
  if(worker && e.data.action)send(e.data);
});
for(const b of document.querySelectorAll("[data-tab]"))b.onclick=()=>{tab=b.dataset.tab;show();};
const starter=el("starter");
const params=new URLSearchParams(location.hash.slice(1));
starter.value=["493","494","ts"].includes(params.get("id"))?params.get("id"):"494";
async function reset(){
  const id=starter.value;
  const source=id==="ts"?ts:(await (await fetch(id+".json")).json()).js;
  if(starter.value!==id)return;
  loadSource(source,id==="ts");
  history.replaceState(null,"","#id="+id);
  run();
}
el("run").onclick=run;el("reset").onclick=starter.onchange=reset;
el("share").onclick=async()=>{
  const link=new URL(location.href);
  link.hash=new URLSearchParams({id:starter.value,code:editor.value}).toString();
  if(link.href.length>30000)return status("Share the ZIP for large programs");
  try{await navigator.clipboard.writeText(link.href);status("Link copied");}
  catch{info.messages=[link.href];tab="messages";show();}
};
el("zip").onclick=async()=>{
  const manifest=await (await fetch("starter.json")).json();
  const files={};
  if(starter.value==="ts"){
    manifest.devDependencies={typescript:"^5.9.3"};
    manifest.scripts.prestart="tsc";
    files["tsconfig.json"]=strToU8(JSON.stringify({compilerOptions:{target:"ES2022",module:"NodeNext",outDir:"srv/apps"},include:["src/*.ts"]}));
  }
  files["package.json"]=strToU8(JSON.stringify(manifest,null,2));
  files[starter.value==="ts"?"src/app.ts":"srv/apps/app.js"]=strToU8(editor.value);
  const name=editor.value.match(/defineApp\(\s*["'](\w+)/)?.[1]||"APP";
  files["README.md"]=strToU8("Run npm install and npm start. Open http://localhost:4004/rest/root/z2ui5?app_start="+name+" as alice with a blank password.");
  for(const f of ["LICENSE","ABAP-LICENSE"])files[f]=new Uint8Array(await (await fetch(f+".txt")).arrayBuffer());
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([zipSync(files)]));a.download="cap2ui5-lab.zip";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
if(params.has("studio")&&sessionStorage.getItem("studio-source")){loadSource(sessionStorage.getItem("studio-source"),false);sessionStorage.removeItem("studio-source");status("Review generated code and press Run");}else if(params.has("code")){loadSource(params.get("code"),starter.value==="ts");status("Review shared code before running");}else await reset();
