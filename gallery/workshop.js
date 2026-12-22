import {highlight} from "./syntax.js";
import {infer} from "./forms.js";

const ordersData=[["Workstations",18240],["Warehouse scanners",12450],["Docking stations",11600],["Labels",490]];
const workshop="https://github.com/cap2UI5/samples-stack/blob/main/WORKSHOPS.md";
export function orders({$,heading,left,right,status,mode}){
  heading("AI Agent","Give the assistant an order search. Watch the UI5 view update, then take over. This demo uses browser data. The workshop connects to a CAP server over MCP.");
  left.innerHTML='<label>Task<textarea id="task" maxlength="400">Show the largest order over 10000 EUR</textarea></label>'+mode+
    '<div class="bar"><button id="run" class="primary">Run task</button><button id="reset">Reset</button></div><small>Without AI use “largest” or “smallest” and a minimum amount in whole euros.</small><h2>Activity</h2><ol id="trace" aria-live="polite"></ol><a href="'+workshop+'#purchase-approvals">Run the MCP workshop →</a>';
  right.innerHTML='<h2>Purchase orders · Local demo</h2><iframe title="Order preview" src="surface.html"></iframe><div class="bar"><button id="approve" class="primary" disabled>Approve</button><button disabled id="reject">Reject</button></div>';
  const frame=right.querySelector("iframe");
  let snapshot,selected,epoch=0;
  const draw=()=>frame.contentWindow.postMessage(snapshot,location.origin);
  function list(rows,title){
    snapshot={model:{},xml:'<Page title="'+title+'">'+rows.map(([name,amount])=>'<Text text="'+name+' · €'+amount+'"/>').join("")+'</Page>'};
    draw();
  }
  window.addEventListener("message",e=>{
    if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data.ready)draw();
  });
  const log=line=>{
    const item=document.createElement("li");item.textContent=line;$("trace").append(item);
  };
  function reset(){
    epoch++;selected=null;$("approve").disabled=$("reject").disabled=true;
    $("trace").replaceChildren();$("run").disabled=false;status("");list(ordersData,"Open orders");
  }
  $("reset").onclick=reset;
  $("run").onclick=async()=>{
    reset();const token=epoch;$("run").disabled=true;
    const task=$("task").value, ai=$("model").checked;
    try{
      log(ai?"Planning with browser AI":"Planning with local rules");
      const plan=ai?await infer(task,'{"minimum":0,"sort":"largest"} where minimum is a whole EUR amount and sort is largest or smallest'):
        {minimum:Number(task.match(/\d+/)?.[0]||0),sort:/smallest|lowest/i.test(task)?"smallest":"largest"};
      if(token!==epoch)return;
      if(!Number.isSafeInteger(plan.minimum)||plan.minimum<0||!["largest","smallest"].includes(plan.sort))throw Error("Invalid search. Use whole euros.");
      const rows=ordersData.filter(r=>r[1]>plan.minimum);
      log("SEARCH · over €"+plan.minimum+" · "+rows.length+" results");
      list(rows,"Filtered orders");
      if(!rows.length)return;
      await new Promise(resolve=>setTimeout(resolve,700));
      if(token!==epoch)return;
      selected=rows[plan.sort==="largest"?0:rows.length-1];
      log("DETAIL · "+selected[0]);list([selected],"Waiting for human review");
      log("HANDOVER · Only you can approve or reject.");
      $("approve").disabled=$("reject").disabled=false;
    }catch(e){if(token===epoch)status(e.message)}
    finally{if(token===epoch)$("run").disabled=false}
  };
  for(const [id,title] of [["approve","Approved"],["reject","Rejected"]]){
    $(id).onclick=()=>{
      if(!selected)return;
      log("Human · "+title);list([selected],title);selected=null;
      $("approve").disabled=$("reject").disabled=true;
    };
  }
  reset();
}
export function integrations({$,heading,left,right,status}){
  heading("Integration Explorer","Change the inputs and inspect simulated requests and responses. These fixtures run locally in your tab. Follow the links to the real CAP code and setup.");
  const catalog=[
    ["S/4HANA · OData","Business partner ID","1000000","001","005",
      key=>["GET /A_BusinessPartner('"+key+"')",key==="1000000"?{BusinessPartner:key,BusinessPartnerFullName:"Example Supply"}:{error:"No matching partner"}]],
    ["ABAP · RFC","User name","ALICE","002","006",key=>[{function:"BAPI_USER_GET_DETAIL",USERNAME:key},{ADDRESS:{FULLNAME:key.toUpperCase()},RETURN:[]}]],
    ["HANA · CAP query","Minimum EUR","10000","004","004",value=>{
      if(!/^\d+$/.test(value))throw Error("Enter whole euros.");
      return ["SELECT.from('Orders').where({amount:{'>':"+value+"}})",ordersData.filter(r=>r[1]>Number(value)).map(([item,amount])=>({item,amount}))];
    }],
    ["Workflow · Approval","Order ID","PO-42","004","purchase-approvals",orderID=>[{method:"POST",path:"/v1/workflow-instances",context:{orderID}},{id:"demo-"+orderID,status:"RUNNING"}]]
  ];
  left.innerHTML='<label>Integration<select id="service"></select></label><label><span id="label"></span><input id="key" maxlength="40"></label><button class="primary" id="execute">Run simulation</button><p><a id="source">Open app source ↗</a> · <a href="'+workshop+'">Setup guide ↗</a></p>';
  right.innerHTML='<h2>Request</h2><pre id="request"></pre><h2>Mock response</h2><pre id="response"></pre>';
  catalog.forEach(([name],i)=>$("service").add(new Option(name,i)));
  function run(){
    status("");$("request").textContent=$("response").textContent="";
    try{
      const key=$("key").value.trim();
      if(!/^[a-zA-Z0-9_-]+$/.test(key))throw Error("Enter an ID or amount.");
      const [req,res]=catalog[$("service").selectedIndex][5](key);
      if (typeof req==="string" && req.startsWith("GET ")) $("request").textContent=req;
      else highlight($("request"),typeof req==="string"?req:JSON.stringify(req,null,2));
      highlight($("response"),JSON.stringify(res,null,2));
    }catch(e){status(e.message)}
  }
  $("service").onchange=()=>{
    const [,label,key,app]=catalog[$("service").selectedIndex];
    $("label").textContent=label;$("key").value=key;
    $("source").href="https://github.com/cap2UI5/samples-stack/blob/main/srv/apps/z2ui5_cl_caps_app_"+app+".js";
    run();
  };
  $("execute").onclick=run;$("service").onchange();
}
