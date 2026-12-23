// No host functions, file access or fetch exposed to the edited program.
// The Worker is also terminated by the editor if compilation stalls.
import ts from "typescript-browser";
import { getQuickJS } from "quickjs-emscripten";
let vm;
const bootstrap = function(){
  let app, xml, event, messages;
  const escape = s=>String(s).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;");
  class Builder {
    constructor(name="",parent){this.name=name;this.parent=parent;this.attrs={};this.children=[];}
    ele(arg){
      const name=typeof arg==="string"?arg:(arg.ns?arg.ns+":":"")+arg.n;
      const child=new Builder(name,this);this.children.push(child);return child;
    }
    tag(arg){return this.ele(arg);}
    a({n,v,t,b}){this.attrs[n]=v??t??b;return this;}
    up(){return this.parent || this;}
    render(){
      const body=this.children.map(x=>x.render()).join("");
      const attrs=Object.entries(this.attrs).map(([k,v])=>' '+k+'="'+escape(v)+'"').join("");
      return this.name?"<"+this.name+attrs+">"+body+"</"+this.name+">":body;
    }
    stringify(){return this.parent?this.parent.stringify():this.render();}
  }
  function defineApp(name,App){app=new App();}
  const api={defineApp,z2ui5_cl_ui5_view_builder:{factory:()=>new Builder()}};
  globalThis.require=name=>{
    if(name==="@sap/cds")return {default:{services:{}}};
    if(name!=="@cap2ui5/cds-plugin") throw Error("Run this dependency locally in CAP");
    return api;
  };
  globalThis.exports={};
  globalThis.console={log:(...args)=>messages.push(args.join(" "))};
  messages=[];
  globalThis.play=(action,values)=>{
    event=action;
    for(const [k,v] of Object.entries(values)) if(Object.hasOwn(app,k)&&typeof app[k]==="string") app[k]=v;
    const client={
      check_on_init:()=>!event, check_on_navigated:()=>!event, check_app_prev_stack:()=>false,
      _event_nav_app_leave:()=>"",check_on_event:name=>name?name===event:!!event,get_event:()=>event,
      _bind:key=>"{/"+key+"}",_event:key=>key,view_display:value=>{xml=String(value);},
      message_toast_display:s=>messages.push(String(s)),message_box_display:s=>messages.push(String(s.text??s))
    };
    const result=app.main(client);
    if(result?.then)throw Error("Async services require local CAP");
    const model=Object.fromEntries(Object.entries(app).filter(([,v])=>["number","boolean","string"].includes(typeof v)));
    const output=JSON.stringify({xml,model,messages});
    messages=[];
    return output;
  };
};
onmessage=async({data:{source,action="",values={}}})=>{
  try {
    let code="";
    if(source!==undefined){
      if(source.length>40000)throw Error("The editor accepts up to 40,000 characters");
      const result=ts.transpileModule(source,{reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
      if(result.diagnostics.length){
        const d=result.diagnostics[0];
        const line=(d.file?.getLineAndCharacterOfPosition(d.start??0).line??0)+1;
        postMessage({line,error:ts.flattenDiagnosticMessageText(d.messageText," ")});
        return;
      }
      code="("+bootstrap.toString()+")();\n"+result.outputText+"\n";
      const Q=await getQuickJS();
      vm=Q.newContext();
      vm.runtime.setMemoryLimit(12*1024*1024);
      vm.runtime.setMaxStackSize(256*1024);
    }
    const start=performance.now();
    vm.runtime.setInterruptHandler(()=>performance.now()-start>450);
    const result=vm.evalCode(code+"play("+JSON.stringify(action)+","+JSON.stringify(values)+")");
    const handle=result.error||result.value;
    try{
      const data=vm.dump(handle);
      if(result.error)throw Error(data.message||"Program stopped");
      if(typeof data!=="string"||data.length>120000)throw Error("Output exceeds preview limits");
      postMessage({...JSON.parse(data),ms:performance.now()-start,action,values});
    } finally {handle.dispose();}
  }catch(e){postMessage({error:String(e.message)});}
};
