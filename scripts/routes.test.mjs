import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {moves,gone} from './routes.mjs'

// Removed articles keep explicit redirects so the old URLs do not disappear silently.
const expected=new Map([
  ['articles/virtual-infrastructure-control-plane/index.html','/projects/clavirt/'],
  ['ru/articles/virtual-infrastructure-control-plane/index.html','/ru/projects/clavirt/'],
  ['articles/recoverable-vm-operations/index.html','/projects/clavirt/'],
  ['ru/articles/recoverable-vm-operations/index.html','/ru/projects/clavirt/'],
  ['articles/linux-network-os-go-userland/index.html','/projects/hop-nos/'],
  ['ru/articles/linux-network-os-go-userland/index.html','/ru/projects/hop-nos/'],
  ['articles/network-appliance-kernel-upgrades/index.html','/projects/hop-nos/'],
  ['ru/articles/network-appliance-kernel-upgrades/index.html','/ru/projects/hop-nos/'],
  ['articles/linux-network-os-go-buildroot/index.html','/projects/hop-nos/'],
  ['ru/articles/linux-network-os-go-buildroot/index.html','/ru/projects/hop-nos/'],
])
const removedSlugs=[...new Set([...expected.keys()].map(file=>file.split('/').at(-2)))]

test('removed articles redirect to the project page in their own language',()=>{
  assert.deepEqual([...moves],[...expected])
  for(const [file,path] of moves){
    const lang=file.startsWith('ru/')?'ru':'en'
    const slug=path.split('/').filter(Boolean).at(-1)
    assert.equal(path,(lang==='ru'?'/ru':'')+'/projects/'+slug+'/',file)
    assert(fs.existsSync('content/projects/'+slug+'.'+lang+'.md'),'missing project page '+path)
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
