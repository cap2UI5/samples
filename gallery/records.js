// Keep the generated class readable. The browser has an in-memory service stub;
// exported projects use the generated CAP service.
function register(defineApp, cds, fields, title, mode) {
  const clean = value => String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;")
    .replaceAll('"',"&quot;").replaceAll("{","(").replaceAll("}",")");
  defineApp("MY_RECORDS", class {
    selected = "";
    detail = false;
    cache = "[]";
    constructor() {
      for (const {key} of fields) this[key] = "";
    }
    main(client) {
      const event = client.get_event() || "";
      const data = Object.fromEntries(fields.map(({key}) => [key,this[key]]));
      const srv = cds.services.DataService;
      if (srv) return this.persist(client, srv, event, data);
      let rows = JSON.parse(this.cache);
      if (event === "SAVE") {
        const ID = this.selected || String(Date.now());
        rows = [{ID,...data},...rows.filter(x => x.ID !== ID)];
      }
      if (event === "DELETE") rows = rows.filter(x => x.ID !== this.selected);
      this.cache = JSON.stringify(rows);
      this.display(client,event,rows);
    }
    async persist(client,srv,event,data) {
      const {Items} = srv.entities;
      if (event === "SAVE") {
        if (this.selected) await srv.update(Items,this.selected).with(data);
        else await srv.create(Items).entries(data);
      }
      if (event === "DELETE" && this.selected) await srv.delete(Items,this.selected);
      this.display(client,event,await srv.read(Items).limit(30));
    }
    display(client,event,rows) {
      if (["SAVE","DELETE","CANCEL","NEW"].includes(event)) {
        this.selected = "";
        this.detail = event === "NEW";
        for (const {key} of fields) this[key] = "";
      }
      if (event.startsWith("OPEN_")) {
        const row = rows.find(x => x.ID === event.slice(5));
        if (row) {
          this.selected = row.ID;
          this.detail = true;
          for (const {key} of fields) this[key] = row[key] || "";
        }
      }
      const button = (label,action) => `<Button text="${label}" press="${client._event(action)}"/>`;
      const inputs = fields.map(({label,key}) => `<Label text="${clean(label)}"/><Input value="${client._bind(key)}"/>`).join("");
      const form = inputs + button("Save","SAVE") + (this.selected ? button("Delete","DELETE") : "") + button("Cancel","CANCEL");
      const open = row => button("Edit","OPEN_"+row.ID);
      const table = mode === "Table";
      const head = fields.map(f => `<Column><Text text="${clean(f.label)}"/></Column>`).join("");
      const content = rows.map(row => {
        const values = fields.map(f => clean(row[f.key]));
        if (!table) return `<CustomListItem><HBox><Text text="${values.join(" · ")}"/>${open(row)}</HBox></CustomListItem>`;
        return `<ColumnListItem><cells>${values.map(v=>`<Text text="${v}"/>`).join("")}${open(row)}</cells></ColumnListItem>`;
      }).join("");
      const list = table ? `<Table><columns>${head}<Column/></columns><items>${content}</items></Table>` :
        `<List><items>${content}</items></List>`;
      const split = mode === "Master-detail";
      const body = split ? (this.detail ? form : button("New","NEW")+list) : form+list;
      client.view_display(`<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"><Page title="${clean(title)}"><VBox class="sapUiSmallMargin">${body}</VBox></Page></mvc:View>`);
      if (mode === "Dialog" && event === "SAVE") client.message_box_display("Record saved");
    }
  });
}

export function records(items,mode){
  const title=items.find(i=>i.type==="Title")?.label||"Records";
  const fields=items.filter(i=>i.type==="Input").map(({label},i)=>({label,key:"field"+i}));
  if(!fields.length)fields.push({label:"Name",key:"field0"});
  const schema="namespace workspace;\nentity Records : cuid {\n"+fields.map(({key,label})=>
    "  @title: '"+label.replaceAll("'","''").replace(/[\r\n]/g," ")+"' "+key+" : String(500);").join("\n")+"\n}\n";
  const source='import cds from "@sap/cds";\nimport {defineApp} from "@cap2ui5/cds-plugin";\n\n'+
    register.toString()+"\n\nregister(defineApp, cds, "+JSON.stringify(fields,null,2)+", "+JSON.stringify(title)+", "+JSON.stringify(mode)+");\n";
  return {source,schema:"using { cuid } from '@sap/cds/common';\n"+schema};
}
