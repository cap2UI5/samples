import {chromium} from "playwright";
import assert from "node:assert/strict";
import {zipSync,strToU8,unzipSync,strFromU8} from "fflate";
const browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM});
try {
  const page=await browser.newPage();
  const base=process.env.LAB_URL;
  await page.goto(base+"migrate.html");
  const {abap}=await (await page.request.get(base+"494.json")).json();
  const zip=zipSync({"src/z2ui5_cl_smp_app_494.clas.abap":strToU8(abap),"bad.clas.abap":strToU8("invalid")});
  await page.setInputFiles("#files",{name:"src.zip",mimeType:"application/zip",buffer:Buffer.from(zip)});
  await page.waitForSelector("#result:visible");
  const bytes=await page.locator("#result").evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer())));
  const files=unzipSync(Uint8Array.from(bytes));
  const rows=JSON.parse(strFromU8(files["report.json"]));
  assert.equal(rows.filter(r=>r.translated).length,1);
  assert.match(strFromU8(files["report.html"]),/bad.clas.abap/);
  const report=await page.innerText("#log");
  assert.match(report,/494.clas.abap → translated/);
  assert.match(report,/bad.clas.abap → /);
  assert.match(await page.innerText("#stats"),/generated samples/);
} finally { await browser.close(); }
