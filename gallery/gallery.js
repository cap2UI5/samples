import {highlight} from "./syntax.js";
const el = id => document.getElementById(id);
const { catalog, live } = await (await fetch("catalog.json")).json();
const groups = [...new Set(catalog.map(x=>x.group))].sort();
for(const g of groups) el("group").add(new Option(g,g));
let selected, mode="preview";
let highlightAbap;
async function showAbap() {
  const pre=el("abap").querySelector("pre");
  if (pre.firstElementChild || !pre.textContent) return;
  highlightAbap ??= (await import("./abap.js")).highlightAbap;
  highlightAbap(pre, pre.textContent);
}
function list(){
  const q = el("q").value.trim().toLowerCase();
  const matches = catalog.filter(x=>(!el("group").value || x.group===el("group").value) &&
    [x.title,x.keys,x.app,x.summary].join(" ").toLowerCase().includes(q));
  el("count").textContent=matches.length+" of "+catalog.length+" examples";
  el("items").replaceChildren(...matches.map(x=>{
    const b=document.createElement("button"), tag=document.createElement("b");
    tag.textContent=x.id+" / "+x.group;
    b.append(tag,x.title);
    b.setAttribute("aria-pressed",x===selected);
    b.onclick=()=>{location.hash=x.id};
    return b;
  }));
}
function display(){
  for(const b of document.querySelectorAll("[data-mode]")) b.setAttribute("aria-pressed",b.dataset.mode===mode);
  el("preview").hidden=mode!=="preview";
  el("source").hidden=mode==="preview";
  if(mode==="abap" || mode==="both") showAbap();
  for(const lang of ["js","abap"]) el(lang).hidden=mode!==lang && mode!=="both";
}
async function select(){
  const item=selected=catalog.find(x=>x.id===location.hash.slice(1))||catalog.find(x=>x.id==="493")||catalog[0];
  const {id,app,title,group,summary}=item;
  list();
  el("title").textContent=title;
  el("summary").textContent=summary;
  el("label").textContent=group+" / "+app;
  el("link").href="#"+id;
  el("lab").href="lab.html#id="+(["493","494"].includes(id)?id:"494");
  el("download").href=id+".zip";
  el("preview").src=live?"/rest/root/z2ui5?app_start="+app:"preview.html?app="+id+"#"+id;
  el("note").textContent=live?"Live CAP session · sign in as alice with an empty password.":"First screen rendered with UI5. Run locally for server events.";
  const data=await (await fetch(id+".json")).json();
  if(item!==selected)return;
  for(const lang of ["js","abap"]){
    const block=el(lang);
    const pre=block.querySelector("pre");
    if(lang==="js")highlight(pre,data.js);
    else pre.textContent=data.abap;
    const button=block.querySelector("button");
    button.onclick=async()=>{
      try { await navigator.clipboard.writeText(data[lang]); button.textContent="Copied"; }
      catch { button.textContent="Select the code to copy"; }
      setTimeout(()=>button.textContent=lang==="js"?"Copy JavaScript":"Copy ABAP",1500);
    };
  }
  display();
}
for(const b of document.querySelectorAll("[data-mode]")) b.onclick=()=>{mode=b.dataset.mode;display()};
el("q").oninput=list;
el("group").onchange=list;
window.onhashchange=select;
await select();
