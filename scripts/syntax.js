import {parser as javascript} from "@lezer/javascript";
import {parser as xml} from "@lezer/xml";
import {parseMixed} from "@lezer/common";
import {highlight as render} from "./render.js";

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
  render(element, source, parser);
}
