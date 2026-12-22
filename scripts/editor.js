import {EditorState} from "@codemirror/state";
import {EditorView, keymap, lineNumbers, highlightActiveLine} from "@codemirror/view";
import {syntaxHighlighting, bracketMatching} from "@codemirror/language";
import {defaultKeymap, history, historyKeymap} from "@codemirror/commands";
import {classHighlighter} from "@lezer/highlight";

export function createEditor(parent) {
  const view = new EditorView({parent});
  return {
    get value() { return view.state.doc.toString(); },
    load(doc, language, label) {
      // Reset history when opening a different starter or a shared app.
      view.setState(EditorState.create({
        doc,
        extensions: [
          language,
          syntaxHighlighting(classHighlighter),
          EditorView.contentAttributes.of({"aria-label": label}),
          EditorView.lineWrapping, lineNumbers(), highlightActiveLine(), bracketMatching(), history(),
          keymap.of([...defaultKeymap, ...historyKeymap])
        ]
      }));
    }
  };
}
