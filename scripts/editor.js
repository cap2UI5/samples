import {EditorState} from "@codemirror/state";
import {EditorView, keymap, lineNumbers, highlightActiveLine} from "@codemirror/view";
import {syntaxHighlighting, bracketMatching} from "@codemirror/language";
import {defaultKeymap, history, historyKeymap} from "@codemirror/commands";
import {classHighlighter} from "@lezer/highlight";

import {autocompletion,completionKeymap} from "@codemirror/autocomplete";
import {setDiagnostics,lintGutter} from "@codemirror/lint";
const members=["_bind","_event","check_on_init","check_on_event","check_on_navigated","view_display","message_box_display","message_toast_display","get_event"];
const tags=["Button","Text","Title","Input","Label","Page","VBox","Table","List","Dialog","Column","ColumnListItem"];
function complete(context){
  const token=context.matchBefore(/(?:client\.|<)[\w]*$/);
  if(!token)return null;
  const control=token.text.startsWith("<");
  return {from:token.from+(control?1:7),options:(control?tags:members).map(label=>({label,type:control?"class":"method"}))};
}
export function createEditor(parent, changed=()=>{}) {
  const view = new EditorView({parent});
  return {
    diagnose(message,line=1){
      const {from,to}=view.state.doc.line(Math.min(view.state.doc.lines,Math.max(1,line)));
      view.dispatch(setDiagnostics(view.state,message?[{from,to,severity:"error",message}]:[]));
    },
    get value() { return view.state.doc.toString(); },
    load(doc, language, label) {
      // Reset history when opening a different starter or a shared app.
      view.setState(EditorState.create({
        doc,
        extensions: [
          language,
          EditorView.updateListener.of(update=>{if(update.docChanged)changed(update.state.doc.toString())}),
          lintGutter(),
          label==="ABAP"?[]:[autocompletion({override:[complete]}),keymap.of(completionKeymap)],
          syntaxHighlighting(classHighlighter),
          EditorView.contentAttributes.of({"aria-label": label}),
          EditorView.lineWrapping, lineNumbers(), highlightActiveLine(), bracketMatching(), history(),
          keymap.of([...defaultKeymap, ...historyKeymap])
        ]
      }));
    }
  };
}
