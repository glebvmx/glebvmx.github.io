import fs from 'node:fs'
import {moves} from './routes.mjs'
import assert from 'node:assert/strict'
import {load} from 'cheerio'
const root='https://glebvmx.github.io/'
const projects=['ctx/','ctx/quality/','ctx/docs/','ctx/ru/','ctx/ru/docs/','llm-bench/','llm-bench/sample-report.html','llm-bench/profile-sample-report.html']
const pages=fs.readdirSync('public',{recursive:true}).filter(f=>f.endsWith('index.html'))
const targets=process.argv.includes('--projects')?projects:[...projects,...pages,'robots.txt','sitemap.xml','ru/sitemap.xml','sitemap-en.xml','llms.txt','index.xml','ru/index.xml','favicon.svg','site.css']
for(const file of targets){
 const url=root+file.replace(/index\.html$/,'')
 const response=await fetch(url,{signal:AbortSignal.timeout(20000)})
 assert.equal(response.status,200,url)
 const body=await response.text()
 if(pages.includes(file)){
   const doc=load(body)
   assert.equal(doc('link[rel=canonical]').attr('href'),moves.has(file)?new URL(moves.get(file),root).href:url)
   assert.equal(doc('main').text(),load(fs.readFileSync('public/'+file))('main').text())
 }
 console.log(response.status,url)
}
