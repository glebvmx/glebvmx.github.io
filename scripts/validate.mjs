import fs from 'node:fs'
import assert from 'node:assert/strict'
import {load} from 'cheerio'
import {XMLValidator,XMLParser} from 'fast-xml-parser'
import sharp from 'sharp'
import jsonld from 'jsonld'
import {firstPerson,technicalCopy} from './voice.mjs'
import {moves,gone} from './routes.mjs'
import {checkRobots,checkSnippetDirectives} from './search-access.mjs'

function checkVoice(copy,path){
  const match=firstPerson(copy)
  assert.equal(match,undefined,path+' contains first-person wording: '+match)
}
const base='https://glebvmx.github.io'
const files=fs.readdirSync('public',{recursive:true}).filter(f=>fs.statSync('public/'+f).isFile())
const html=files.filter(f=>f.endsWith('.html'))
const text=f=>fs.readFileSync('public/'+f,'utf8')
for(const file of moves.keys())assert(files.includes(file),'missing redirect page '+file)
for(const file of gone)assert(!files.includes(file),'intentionally removed file is back: '+file)
const removedSlugs=[...new Set([...moves.keys()].filter(file=>file.startsWith("articles/")).map(file=>file.split('/').at(-2)))]
const external=new Set()
const previews=new Set()
const titles=new Set(),descriptions=new Set(),urls=new Set()
const projects=['rattler','clavirt','hop-nos','ctx','llm-bench']
const softwareId=slug=>base+'/projects/'+slug+'/#software'
const rattleArticles=['rattle-decode-into','rattle-strict-lz4','rattle-lz4-forwarding']
const topics=new Map([
  ['why-ctx','ctx'],
  ['evaluating-llms','llm-bench'],
])
let links=0
// These model cards are cited only in the two editions of the LLM Bench study.
const modelCards=new Set([
  'https://gemma.ai/models/gemma-4/model-card/',
  'https://huggingface.co/Qwen/Qwen3.6-35B-A3B',
  'https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash-0731',
  'https://huggingface.co/zai-org/GLM-5.2'
])
function check(raw,from){
  const url=new URL(raw,from)
  assert.equal(url.protocol,'https:')
  if(url.origin!==base || /^\/(ctx|llm-bench|rattler|blog-ru)\//.test(url.pathname)){
    const study=from===base+'/articles/evaluating-llms/' || from===base+'/ru/articles/evaluating-llms/'
    assert(!/^https:\/\/github\.com\/glebvmx\/(?:rattle|rattler-(?:arp|ip|lean|stp|switch)|rattle-acl-engine)(?:[/?#]|$)/.test(url.href),from+' → '+raw)
    assert(url.href==='https://qedran.dev/' || ['github.com','glebvmx.github.io'].includes(url.hostname) || (study && modelCards.has(url.href)))
    url.hash=''
    external.add(url.href)
    return
  }
  const file=decodeURIComponent(url.pathname.slice(1)).replace(/^(.*\/|)$/,'$1index.html')
  assert(files.includes(file),from+' → '+raw)
  if(url.hash)assert(load(text(file))('[id]').toArray().some(n=>n.attribs.id===decodeURIComponent(url.hash.slice(1))),raw)
  links++
}
const ctx='https://schema.org'
const documentLoader=async url=>{
  assert.equal(url,ctx)
  return {contextUrl:null,documentUrl:ctx,document:{'@context':{'@vocab':ctx+'/'}}}
}
for(const f of files){
  assert(!/(^|\/)\.|\.rtf$|\.pem$|\.log$|\.map$/i.test(f))
  if(!/\.(html|xml|css|svg|txt|js)$/.test(f)||f.startsWith('fonts/'))continue
  assert(!/buildroot|kvmctl/i.test(text(f)),f)
  for(const slug of removedSlugs)assert(!text(f).includes('/articles/'+slug+'/'),f+' mentions removed article '+slug)
  const body=text(f).replace(/ d="[^"]*"/g,"")
  assert(!/(?:BEGIN [A-Z ]*PRIVATE KEY|(?:gh[pousr]_|github_pat_|glpat-|hvs\.)[\w-]{15,}|\b(?:\d{1,3}\.){3}\d{1,3}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:[\w-]+\.)+(?:internal|local|lan|corp)\b|\/data\/codex|\.codex-attachments|tel:|mailto:|\+\d[\s()\d-]{9,})/i.test(body),'Privacy check '+f)
}
for(const f of html){
  const $=load(text(f))
  assert.equal($('figure.capture,.transcript').length,0,f+' contains a console capture')
  const url=base+'/'+f.replace(/index\.html$/,'')
  const en=url.replace(base+'/ru/',base+'/')
  const lang='en'
  assert.equal($('html').attr('lang'),lang)
  assert.equal($('[hreflang="ru"]').length,0)
  assert.equal($('h1').length,1)
  assert(!/\p{Script=Cyrillic}/u.test($('html').text()),f+' unexpected Russian copy')
  const technical=en!==base+'/' && en!==base+'/about/'
  const articlePage=/\/articles\/[^/]+\/$/.test(en)
  if(technical)checkVoice(technicalCopy($,{edges:articlePage}),f)
  if(moves.has(f)){
    const path=moves.get(f)
    assert.equal($('link[rel=canonical]').attr('href'),base+path)
    assert.equal($('meta[http-equiv=refresh]').attr('content'),'0;url='+path)
    assert.equal($('main a').attr('href'),path)
    assert.equal($('meta[name=robots]').length,0,f+' redirect page must stay indexable')
    assert(!moves.has(path.replace(/^\//,'')+'index.html'),f+' redirects to another redirect')
    check(path,url)
    continue
  }
  assert.equal($('link[rel=canonical]').attr('href'),url)
  assert.equal($('img:not([alt])').length,0)
  for(const [l,h] of Object.entries({en,'x-default':en})){
    assert.equal($('link[hreflang="'+l+'"]').attr('href'),h)
  }
  for(const [s,v] of [[titles,$('title').text()],[descriptions,$('meta[name=description]').attr('content')]]){
    assert(v && !s.has(v),f+' duplicate metadata')
    s.add(v)
  }
  assert.equal($('meta[name="author"]').attr('content'),'Gleb Orlioglo')
  assert(($('body').text().match(/Gleb Orlioglo/g) || []).length<=1)
  for(const e of $('a[href],link[href],img[src],script[src]')) check(e.attribs.href||e.attribs.src,url)
  if(f.endsWith('404.html')){
    assert.equal($('meta[name=robots]').attr('content'),'noindex')
    assert.equal($('meta[property^="og:"],meta[name^="twitter:"]').length,0)
    continue
  }
  checkSnippetDirectives($,null,url)
  assert($('main').text().trim().length>80,url+' has little text in the HTML')
  for(const prop of ['og:title','og:url','og:image','og:description','og:type','twitter:card','twitter:image','twitter:title','twitter:description']){
    const value=$('meta[property="'+prop+'"],meta[name="'+prop+'"]').attr('content')
    assert(value,prop)
    if(prop.endsWith(':image'))check(value,url)
  }
  const og=$('meta[property="og:image"]').attr('content')
  assert.equal(og,$('meta[name="twitter:image"]').attr('content'))
  previews.add(new URL(og).pathname.slice(1))
  const img=await sharp('public'+new URL(og).pathname).metadata()
  assert.deepEqual([img.width,img.height,img.format],[1200,630,'png'])
  urls.add(url)
  const ld=JSON.parse($('script[type="application/ld+json"]').text())
  assert.equal(ld['@context'],ctx)
  const expanded=await jsonld.expand(ld,{documentLoader,safe:true})
  assert(expanded.length>=3)
  const graph=ld['@graph'], page=graph.at(-1)
  const nodes=new Map(graph.map(node=>[node['@id'],node]))
  assert.equal(nodes.size,graph.length,url+' repeats an entity ID')
  const personId=base+'/#person', websiteId=base+'/#website'
  const person=nodes.get(personId), website=nodes.get(websiteId)
  assert.equal(person['@type'],'Person')
  assert.equal(person.name,'Gleb Orlioglo')
  assert.deepEqual(person.alternateName,['glebvmx'])
  assert.deepEqual(person.sameAs,['https://github.com/glebvmx'])
  assert.equal(person.url,base+'/')
  assert.equal(website['@type'],'WebSite')
  assert.equal(website.url,person.url)
  assert.equal(website.author['@id'],personId)
  assert.equal(website.about['@id'],personId)
  assert.equal(page.author['@id'],personId)
  assert.equal(page.isPartOf['@id'],websiteId)
  assert.equal(page['@id'],url+'#page')
  for(const slug of projects){
    const node=nodes.get(softwareId(slug))
    if(!node)continue
    if(slug==='rattler'){
      assert.equal(node['@type'],'SoftwareSourceCode')
      assert.equal(node.codeRepository,'https://github.com/glebvmx/rattler')
      assert.equal(node.sameAs,'https://qedran.dev/')
      assert.equal(node.maintainer['@id'],personId)
      assert(!node.author && !node.creator)
      assert.equal(node.isBasedOn.codeRepository,'https://github.com/anthropics/rattle')
      assert.deepEqual(node.isBasedOn.author,{'@type':'Organization',name:'Anthropic'})
      continue
    }
    assert.equal(node['@type'],'SoftwareApplication')
    assert.equal(node.creator['@id'],personId)
    assert.equal(node.author['@id'],personId)
    assert.equal(node.url,base+'/projects/'+slug+'/')
    const sourceId=node.url+'#source'
    if(['clavirt','ctx','llm-bench'].includes(slug)){
      assert.equal(node.isBasedOn['@id'],sourceId)
      const source=nodes.get(sourceId)
      assert.equal(source['@type'],'SoftwareSourceCode')
      assert.equal(source.creator['@id'],personId)
      assert.equal(source.codeRepository,'https://github.com/glebvmx/'+slug)
      assert.equal(source.programmingLanguage,{clavirt:'Go',ctx:'Python','llm-bench':'Go'}[slug])
      assert.equal(source.license,source.codeRepository+'/blob/main/LICENSE')
    }else{
      assert(!nodes.has(sourceId))
      for(const property of ['codeRepository','downloadUrl','installUrl','isBasedOn','sameAs','license']){
        assert(!Object.hasOwn(node,property),slug+' contains '+property)
      }
    }
  }
  if(technical)checkVoice([page.name,page.description,page.mainEntity?.headline].join(' '),f+' JSON-LD')
  assert.equal(page.url,url)
  assert.equal(page.inLanguage,lang)
  assert(Date.parse(page.dateModified)>=Date.parse(page.datePublished) && page.datePublished>'2000',f+' publication dates')
  if(!technical){
    assert.equal(page['@type'],'ProfilePage',f)
    assert(!/20\+? years|codebase private/i.test($('main').text()),f)
    for(const key of ['Systems programming','Formal verification'])assert(person.knowsAbout.includes(key))
    assert.equal(page.mainEntity['@id'],personId)
    assert.match(page.dateModified,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/,f+' ProfilePage dateModified requires a time and time zone')
  }
  if(!technical||en===base+'/projects/'){
    assert.deepEqual(page.mentions.map(node=>node['@id']),projects.map(softwareId))
    for(const mention of page.mentions)assert(nodes.has(mention['@id']))
  }
  if(en!==base+'/')assert.equal(page.breadcrumb.itemListElement.at(-1).item,url)
  const article=en.match(/\/articles\/([^/]+)\/$/)
  if(article){
    const slug=topics.get(article[1])
    assert.equal(page.mainEntity['@type'],'TechArticle')
    if(article[1]==='evaluating-llms'){
      const repo='https://github.com/glebvmx/llm-bench/blob/'
      const href=$('.prose a[href$="/internal/bench/validators_kubernetes.go"]').attr('href')
      assert(href?.startsWith(repo),f+' missing LLM Bench validator')
      const revision=href.slice(repo.length).split('/')[0]
      assert.match(revision,/^[0-9a-f]{40}$/,f+' should reference a specific revision')
      assert.equal($('.prose a[href="'+repo+revision+'/tests.json"]').length,1,f+' task and validator revisions differ')
      for(const kind of ['api','v100']){
        const rows=$('.prose [data-bench="'+kind+'"] .bench-row')
        assert.equal(rows.length,kind==='api'?8:5,f+' missing benchmark rows')
        const pick=rows.filter('.bench-pick')
        assert.equal(pick.find('span').text(),'Gemma 4 26B A4B')
        assert.equal(pick.find('strong').text().replace(',','.'),kind==='api'?'85.14':'78.4')
      }
      assert.equal($('.bench-flow li').length,3)
      assert.equal($('.prose #v100').length,1)
    }
    if(rattleArticles.includes(article[1])){
      assert.equal($('meta[property="og:type"]').attr('content'),'article')
      assert.equal(page.mainEntity.headline,page.name)
      assert.equal(page.mainEntity.inLanguage,lang)
      assert.equal(page.mainEntity.image,og)
      assert.equal(page.mainEntity.about['@type'],'SoftwareSourceCode')
      assert.equal(page.mainEntity.about.codeRepository,'https://github.com/glebvmx/rattle-rnd')
      assert.equal($('.prose figure.lz-panel').length,2)
    }else if(article[1]==='blood-lz4'){
      assert.equal(page.mainEntity.about['@type'],'SoftwareSourceCode')
      assert.equal(page.mainEntity.about.codeRepository,'https://github.com/glebvmx/blood-lz4')
      assert.equal($('.prose figure.lz-panel .lz-rate').length,7)
    }else{
      assert(nodes.has(softwareId(slug)))
      assert.equal(page.mainEntity.about['@id'],softwareId(slug))
    }
  }
  const project=en.match(/\/projects\/([^/]+)\/$/)
  if(project?.[1]==='rattler'){
    const rows=$('.verification tbody tr')
    assert.deepEqual(rows.map((_,row)=>row.attribs.id).get(),[
      'rattler-switch','rattler-stp','rattler-lean','rattler-arp','rattler-ip','rattle-acl-engine','rattle-rnd'
    ])
    assert.deepEqual($('.status-key dt').map((_,el)=>$(el).text()).get(),['Verified','Partial','Experimental','Planned'])
    const repositories=['l2-switch','stp','stp-lean','arp','ip-prefix','acl-engine','rattle-rnd']
    for(const [index,row] of rows.toArray().entries()){
      const slug=repositories[index]
      assert.equal($(row).find('th a').first().attr('href'),'https://github.com/glebvmx/'+slug)
      if(row.attribs.id!==slug)assert.equal($(row).find('th').attr('id'),slug)
      const links=$(row).find('td a').map((_,a)=>a.attribs.href).get()
      const prefix='https://github.com/glebvmx/'+slug
      const proofs=links.filter(url=>url.startsWith(prefix+'/blob/'))
      assert(proofs.length && proofs.every(url=>/\/blob\/[0-9a-f]{40}\//.test(url)),slug)
      assert.equal(new Set(proofs.map(url=>url.split('/')[6])).size,1)
      assert.equal($(row).find('strong').first().text(),'Verified')
      assert(proofs.some(url=>/\.(antt|lean)(#|$)/.test(url)))
      assert(links.some(url=>url.startsWith(prefix+'/actions/runs/')))
    }
    assert.equal($('#rattler-arp strong').last().text(),'Partial')
    const language=base+'/rattler/'
    assert.equal($('article a[href^="'+language+'articles/"]').length,3)
    assert.equal($('article aside a[href*="articles/"]').length,4)
  }
  if(project?.[1]==='llm-bench'){
    const tech=$('article .stack').text().split(' · ')
    assert(tech.includes('Go') && !tech.includes('Python'),f+' outdated LLM Bench stack')
  }
  if(project)assert.equal(page.mainEntity['@id'],softwareId(project[1]))
  const application=project?nodes.get(page.mainEntity['@id']):null
  if(en===base+'/projects/clavirt/'||en===base+'/projects/hop-nos/'){
    assert.equal(application['@type'],'SoftwareApplication')
    assert.equal(application.operatingSystem,'Linux')
    if(project[1]==='clavirt'){
      const repo='https://github.com/glebvmx/clavirt'
      const ext='.md'
      for(const path of ['', '/blob/main/LICENSE', '/blob/main/docs/getting-started'+ext,
        '/blob/main/terraform-provider-clavirt/README'+ext, '/tree/main/examples/terraform']){
        assert.equal($('article a[href="'+repo+path+'"]').length,1,f+' missing '+path)
      }
      for(const term of ['CLAVIRT','KVM','Terraform'])assert($('title').text().includes(term))
      assert.equal($('#developer-alpha').length,1)
    }else{
      assert(!/codeRepository|SoftwareSourceCode/.test(JSON.stringify(ld)))
      assert.equal($('article a[href^="https://github.com/"]').length,0)
      assert.equal($('article .links small').text().trim(),'Featured')
    }
    assert.equal($('.architecture svg[role="img"] title').length,2)
    assert.equal($('.architecture svg .component').length,2*(en.includes('hop-nos')?9:10))
    for(const id of ['overview','architecture'])assert.equal($('#'+id).length,1)
  }
  if(/\/projects\/(ctx|llm-bench)\//.test(url)){
    const source=nodes.get(application.isBasedOn['@id'])
    for(const key of ['license','codeRepository'])check(source[key],url)
    check(application.releaseNotes,url)
  }
}
assert.equal(files.filter(f=>f.startsWith('evidence/')).length,0)
assert(!files.some(f=>f.startsWith('rattler/')))
assert(urls.has(base+'/projects/rattler/'))
assert(![...urls].some(url=>url.startsWith(base+'/ru/')))
assert.equal(previews.size,urls.size)
assert.deepEqual(previews,new Set(files.filter(f=>f.startsWith('og/'))))
checkVoice(text('llms.txt').replace(/https?:\/\/\S+/g,''),'llms.txt')
for(const [,raw] of text('llms.txt').matchAll(/\]\((https:[^)]+)\)/g))check(raw,base)
for(const [,raw] of text('site.css').matchAll(/url\(([^)]+)\)/g))check(raw,base)
const xml=f=>{
  assert.equal(XMLValidator.validate(text(f)),true,f)
  return new XMLParser().parse(text(f))
}
const map=new Set()
for(const item of xml('sitemap.xml').urlset.url){
  check(item.loc,base)
  assert(!map.has(item.loc))
  map.add(item.loc)
  assert(item.lastmod)
}
assert.deepEqual(map,urls)
checkRobots(text('robots.txt'),base)
const moved=xml('ru/index.xml').rss.channel
assert.equal(moved.language,'en')
assert.equal(moved.item.link,base+'/blog-ru/index.xml')
assert.equal(moved['itunes:new-feed-url'],moved.item.link)
for(const f of ['index.xml']){
  const channel=xml(f).rss.channel
  const items=channel.item
  checkVoice([channel,...items].flatMap(i=>[i.title,i.description]).join(' '),f)
  const prefix=f.startsWith('ru/')?'/ru/':'/'
  for(const slug of ['why-ctx','evaluating-llms',...rattleArticles,'blood-lz4']){
    const link=base+prefix+'articles/'+slug+'/'
    assert.equal(items.filter(i=>i.link===link).length,1,f+' expected one entry for '+link)
  }
  for(const item of items)assert(urls.has(item.link))
}
console.log({html:html.length,structured:urls.size,sitemap:map.size,internal:links,external:external.size})
if(!process.env.OFFLINE){
  const queue=[...external]
  const failures=[]
  async function inspect(){
    while(queue.length){
      const link=queue.shift()
      let result
      for(let i=0;i<3;i++){
        try{
          const r=await fetch(link,{signal:AbortSignal.timeout(25000)})
          result=r.status
          await r.body?.cancel()
          if(r.ok)break
        } catch {result=0}
        await new Promise(resolve=>setTimeout(resolve,2000*(i+1)))
      }
      if(result!==200)failures.push([link,result])
    }
  }
  await Promise.all([inspect(),inspect(),inspect()])
  if(process.env.GITHUB_ACTIONS){
    for(const [link,status] of failures){
      const {origin,pathname}=new URL(link)
      const url=(origin+pathname).replaceAll('%','%25')
      console.error('::error file=scripts/validate.mjs,title=External link check::'+(status?'HTTP '+status:'Network error')+' after three attempts for '+url)
    }
  }
  assert.deepEqual(failures,[])
  console.log('All external URLs returned 200')
}
