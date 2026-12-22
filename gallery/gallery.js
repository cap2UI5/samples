import {highlight} from "./syntax.js";
const el = id => document.getElementById(id);
const { catalog, live } = await (await fetch("catalog.json")).json();
const groups = [...new Set(catalog.map(x=>x.group))].sort();
for(const g of groups) el("group").add(new Option(g,g));
const favorites=new Set();
try{for(const id of JSON.parse(localStorage.getItem("cap-stars")||"[]"))favorites.add(id)}catch{}
const params=new URLSearchParams(location.search);
for(const c of [...new Set(catalog.flatMap(x=>x.controls))].sort())el("control").add(new Option(c,c));
if(params.has("control"))el("control").value=params.get("control");
let selected, mode=["js","abap","both"].includes(params.get("mode"))?params.get("mode"):"preview";
for(const id of ["level","control","favorites"])el(id).onchange=list;
el("tiles").onclick=()=>{
  const tiles=document.body.classList.toggle("tiles");
  el("tiles").textContent=tiles?"List view":"Tile view";
  el("tiles").setAttribute("aria-pressed",tiles);
};
el("favorite").onclick=()=>{
  const id=selected.id;
  if(favorites.has(id))favorites.delete(id);else favorites.add(id);
  try{localStorage.setItem("cap-stars",JSON.stringify([...favorites]))}catch{}
  list();
};
let highlightAbap;
async function showAbap() {
  const pre=el("abap").querySelector("pre");
  if (pre.firstElementChild || !pre.textContent) return;
  highlightAbap ??= (await import("./abap.js")).highlightAbap;
  highlightAbap(pre, pre.textContent);
}
function list(){
  el("favorite").textContent=favorites.has(selected.id)?"★ Saved":"☆ Favorite";
  const q = el("q").value.trim().toLowerCase();
  const matches = catalog.filter(x=>(!el("group").value || x.group===el("group").value) &&
    (!el("favorites").checked||favorites.has(x.id)) &&
    (!el("control").value||x.controls.includes(el("control").value)) &&
    (!el("level").value||x.level===el("level").value) &&
    [x.title,x.keys,x.app,x.summary,...x.controls].join(" ").toLowerCase().includes(q));
  el("count").textContent=matches.length+" of "+catalog.length+" examples";
  el("items").replaceChildren(...matches.map(x=>{
    const b=document.createElement("button"), tag=document.createElement("b");
    tag.textContent=x.id+" / "+x.group;
    if(x.screen){
      const img=new Image();img.loading="lazy";img.alt="";img.src="screens/"+x.id+".jpg";b.append(img);
    }
    const meta=document.createElement("small");
    meta.textContent=x.level+" · "+(x.interactive?"Interactive":x.partial?"Partial view · local CAP":x.screen?"First screen · CAP events":"Local CAP");
    b.append(tag,x.title,meta);
    b.setAttribute("aria-pressed",x===selected);
    b.onclick=()=>{
      location.hash=x.id;
      if(document.body.classList.contains("tiles")||innerWidth<740)el("detail").scrollIntoView();
    };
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
  el("lab").href="lab.html#id="+id;
  el("convert").href="studio.html?tool=convert&id="+id;
  const guide=({Forms:"data-binding",Navigation:"navigation",Dialogs:"popups",Tables:"views"})[group]||"workbench";
  el("guide").href="https://cap2ui5.github.io/docs/guide/"+guide;
  const score=x=>Number(x.group===group)*4+x.controls.filter(c=>item.controls.includes(c)).length;
  el("related").replaceChildren("Related: ",...catalog.filter(x=>x!==item).sort((a,b)=>score(b)-score(a)).slice(0,3).map(x=>{
    const a=document.createElement("a");a.href="#"+x.id;a.textContent=x.id+" · "+x.title;return a;
  }));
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
