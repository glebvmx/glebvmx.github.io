import {test} from 'node:test'
import assert from 'node:assert/strict'
import {load} from 'cheerio'
import {firstPerson,technicalCopy} from './voice.mjs'

test('technical prose catches pronouns, contractions and possessives',()=>{
  for(const s of ['We checked the log','Test it with me','A project of mine','Check it ourselves','I’ve tested','Our service','My API']){
    assert.ok(firstPerson(s),s)
  }
  assert.equal(firstPerson('I/O errors in SQLite. The controller checks the machine version.'),undefined)
})

test('article lead and closing paragraphs may use first person',()=>{
  const page=load('<div class="prose"><h2>Body</h2><p>I built this.</p><p>The service checks state.</p><p>I would not ship it.</p></div>')
  assert.ok(firstPerson(technicalCopy(page)))
  assert.equal(firstPerson(technicalCopy(page,{edges:true})),undefined)
})

test('readers see headings, links, captions, accessible names and preview text',()=>{
  for(const html of ['<h2>How I started</h2>','<a>My project</a>','<figcaption>We check the disk</figcaption>',
    '<a aria-label="My notes"></a>','<title>We built</title>','<meta property="og:description" content="I will show">']){
    assert.ok(firstPerson(technicalCopy(load(html))),html)
  }
  const page=load('<h2 id="why-i-built">Design</h2><code>my</code><pre>We check</pre><blockquote>We</blockquote><q>I</q>')
  assert.equal(firstPerson(technicalCopy(page)),undefined)
  assert.equal(page('pre').length,1)
})
