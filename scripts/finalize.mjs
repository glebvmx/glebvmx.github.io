import fs from 'node:fs'
import {dirname} from 'node:path'
import assert from 'node:assert/strict'
import {load} from 'cheerio'
import {moves} from './routes.mjs'

// Hugo puts the English map under /en/ even though the default language lives at /.
const index=fs.readFileSync('public/sitemap.xml','utf8')
assert(index.includes('/en/sitemap.xml'))
fs.renameSync('public/en/sitemap.xml','public/sitemap-en.xml')
fs.writeFileSync('public/sitemap.xml',index.replace('/en/sitemap.xml','/sitemap-en.xml'))

// Pages has no server-side redirect rules. Keep the old URLs out of content and feeds.
for(const [file,path] of moves){
  const page=load(fs.readFileSync('public'+path+'index.html'))
  const url=page('link[rel="canonical"]').attr('href')
  const lang=page('html').attr('lang')
  assert.equal(new URL(url).pathname,path)
  const title=page('h1').html()
  const renamedSection=lang==='ru'?'какие-компоненты-я-оставил-в-':'what-i-kept-in-'
  fs.mkdirSync('public/'+dirname(file),{recursive:true})
  fs.writeFileSync('public/'+file,`<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="canonical" href="${url}">
<script>
if (location.hash) {
  const section = location.hash.startsWith('#${encodeURIComponent(renamedSection)}') ? '#userland' : location.hash
  location.replace('${path}' + section)
}
</script>
<meta http-equiv="refresh" content="0;url=${path}">
</head>
<body><main><h1><a href="${path}">${title}</a></h1></main></body>
</html>
`,{flag:'wx'})
}
