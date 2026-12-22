import {EditorState} from "@codemirror/state";
import {EditorView, keymap, lineNumbers, highlightActiveLine} from "@codemirror/view";
import {LRLanguage, syntaxHighlighting, bracketMatching} from "@codemirror/language";
import {defaultKeymap, history, historyKeymap} from "@codemirror/commands";
import {classHighlighter} from "@lezer/highlight";
import {js} from "./syntax.js";

export function createEditor(parent) {
  const view = new EditorView({parent});
  return {
    get value() { return view.state.doc.toString(); },
    load(doc, typescript) {
      // Reset history when opening a different starter or a shared app.
      view.setState(EditorState.create({
        doc,
        extensions: [
          LRLanguage.define({parser: typescript ? js.configure({dialect: "ts"}) : js}),
          syntaxHighlighting(classHighlighter),
          EditorView.contentAttributes.of({"aria-label": typescript ? "TypeScript" : "JavaScript"}),
          EditorView.lineWrapping, lineNumbers(), highlightActiveLine(), bracketMatching(), history(),
          keymap.of([...defaultKeymap, ...historyKeymap])
        ]
      }));
    }
  };
}
