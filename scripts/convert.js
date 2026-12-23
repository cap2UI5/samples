import {batch} from "./batch-worker.js";
import {Buffer} from "buffer/";
globalThis.Buffer=Buffer;
import { abap2js } from "@cap2ui5/abap2js";
self.onmessage = ({ data }) => {
  try {
    if (data?.files) return self.postMessage(batch(data.files));
    if (typeof data !== "string" || data.length > 60000) throw Error("Use a single class up to 60,000 characters.");
    self.postMessage(abap2js(data, { format: "esm" }).code);
  } catch (e) { self.postMessage({ error: e.message, line:e.row }); }
};
