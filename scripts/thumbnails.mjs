// Run after gallery:build against a local static gallery.
import {chromium} from "playwright";
import fs from "node:fs";
const base=process.env.LAB_URL||"http://127.0.0.1:49195/";
const queue=JSON.parse(fs.readFileSync("app/playground/catalog.json")).catalog
  .filter(x=>!process.env.MISSING || !fs.existsSync("gallery/screens/"+x.id+".jpg"));
fs.mkdirSync("gallery/screens",{recursive:true});
const browser=await chromium.launch();
const context=await browser.newContext({viewport:{width:840,height:510},deviceScaleFactor:0.6});
try {
  await Promise.all(Array.from({length:4},async()=>{
    while(queue.length){
      const {id}=queue.shift();
      const page=await context.newPage();
      try{
        page.on("pageerror",e=>console.warn(id,e.message.slice(0,120)));
        page.on("response",r=>{if(r.status()>=400)console.warn(id,r.status(),r.url().slice(0,155))});
        await page.goto(base+"preview.html#"+id,{waitUntil:"domcontentloaded"});
        await page.waitForSelector("#app .sapUiView, .sapMDialog, .sapMPopover",{timeout:16000});
        await page.evaluate(()=>document.fonts.ready);
        await page.waitForTimeout(500);
        await page.screenshot({path:"gallery/screens/"+id+".jpg",type:"jpeg",quality:80});
      }catch(e){console.warn(id,e.message.split("\n")[0])}
      finally{await page.close()}
    }
  }));
}finally{await browser.close()}
