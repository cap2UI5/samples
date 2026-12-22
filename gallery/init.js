sap.ui.define(["sap/ui/core/mvc/XMLView","sap/ui/model/json/JSONModel","sap/ui/core/mvc/Controller","sap/ui/core/Fragment","sap/m/MessageToast"],
function(XMLView,JSONModel,Controller,Fragment,MessageToast){
  const status=document.getElementById("status");
  const demo=()=>MessageToast.show("Run locally to send this event to CAP.");
  async function render(){
    const id=location.hash.slice(1);
    if(!/^\d{3}$/.test(id))throw Error("Unknown sample");
    const {xml:source,model}=await (await fetch(id+".json")).json();
    let xml=source;
    // The static site has no CAP custom controls, formatter or XML preprocessor.
    if(/<z2ui5:|core:require="[^"]*z2ui5\/model\/formatter|<template:/.test(xml)){
      const doc=new DOMParser().parseFromString(xml,"application/xml");
      for(const node of [...doc.getElementsByTagName("*")]){
        if(node.prefix==="z2ui5"||node.prefix==="template"){node.remove();continue}
        node.removeAttribute("core:require");
        for(const a of [...node.attributes])if(a.value.includes("Formatter."))node.removeAttribute(a.name);
      }
      xml=new XMLSerializer().serializeToString(doc);
      status.textContent="Partial view · use CAP for custom controls, templates and formatting.";
    }
    const controller=new Controller();
    controller.eB=controller.eF=demo;
    const popup=xml.startsWith("<core:FragmentDefinition");
    const view=popup ? await Fragment.load({definition:xml,controller}) : await XMLView.create({definition:xml,controller});
    view.setModel(new JSONModel(model));
    status.hidden=source===xml;
    if(popup)view.open();
    else view.placeAt("app");
  }
  render().catch(()=>{status.textContent="This view needs the CAP runtime. Download the project to open it locally."});
});
