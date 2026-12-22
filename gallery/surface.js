// Convert a small set of XML elements into controls. Never instantiate
// arbitrary XML, event expressions, modules or URLs from edited code.
sap.ui.define(["sap/m/VBox","sap/m/Text","sap/m/Title","sap/m/Input","sap/m/Button","sap/m/Label"],
function(VBox,Text,Title,Input,Button,Label){
  const root=document.getElementById("root");
  let previous;
  window.addEventListener("message",e=>{if(e.source===parent && e.origin===location.origin && e.data?.clear){previous?.destroy();previous=null;root.replaceChildren();}});
  window.addEventListener("message",e=>{
    if(e.source!==parent || e.origin!==location.origin || !e.data?.xml)return;
    const {xml,model}=e.data;
    const doc=new DOMParser().parseFromString(xml,"application/xml");
    const elements=[...doc.getElementsByTagName("*")];
    if(doc.querySelector("parsererror") || elements.length>150){
      parent.postMessage({error:"Invalid XML or too many elements"},location.origin);return;
    }
    const resolve=v=>(v||"").replace(/\{\/([a-zA-Z0-9_]+)\}/g,(_,k)=>String(model[k]??""));
    const values=Object.create(null);
    const box=new VBox();
    for(const node of elements){
      const attr=k=>node.getAttribute(k)||"";
      const text=resolve(attr("text")||attr("title"));
      const name=node.localName;
      let c;
      if(name==="Input"){
        const k=attr("value").match(/^\{\/(\w+)\}$/)?.[1];
        c=new Input();c.setValue(resolve(attr("value")));
        c.attachLiveChange(ev=>{if(k)values[k]=ev.getParameter("value");});
      }else if(name==="Button"){
        c=new Button({type:"Emphasized"});c.setText(text);
        c.attachPress(()=>parent.postMessage({action:attr("press"),values},location.origin));
      }else if(text){
        c=["Title","Page"].includes(name)?new Title():name==="Label"?new Label():new Text();
        c.setText(text);
      }
      if(c)box.addItem(c.addStyleClass("sapUiTinyMarginBottom"));
    }
    previous?.destroy();root.replaceChildren();box.placeAt(root);previous=box;
  });
  parent.postMessage({ready:true},location.origin);
});
