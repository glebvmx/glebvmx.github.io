import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {moves,gone} from './routes.mjs'

// Removed articles keep explicit redirects so the old URLs do not disappear silently.
const expected=new Map([
  ['articles/virtual-infrastructure-control-plane/index.html','/projects/clavirt/'],
  ['ru/articles/virtual-infrastructure-control-plane/index.html','/projects/clavirt/'],
  ['articles/recoverable-vm-operations/index.html','/projects/clavirt/'],
  ['ru/articles/recoverable-vm-operations/index.html','/projects/clavirt/'],
  ['articles/linux-network-os-go-userland/index.html','/projects/hop-nos/'],
  ['ru/articles/linux-network-os-go-userland/index.html','/projects/hop-nos/'],
  ['articles/network-appliance-kernel-upgrades/index.html','/projects/hop-nos/'],
  ['ru/articles/network-appliance-kernel-upgrades/index.html','/projects/hop-nos/'],
  ['articles/linux-network-os-go-buildroot/index.html','/projects/hop-nos/'],
  ['ru/articles/linux-network-os-go-buildroot/index.html','/projects/hop-nos/'],
  ['ru/index.html','/'],
  ['ru/about/index.html','/about/'],
  ['ru/engineering/index.html','/engineering/'],
  ['ru/articles/index.html','/blog-ru/'],
  ['ru/projects/index.html','/projects/'],
  ['ru/projects/clavirt/index.html','/projects/clavirt/'],
  ['ru/projects/ctx/index.html','/projects/ctx/'],
  ['ru/projects/hop-nos/index.html','/projects/hop-nos/'],
  ['ru/projects/llm-bench/index.html','/projects/llm-bench/'],
  ['projects/rattler/index.html','/projects/qedran/'],
  ['ru/projects/rattler/index.html','/projects/qedran/'],
  ['ru/articles/rattle-lz4-forwarding/index.html','/blog-ru/articles/rattle-lz4-forwarding/'],
  ['ru/articles/blood-lz4/index.html','/blog-ru/articles/blood-lz4/'],
  ['ru/articles/rattle-strict-lz4/index.html','/blog-ru/articles/rattle-strict-lz4/'],
  ['ru/articles/rattle-decode-into/index.html','/blog-ru/articles/rattle-decode-into/'],
  ['ru/articles/why-ctx/index.html','/blog-ru/articles/why-ctx/'],
  ['ru/articles/evaluating-llms/index.html','/blog-ru/articles/evaluating-llms/'],
])
const removedSlugs=[...new Set([...expected.keys()].filter(file=>file.startsWith("articles/")).map(file=>file.split('/').at(-2)))]

test('removed articles redirect to the project page in English or to the separate blog',()=>{
  assert.deepEqual([...moves],[...expected])
  for(const [file,path] of moves){
    if(path.startsWith('/blog-ru/')) {
      assert(file.startsWith('ru/articles/'))
      continue
    }
    const route=path.slice(1,-1)
    const page=['','articles','projects'].includes(route)?(route?route+'/':'')+'_index':route
    assert(fs.existsSync('content/'+page+'.en.md'),'missing project page '+path)
  }
})

test('redirects and intentional 404s do not overlap',()=>{
  for(const file of moves.keys())assert(!gone.includes(file),file)
  for(const file of gone)assert(!moves.has(file),file)
})

test('removed content and assets stay removed',()=>{
  const articles=fs.readdirSync('content/articles')
  for(const slug of removedSlugs){
    assert(!articles.some(file=>file.startsWith(slug+'.')),'removed article is back: '+slug)
  }
  for(const file of gone){
    assert(!fs.existsSync('static/'+file),'removed asset is back: static/'+file)
  }
})
