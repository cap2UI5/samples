// Annotate the generated dialect without changing the shipped JavaScript.
export function typescript(js) {
  let source = js.replace("main(client)", "main(client: Client)")
    .replace("view_display(back)", "view_display(back?: boolean)")
    .replace("_sub = (s, off, len)", "_sub = (s: string, off: number, len?: number)")
    .replaceAll("(s) => Array.from(s,", "(s: string) => Array.from(s,")
    .replace(/^  (\w+)\(\{ ([\w ,="]+) \} = \{\}\)/gm, (_,method,args) =>
      "  "+method+"({ "+args+" }: { "+args.split(", ").map(a=>a.split(" ")[0]+"?: "+(method==="gross_amount"?"number":a==="parent"?"z2ui5_cl_ui5_view_builder":"string")).join("; ")+" } = {})")
    .replace(/^  email = \{/m,"  email: Partial<Record<'email'|'subject'|'body'|'cc'|'bcc', string>> = {")
    .replace(/^  s_result + = \{ +\/\/ z2ui5_cl_smp_app_489/m,"  s_result: Partial<{product:string; quantity:string}> = { // z2ui5_cl_smp_app_489");
  source=source.replace("class {","class {\n  [field: string]: unknown;"+(source.includes("this.client")?"\n  declare client: Client;":""));
  if (source.includes("Client")) source='import type { Client } from "@cap2ui5/cds-plugin";\n'+source;
  if (/^  (t_tab|t_messages) = t\.table\(/m.test(source)) {
    source=source.replace(/^  (t_tab|t_messages) = t\.table\(/gm,"  $1 = sparse(");
    source+="\nfunction sparse<R extends object>(row: R): Partial<R>[] { return t.table(row); }\n";
  }
  return source;
}
