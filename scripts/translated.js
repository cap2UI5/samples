import {createEditor} from "./editor.js";
import {LRLanguage} from "@codemirror/language";
import {js} from "./syntax.js";
export function translatedEditor(parent,changed){
  const editor=createEditor(parent,changed);
  const language=LRLanguage.define({parser:js});
  return source=>editor.load(source,language,"Translated JavaScript");
}
