import {classHighlighter, highlightTree} from "@lezer/highlight";

export function highlight(element, source, parser) {
  const fragment = document.createDocumentFragment();
  let pos = 0;
  highlightTree(parser.parse(source), classHighlighter, (from, to, classes) => {
    if (pos < from) fragment.append(source.slice(pos, from));
    const token = document.createElement("span");
    token.className = classes;
    token.textContent = source.slice(from, to);
    fragment.append(token);
    pos = to;
  });
  fragment.append(source.slice(pos));
  element.replaceChildren(fragment);
}
