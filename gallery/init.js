sap.ui.define(["sap/ui/core/mvc/XMLView","sap/ui/model/json/JSONModel","sap/ui/core/mvc/Controller","sap/ui/core/Fragment","sap/m/MessageToast"],
function(XMLView,JSONModel,Controller,Fragment,MessageToast){
  const status=document.getElementById("status");
  const demo=()=>MessageToast.show("Run locally to send this event to CAP.");
  async function render(){
    const id=location.hash.slice(1);
    if(!/^\d{3}$/.test(id))throw Error("Unknown sample");
    const {xml,model}=await (await fetch(id+".json")).json();
    const controller=new Controller();
    controller.eB=controller.eF=demo;
    const popup=xml.startsWith("<core:FragmentDefinition");
    const view=popup ? await Fragment.load({definition:xml,controller}) : await XMLView.create({definition:xml,controller});
    view.setModel(new JSONModel(model));
    status.hidden=true;
    if(popup)view.open();
    else view.placeAt("app");
  }
  render().catch(()=>{status.textContent="This view needs the CAP runtime. Download the project to open it locally."});
});
