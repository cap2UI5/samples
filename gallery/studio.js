import {highlight} from "./syntax.js";
import {kinds,generate,localForm,form,infer} from "./forms.js";
import {orders,integrations} from "./workshop.js";
const $=id=>document.getElementById(id);
const tool=new URLSearchParams(location.search).get("tool")||"layout";
const left=$("controls"),right=$("result"),status=msg=>$("status").textContent=msg;
const mode='<label><input type="checkbox" id="model"> Use on-device AI (requires a ready browser model)</label>';
const heading=(name,description)=>{
  document.title=name+" · cap2UI5";
  document.querySelector("h1").textContent=name;
  $("intro").textContent=description;
  document.querySelector('nav a[href="?tool='+tool+'"]')?.classList.add("active");
};
function button(label,fn){
  const b=document.createElement("button");b.textContent=label;b.onclick=fn;return b;
}
function output(){
  right.innerHTML='<h2>UI5 preview</h2><iframe src="surface.html" title="UI5 preview"></iframe><div class="bar"><button class="primary" id="edit">Open in playground</button><button id="save">Download JS</button></div><details><summary>JavaScript</summary><pre id="code"></pre></details>';
  const frame=right.querySelector("iframe");
  let worker,rendered,timer;
  const draw=()=>frame.contentWindow.postMessage(rendered,location.origin);
  window.addEventListener("message",e=>{
    if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
    if(e.data.ready&&rendered)draw();
    if(e.data.action&&worker)worker.postMessage({action:e.data.action,values:e.data.values});
    if(e.data.error)status(e.data.error);
  });
  $("edit").onclick=()=>{
    sessionStorage.setItem("studio-source",$("code").textContent);
    location.href="lab.html#studio";
  };
  $("save").onclick=()=>{
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([$("code").textContent],{type:"text/javascript"}));
    link.download="app.js";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  };
  return source=>{
    status("");highlight($("code"),source);worker?.terminate();clearTimeout(timer);rendered=null;
    frame.contentWindow.postMessage({clear:true},location.origin);
    for(const id of ["save","edit"])$(id).disabled=!source;
    if(!source)return;
    worker=new Worker("worker.js",{type:"module"});
    timer=setTimeout(()=>{worker.terminate();status("Preview timed out. Use CAP locally.")},12000);
    worker.onmessage=({data})=>{
      clearTimeout(timer);
      if(data.error||!data.xml)return status(data.error||"Run the exported app locally in CAP.");
      rendered={xml:data.xml,model:data.model};draw();
      if(data.messages.length)status(data.messages.join(" "));
    };
    worker.postMessage({source});
  };
}
function layout(){
  const ai=tool==="builder";
  heading(ai?"AI App Builder":"Layout Editor",ai?
    "Describe a form. Generate it with a browser model or use local templates for travel, orders, expenses, contacts and tickets. Edit the result below.":
    "Drag controls onto the list or click to add. Reorder with the arrows. Buttons submit a local summary. Open the playground to export the complete CAP project.");
  left.innerHTML=(ai?'<label>Describe your app<textarea maxlength="800" id="prompt">Travel request with Employee, Destination and Budget</textarea></label>'+mode+'<div class="bar"><button class="primary" id="generate">Generate form</button></div>':"")+
  '<h2>Controls</h2><div class="bar" id="palette"></div><small>Labels use plain text. All buttons share the same submit event.</small><h2>Layout</h2><div id="rows"></div><button id="clear">Clear layout</button>';
  const preview=output();
  let items=localForm("Contact: Name, Email");
  function add(type,index=items.length){
    if(items.length>=18)return status("Maximum 18 controls");
    items.splice(index,0,{type,label:type});render();
  }
  for(const type of kinds){
    const b=button("+ "+type,()=>add(type));b.draggable=true;
    b.ondragstart=e=>e.dataTransfer.setData("text/plain",type);
    $("palette").append(b);
  }
  $("rows").ondragover=e=>e.preventDefault();
  $("rows").ondrop=e=>{
    e.preventDefault();const type=e.dataTransfer.getData("text/plain");
    if(kinds.includes(type))add(type,Number(e.target.closest(".row")?.dataset.index??items.length));
  };
  function render(){
    const box=$("rows");box.replaceChildren();
    if(!items.length)box.textContent="Drop a control here";
    items.forEach((item,i)=>{
      const row=document.createElement("div");row.className="row";row.dataset.index=i;
      const input=document.createElement("input");input.value=item.label;input.maxLength=64;
      input.setAttribute("aria-label",item.type+" "+(i+1));
      input.onchange=()=>{item.label=input.value;preview(generate(items))};
      row.append(item.type,input);
      for(const [label,delta] of [["↑",-1],["↓",1],["×",0]]){
        const b=button(label,()=>{
          items.splice(i,1);if(delta)items.splice(i+delta,0,item);render();
        });
        b.disabled=!!delta&&!items[i+delta];b.title=({ "↑":"Move up","↓":"Move down","×":"Remove"})[label]+" "+item.type;
        row.append(b);
      }
      box.append(row);
    });
    preview(generate(items));
  }
  $("clear").onclick=()=>{items=[];render()};
  if(ai)$("generate").onclick=async()=>{
    $("generate").disabled=true;
    try{
      const task=$("prompt").value;
      const model=$("model").checked;
      items=model?form(await infer(task,'{"title":"string","fields":["label"],"action":"string"}')):localForm(task);
      render();status(model?"Generated with on-device AI":"Generated from local templates");
    }catch(e){status(e.message)}finally{$("generate").disabled=false}
  };
  render();
}
async function convert(){
  heading("ABAP Converter","Translate one abap2UI5 class with @cap2ui5/abap2js 0.10.0 in your browser. The preview supports simple forms. Run complex screens and services in CAP.");
  left.innerHTML='<strong>ABAP class</strong><div id="abap" class="editor"></div><div class="bar"><button class="primary" id="translate">Translate</button><button id="example">Load 494</button></div><a href="ABAP-LICENSE.txt">Sample license</a>';
  const {abapEditor}=await import("./abap.js");
  const editor=abapEditor($("abap"));
  const show=output();show("");
  const translate=$("translate");
  translate.onclick=()=>{
    if(editor.value.length>60000){show("");return status("Use a single class up to 60,000 characters.");}
    translate.disabled=true;show("");status("Translating…");
    const w=new Worker("convert.js");
    const finish=data=>{
      clearTimeout(timeout);w.terminate();translate.disabled=false;
      if(data.error)return status(data.error);
      show(data);right.querySelector("details").open=true;
    };
    const timeout=setTimeout(()=>finish({error:"Translation exceeded 20 seconds."}),20000);
    w.onmessage=e=>finish(e.data);w.onerror=e=>finish({error:e.message||"Translation failed"});
    w.postMessage(editor.value);
  };
  $("example").onclick=async()=>{
    editor.load((await (await fetch("494.json")).json()).abap);
  };
  await $("example").onclick();
}
if(tool==="convert") convert().catch(e=>status(e.message));
else if(tool==="agent")orders({$,heading,left,right,status,mode});
else if(tool==="integrations")integrations({$,heading,left,right,status});
else layout();

// Select the model only when it is already provisioned. Never trigger a download on page load.
if($("model") && globalThis.LanguageModel){
  let touched=false;
  $("model").onchange=()=>{touched=true};
  LanguageModel.availability().then(state=>{
    if(!touched && state==="available")$("model").checked=true;
  }).catch(()=>{});
}
