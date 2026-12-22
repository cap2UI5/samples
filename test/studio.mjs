import assert from "node:assert/strict";
import {chromium} from "playwright";
import {abap2js} from "@cap2ui5/abap2js";

const browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM});
try{
  const p=await browser.newPage();
  p.setDefaultTimeout(20000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  const open=tool=>p.goto((process.env.LAB_URL||"http://127.0.0.1:49205/")+"studio.html?tool="+tool);
  const frame=p.frameLocator("iframe");
  await p.goto((process.env.LAB_URL||"http://127.0.0.1:49205/")+"#494");
  await p.locator("#js .tok-keyword").first().waitFor({state:"attached"});
  await p.click('[data-mode="both"]');
  await p.locator("#js .tok-keyword").first().waitFor();
  assert.equal(await p.textContent("#js pre"),await p.evaluate(async()=> (await (await fetch("494.json")).json()).js));
  const original=await p.evaluate(async()=> (await (await fetch("494.json")).json()).abap);
  await p.locator("#abap .tok-keyword").first().waitFor();
  assert.equal(await p.textContent("#abap pre"),original);
  await p.click('[data-mode="abap"]');
  await p.locator("#abap .tok-propertyName").filter({hasText:"view_display"}).first().waitFor();
  await open("convert");
  await p.locator("#abap .tok-keyword").filter({hasText:"CLASS"}).first().waitFor();
  await p.click("#translate");
  await p.waitForFunction(()=>document.querySelector("#status").textContent!=="Translating…");
  console.log("Translator",await p.innerText("#status"));
  assert.ok((await p.textContent("#code"))===abap2js(original,{format:"esm"}).code,"Unexpected converter output");
  await frame.getByText("Greet",{exact:true}).waitFor();
  const input=p.locator("#abap .cm-content");
  await input.fill('* first line\nDaTa(s) = |Hi { client->read( |world { n }| ) }!|. " comment\nIF line = 42.\nENDIF.');
  for (const [kind, text] of [
    ["keyword","DaTa"], ["propertyName","read"], ["string","world"],
    ["variableName","n"], ["comment","first line"], ["comment","comment"], ["number","42"]
  ]) {
    await input.locator(".tok-"+kind).filter({hasText:text}).first().waitFor();
  }
  await input.fill("invalid class");
  await input.locator(".tok-keyword").filter({hasText:"class"}).waitFor();
  await p.click("#translate");
  await p.waitForFunction(()=>document.querySelector("#status").textContent!=="Translating…");
  assert.ok(await p.innerText("#status"));
  assert.ok(await p.isDisabled("#save"));
  await p.click("#example");
  await input.locator(".tok-keyword").filter({hasText:"CLASS"}).first().waitFor();
  await open("layout");
  await p.getByText("+ Input").dragTo(p.locator(".row").first());
  assert.equal(await p.locator(".row").count(),5);
  await p.locator(".row").first().getByText("↓").click();
  await p.locator(".row").nth(1).getByText("×").click();
  await frame.getByText("Name",{exact:true}).waitFor();
  await frame.locator("input").first().fill("Mia");
  await frame.getByText("Submit",{exact:true}).click();

  await frame.getByText(/Submitted Mia/).waitFor();
  await open("builder");
  await p.click("#generate");
  await frame.getByText("Destination",{exact:true}).waitFor();
  assert.ok(await p.locator("#code .tok-typeName").filter({hasText:"Input"}).count());
  assert.ok(await p.locator("#code .tok-propertyName").filter({hasText:"_bind"}).count());
  // Hold the catalog response so the first click cannot race initialization.
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  await p.route("**/catalog.json",async route=>{await gate;await route.continue()},{times:1});
  await p.click("#edit");
  await p.waitForURL("**/lab.html#studio",{waitUntil:"commit"});
  assert.ok(await p.isDisabled("#run"));
  release();
  await p.click("#run");
  await frame.getByText("Budget",{exact:true}).waitFor();
  const download=p.waitForEvent("download");
  await p.click("#zip");
  const file=await download;
  if(process.env.FORM_ZIP)await file.saveAs(process.env.FORM_ZIP);
  await open("agent");
  await p.click("#run");
  await frame.getByText("Waiting for human review").waitFor();
  await p.click("#approve");
  assert.ok(await p.isDisabled("#approve"));
  await frame.getByText("Approved").waitFor();
  await p.click("#reset");
  await p.fill("#task","smallest above 99999");
  await p.click("#run");
  assert.ok(await p.isDisabled("#approve"));
  await open("integrations");
  for(const id of ["0","1","2","3"]){
    await p.selectOption("#service",id);
    assert.ok(await p.innerText("#response"));
  }
  // Exercise the structured model boundary with a test double.
  await p.addInitScript(()=>{globalThis.LanguageModel={
    availability:async()=>"available",create:async()=>({destroy(){},prompt:async s=>
      JSON.stringify(s.includes("minimum")?{minimum:500,sort:"smallest"}:{title:"Booking",fields:["Room"]})})
  }});
  for(const tool of ["builder","agent","convert","layout","integrations"]){
    await p.setViewportSize({width:375,height:740});
    await open(tool);
    await p.locator("h1").waitFor();
    if(tool==="builder"||tool==="agent"){
      await p.check("#model");await p.click(tool==="builder"?"#generate":"#run");
      await frame.getByText(tool==="builder"?"Room":"Waiting for human review").waitFor();
      if(tool==="agent")await frame.getByText(/Docking stations/).waitFor();
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=375),tool);
  }
  assert.deepEqual(errors,[]);
  console.log("Studio OK");
} catch(e){console.error(e.message.slice(0,420));throw e}
finally{await browser.close()}
