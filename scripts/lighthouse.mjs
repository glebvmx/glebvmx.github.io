import fs from 'node:fs'
import {launch} from 'chrome-launcher'
import lighthouse from 'lighthouse'
import desktop from 'lighthouse/core/config/desktop-config.js'
import {chromium} from 'playwright'
import {serve,origin} from './server.mjs'
fs.mkdirSync('reports',{recursive:true})
const results=[]
await serve(async()=>{
 const chrome=await launch({chromePath:chromium.executablePath(),chromeFlags:['--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage']})
 try{
  for(const route of ['/','/ru/','/projects/rattler/','/ru/projects/rattler/','/projects/ctx/','/projects/llm-bench/','/ru/projects/llm-bench/','/projects/clavirt/','/ru/projects/clavirt/','/projects/hop-nos/','/ru/projects/hop-nos/',
    '/articles/rattle-decode-into/','/ru/articles/rattle-decode-into/',
    '/articles/rattle-strict-lz4/','/ru/articles/rattle-strict-lz4/',
    '/articles/rattle-lz4-forwarding/','/ru/articles/rattle-lz4-forwarding/',
    '/articles/blood-lz4/','/ru/articles/blood-lz4/',
    '/articles/why-ctx/','/ru/articles/why-ctx/','/articles/evaluating-llms/','/ru/articles/evaluating-llms/']){
   for(const mode of ['mobile','desktop']){
    const {lhr}=await lighthouse(origin+route,{port:chrome.port,logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo']},mode==='desktop'?desktop:undefined)
    const scores=Object.fromEntries(Object.entries(lhr.categories).map(([key,value])=>[key,Math.round(value.score*100)]))
    const row={route,mode,scores,LCP_ms:Math.round(lhr.audits['largest-contentful-paint'].numericValue),CLS:lhr.audits['cumulative-layout-shift'].numericValue}
    console.log(JSON.stringify(row))
    results.push(row)
    fs.writeFileSync('reports/lighthouse.json',JSON.stringify(results,null,2))
    for(const audit of Object.values(lhr.audits)) if(audit.score!==null && audit.score<0.9 && audit.scoreDisplayMode==='binary') console.log(audit.id)
   }
  }
 }finally{await chrome.kill()}
})
if(results.some(row=>Object.values(row.scores).some(s=>s<95)))process.exitCode=1
