// Convert a small set of XML elements into controls. Never instantiate
// arbitrary XML, event expressions, modules or URLs from edited code.
sap.ui.define(["sap/m/VBox","sap/m/Text","sap/m/Title","sap/m/Input","sap/m/Button","sap/m/Label","sap/m/Table","sap/m/Column","sap/m/ColumnListItem","sap/m/List","sap/m/CustomListItem","sap/m/MessageBox"],
function(VBox,Text,Title,Input,Button,Label,Table,Column,ColumnListItem,List,CustomListItem,MessageBox){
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
    const action=node=>{
      const button=new Button();button.setText(node.getAttribute("text")||"Open");
      button.attachPress(()=>parent.postMessage({action:node.getAttribute("press"),values},location.origin));
      return button;
    };
    const cell=node=>{
      if(node.localName==="Button")return action(node);
      const c=new Text();c.setText(node.getAttribute("text")||"");return c;
    };
    for(const node of elements){
      if(node.parentElement?.closest("Table,List"))continue;
      if(node.localName==="Table"||node.localName==="List"){
        const table=node.localName==="Table";
        const collection=table?new Table():new List();
        if(table)for(const col of node.querySelectorAll("Column")){
          const c=new Column();if(col.firstElementChild)c.setHeader(cell(col.firstElementChild));collection.addColumn(c);
        }
        for(const row of node.querySelectorAll("ColumnListItem,CustomListItem")){
          const controls=Array.from(row.querySelectorAll("Text,Button"),cell);
          collection.addItem(table?new ColumnListItem({cells:controls}):new CustomListItem({content:controls}));
        }
        box.addItem(collection);continue;
      }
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
    if(e.data.messages?.includes("Record saved"))MessageBox.success("Record saved");
  });
  parent.postMessage({ready:true},location.origin);
});
