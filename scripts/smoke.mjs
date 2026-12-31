import fs from 'node:fs'
import {moves,gone} from './routes.mjs'
import assert from 'node:assert/strict'
import {load} from 'cheerio'
import {checkRobots,checkSnippetDirectives,googlebot} from './search-access.mjs'
const root='https://glebvmx.github.io/'
const projects=['rattler/','rattler/ru/','ctx/','ctx/quality/','ctx/docs/','ctx/ru/','ctx/ru/docs/','llm-bench/','llm-bench/sample-report.html','llm-bench/profile-sample-report.html']
const pages=fs.readdirSync('public',{recursive:true}).filter(f=>f.endsWith('index.html'))
const targets=process.argv.includes('--projects')?projects:[...projects,...pages,'robots.txt','sitemap.xml','ru/sitemap.xml','sitemap-en.xml','llms.txt','index.xml','ru/index.xml','favicon.svg','site.css']
for(const file of targets){
 const url=root+file.replace(/index\.html$/,'')
 const indexable=pages.includes(file)&&!moves.has(file)
 const response=await fetch(url,{headers:indexable?{'User-Agent':googlebot}:{},signal:AbortSignal.timeout(20000)})
 assert.equal(response.status,200,url)
 const body=await response.text()
 if(pages.includes(file)){
   const doc=load(body)
   const expected=load(fs.readFileSync('public/'+file))
   assert.equal(doc('link[rel=canonical]').attr('href'),moves.has(file)?new URL(moves.get(file),root).href:url)
   assert.equal(doc('main').text(),expected('main').text(),url)
   if(indexable){
     checkSnippetDirectives(doc,response.headers,url)
     const schema=page=>JSON.parse(page('script[type="application/ld+json"]').text())
     assert.deepEqual(schema(doc),schema(expected),url+' JSON-LD differs from the release')
     for(const lang of ['en','ru','x-default']){
       const href=page=>page('link[hreflang="'+lang+'"]').attr('href')
       assert.equal(href(doc),href(expected),url+' hreflang '+lang)
     }
   }
 }
 if(file==='robots.txt')checkRobots(body,root)
 if(file.includes('sitemap')&&file.endsWith('.xml'))assert.equal(body,fs.readFileSync('public/'+file,'utf8'),url)
 console.log(response.status,url)
}

if(!process.argv.includes('--projects')){
  for(const [file,path] of moves){
    const url=root+file.replace(/index\.html$/,'')
    for(const candidate of [url,url.slice(0,-1),url+'index.html']){
      const response=await fetch(candidate,{headers:{'User-Agent':googlebot},signal:AbortSignal.timeout(20000)})
      assert.equal(response.status,200,candidate)
      const doc=load(await response.text())
      assert.equal(doc('link[rel=canonical]').attr('href'),new URL(path,root).href,candidate)
      assert.equal(doc('meta[http-equiv=refresh]').attr('content'),'0;url='+path,candidate)
    }
    console.log(200,url,'→',path)
  }
  for(const file of gone){
    const url=root+file
    const response=await fetch(url,{signal:AbortSignal.timeout(20000)})
    assert.equal(response.status,404,url)
    console.log(404,url)
  }
}
