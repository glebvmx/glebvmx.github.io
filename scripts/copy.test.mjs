import fs from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {firstPerson} from './voice.mjs'

function checkMarkdown(source){
  const visible=source.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm,' ')
    .replace(/`[^`\n]+`|\{#[^}]+\}|\]\([^)]+\)|^>.*$/gm,' ')
  assert.equal(firstPerson(visible),undefined,'First person in technical copy')
  for(const line of visible.split('\n')){
    if(/^(?:title|heading|seotitle|description|short):|^#{1,6} /.test(line)){
      assert.doesNotMatch(line,/[!?]|\d\s*%|удалось ли|did it beat/i)
    }
  }
}

test('source checks catch narrative openings and promotional titles',()=>{
  for(const s of ['Я знал размер.','I knew the size.','title: "Как ускорить LZ4 на 43%"','## Did it beat liblz4?']){
    assert.throws(()=>checkMarkdown(s))
  }
  checkMarkdown('## Results {#why-i-tested}\n\nThroughput rose by 43% on this input.\n\n`my`')
})
for(const dir of ['content/articles','content/projects']){
  for(const file of fs.readdirSync(dir).filter(name=>name.endsWith('.md'))){
    test(dir+'/'+file,()=>checkMarkdown(fs.readFileSync(dir+'/'+file,'utf8')))
  }
}
