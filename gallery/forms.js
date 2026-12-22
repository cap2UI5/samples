// The model can produce a bounded form description only. All code comes from this generator.
const text=s=>String(s??"").replace(/[^\p{L}\p{N} .,:!?()/_-]/gu,"").trim().slice(0,64);
export const kinds=["Title","Text","Input","Button"];
export function form(spec){
  if(typeof spec.title!=="string"||!Array.isArray(spec.fields)||!spec.fields.length||
     spec.fields.some(x=>typeof x!=="string"||!text(x)))throw Error("Expected a title and field labels");
  return [{type:"Title",label:text(spec.title)||"Details"},...spec.fields.slice(0,10).map(label=>({type:"Input",label:text(label)})),
          {type:"Button",label:text(spec.action)||"Submit"}];
}
export function generate(items){
  const attributes=[],nodes=[];
  for(const [i,{type,label}] of items.entries()){
    if(!kinds.includes(type))throw Error("Unsupported control");
    const value=text(label)||type;
    if(type==="Input"){
      attributes.push("  field"+i+' = "";');
      nodes.push('<Label text="'+value+'"/>', '<Input value="${client._bind(\'field'+i+'\')}"/>');
    }else if(type==="Button"){
      nodes.push('<Button text="'+value+'" press="${client._event(\'SUBMIT\')}"/>');
    }else nodes.push('<'+type+' text="'+value+'"/>');
  }
  return `import { defineApp } from "@cap2ui5/cds-plugin";

defineApp("MY_FORM", class {
${attributes.join("\n")}
  result = "";

  main(client) {
    if (client.check_on_event("SUBMIT")) {
      this.result = "Submitted " +
        [${items.flatMap((x,i)=>x.type==="Input"?["this.field"+i]:[]).join(", ")}].join(" · ");
    }
    if (client.check_on_navigated()) {
      client.view_display(\`<mvc:View
        xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m">
        <Page title="My form"><VBox class="sapUiSmallMargin">
          ${nodes.join("\n          ")}
          <Text text="\${client._bind('result')}"/>
        </VBox></Page>
      </mvc:View>\`);
    }
  }
});
`;
}
const templates=[
  ["travel trip flight destination business journey hotel leave vacation holiday reise urlaub", "Travel request",["Employee","Destination","Departure","Return"]],
  ["supplier customer contact onboarding vendor person email registration sign signup kunde", "Contact details",["Name","Email","Company"]],
  ["maintenance support ticket incident computer service repair issue equipment laptop bug störung", "Service ticket",["Requester","Asset","Problem"]],
  ["order purchase procurement product quantity supplier price amount material invoice bestellung einkauf","Purchase request",["Item","Quantity","Supplier","Amount"]],
  ["expense reimbursement receipt costs claim currency payment spesen","Expense claim",["Employee","Amount","Currency","Reason"]]
];
export function localForm(prompt){
  const words=prompt.toLowerCase().match(/[\p{L}]+/gu)||[];
  const ranked=templates.map(([keys,title,fields])=>({title,fields,
    score:words.filter(w=>keys.split(" ").some(k=>k===w||k+"s"===w)).length})).sort((a,b)=>b.score-a.score);
  const [title,list]=prompt.split(/:| with | mit /i);
  const fields=list?.split(/,| and | und /i).filter(x=>text(x));
  if(!ranked[0].score&&!fields?.length)throw Error("Try a travel request, ticket, order, contact or expense. Or write Title: Field, Field.");
  return form(fields?.length?{title,fields}:ranked[0]);
}
export async function infer(prompt,schema){
  if(!globalThis.LanguageModel||await LanguageModel.availability()!=="available")
    throw Error("No ready on-device model. Choose the local template option or use a browser with a ready Prompt API model.");
  const model=await LanguageModel.create();
  try{
    const reply=await model.prompt("Respond only with JSON matching "+schema+". Task: "+prompt);
    return JSON.parse(reply.replace(/^\s*```(?:json)?|```\s*$/g,""));
  }finally{model.destroy()}
}
