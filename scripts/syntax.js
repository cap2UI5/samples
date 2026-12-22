import {parser as javascript} from "@lezer/javascript";
import {parser as xml} from "@lezer/xml";
import {parseMixed} from "@lezer/common";
import {classHighlighter, highlightTree} from "@lezer/highlight";

// Parse XML between the JS interpolations in UI5 view templates.
const views = parseMixed((node, input) => {
  if (node.name !== "TemplateString") return;
  const start = node.from + 1;
  if (!/^\s*<[a-zA-Z]/.test(input.read(start, Math.min(start + 80, node.to)))) return;
  const end = input.read(node.to - 1, node.to) === "`" ? node.to - 1 : node.to;
  const overlay = [];
  let from = start;
  for (const expression of node.node.getChildren("Interpolation")) {
    if (expression.from > from) overlay.push({from, to: expression.from});
    from = expression.to;
  }
  if (from < end) overlay.push({from, to: end});
  if (overlay.length) return {parser: xml, overlay};
});

export const js = javascript.configure({wrap: views});

export function highlight(element, source, parser = js) {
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
