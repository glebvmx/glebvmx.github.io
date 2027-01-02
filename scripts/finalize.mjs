import fs from 'node:fs'
import {dirname} from 'node:path'
import assert from 'node:assert/strict'
import {load} from 'cheerio'
import {moves} from './routes.mjs'

// Translate bookmarks that used the original package names.
const projectAnchors={
  "switch": "#l2-switch",
  "stp": "#stp",
  "lean": "#stp-lean",
  "arp": "#arp",
  "ip": "#ip-prefix",
  "#rattle-acl-engine": "#acl-engine"
}

// Pages has no server-side redirect rules. Keep the old URLs out of content and feeds.
for(const [file,path] of moves){
  const blog=path.startsWith('/blog-ru/')
  const page=blog?null:load(fs.readFileSync('public'+path+'index.html'))
  const url=blog?'https://glebvmx.github.io'+path:page('link[rel="canonical"]').attr('href')
  const lang='en'
  assert.equal(new URL(url).pathname,path)
  const title=blog?'Article archive':page('h1').html()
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
  const prefix='#'+location.pathname.split('/').at(-2)+'-'
  const key=location.hash.startsWith(prefix) ? location.hash.slice(prefix.length) : location.hash
  const anchors=${path==='/projects/qedran/'?JSON.stringify(projectAnchors):'{}'}
  location.replace('${path}' + (Object.hasOwn(anchors,key) ? anchors[key] : location.hash))
}
</script>
<meta http-equiv="refresh" content="0;url=${path}">
</head>
<body><main><h1><a href="${path}">${title}</a></h1></main></body>
</html>
`,{flag:'wx'})
}
