import {StreamLanguage} from "@codemirror/language";
import {highlight} from "./render.js";
import {createEditor} from "./editor.js";

const keywords = new Set(`
  abstract accept accepting access add alias aliases all and append assigning assign
  ascending as at begin binary by bypassing call case catch changing check class
  class-data class-events class-methods clear close comparing concatenate cond
  constants continue corresponding create data default definition deferred delete
  descending describe distinct do else elseif end endcase endclass enddo endform
  endfunction endif endinterface endloop endmethod endselect endtry endwhile event
  events exceptions exit exporting final find for form friends from function
  group having hashed if implementation importing in include index initial
  initialization insert interface interfaces into is key like line lines loop
  message method methods mod modify move new next no non-unique not of on optional
  or order others parameters private protected public raise raising read read-only
  ref reference refresh replace report returning return search section select
  set single sort sorted split standard statics structure submit subtract switch
  table tables then to translate transporting try type types unassign unique
  update using value when where while with write field-symbol field-symbols
  bound assigned supplied between eq ne gt ge lt le co cn ca na cs ns cp np
`.trim().split(/\s+/));
const precedesType = new Set(["class","interface","interfaces","type","like","new","to","of"]);
const precedesMethod = new Set(["method","methods","class-methods"]);

// ABAP keywords are case-insensitive and can also be used as identifiers.
// Keep template expressions in the normal lexer, including nested templates.
export const abap = StreamLanguage.define({
  name: "abap",
  startState: () => ({template:false, depth:0, previous:""}),
  token(s, state) {
    if (state.template) {
      if (s.eat("{")) {
        state.depth++;
        state.template=false;
        state.previous="{";
        return "punctuation";
      }
      while (!s.eol() && s.peek()!=="{") {
        const c=s.next();
        if (c==="\\") s.next();
        if (c==="|") { state.template=false; break; }
      }
      return "string";
    }
    if ((s.sol() && s.peek()==="*") || s.peek()==='"') {
      s.skipToEnd();
      return "comment";
    }
    if (s.eatSpace()) return null;
    const prev=state.previous;
    state.previous="";
    if (s.eat("|")) { state.template=true; return "string"; }
    if (state.depth && s.eat("}")) {
      state.depth--;
      state.template=true;
      return "punctuation";
    }
    const quote=s.eat(/['`]/);
    if (quote) {
      while (!s.eol()) if (s.next()===quote && !s.eat(quote)) break;
      return "string";
    }
    if (s.match(/^##\w+/)) return "meta";
    if (s.match(/^\d+(?:\.\d+)?/)) return "number";
    if (s.match(/^(?:->|=>|~)/)) { state.previous="member"; return "operator"; }
    if (s.match(/^(?:<\w+>|(?:\/\w+\/)?[a-z_!%$][\w%$]*(?:-[\w%$]+)*)/i)) {
      const word=s.current().toLowerCase();
      state.previous=word;
      if (prev==="member" || precedesMethod.has(prev)) return "propertyName";
      if (s.match(/^\s*=>/,false)) return "typeName";
      if (word==="abap_true" || word==="abap_false") return "bool";
      if (prev==="data" || prev==="constants" || s.match(/^\s*=(?!>)/,false)) return "variableName";
      if (keywords.has(word)) return "keyword";
      if (precedesType.has(prev) || word.startsWith("z2ui5_")) return "typeName";
      return s.peek()==="(" ? "propertyName" : "variableName";
    }
    if (s.match(/^(?:&&|<>|<=|>=|[=<>+*\/-])/)) return "operator";
    s.next();
    return "punctuation";
  }
});

export function highlightAbap(element, source) {
  highlight(element, source, abap.parser);
}

export function abapEditor(parent) {
  const editor = createEditor(parent);
  return {
    diagnose:editor.diagnose,
    load(source) { editor.load(source, abap, "ABAP"); },
    get value() { return editor.value; }
  };
}
