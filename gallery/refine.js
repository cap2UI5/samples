export const remoteOptions=`<details><summary>Optional model endpoint</summary>
<label><input id="remote" type="checkbox"> Send description and field labels to this endpoint instead</label>
<small>Only use a trusted Chat Completions endpoint with CORS. No customer data. Key stays in this tab.</small>
<input aria-label="Endpoint" id="endpoint" placeholder="https://…/v1/chat/completions">
<input aria-label="Model ID" id="modelId" placeholder="Model ID">
<input aria-label="API key" id="token" autocomplete="off" type="password" placeholder="Optional API key"></details>`;
export async function remote($,task,schema){
  const u=new URL($("endpoint").value);
  if(u.protocol!=="https:"&&!(u.protocol==="http:"&&["localhost","127.0.0.1"].includes(u.hostname)))throw Error("Use HTTPS or a local model.");
  const headers={"Content-Type":"application/json"};
  if($("token").value)headers.Authorization="Bearer "+$("token").value;
  const r=await fetch(u,{method:"POST",headers,redirect:"error",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(30000),
    body:JSON.stringify({model:$("modelId").value,messages:[{role:"system",content:"Return only JSON matching "+schema},{role:"user",content:task}]})});
  if(!r.ok)throw Error("Model request failed: "+r.status);
  return JSON.parse((await r.json()).choices[0].message.content);
}
export function change(items,task){
  const next=structuredClone(items);
  const match=task.match(/^(add|remove|rename|title)\s+(.+)$/i);
  if(!match)throw Error("Try Add Budget, Remove Email, Rename Name to Employee or Title Staff");
  const [,command,label]=match;
  const [before,after]=label.split(/ to /i);
  const index=next.findIndex(x=>x.label.toLowerCase()===before.toLowerCase());
  switch(command.toLowerCase()){
    case "add":
      if(next.length>=18)throw Error("Maximum 18 controls");
      next.splice(next.at(-1)?.type==="Button"?-1:next.length,0,{type:"Input",label});break;
    case "title":if(next[0]?.type==="Title")next[0].label=label;else next.unshift({type:"Title",label});break;
    case "remove":if(index<0)throw Error("Label not found");next.splice(index,1);break;
    case "rename":if(index<0||!after)throw Error("Use Rename Name to Employee");next[index].label=after;
  }
  return next;
}
