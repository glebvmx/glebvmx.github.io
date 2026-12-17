import {test} from 'node:test'
import assert from 'node:assert/strict'
import {load} from 'cheerio'
import {firstPerson,technicalCopy} from './voice.mjs'

test('technical prose catches pronouns, contractions and common implied subjects',()=>{
  for(const s of ['Что вижу в журнале','Проверяем состояние','В моей лаборатории','Рассмотрим отказ','I’ve tested','Our service','My API']){
    assert.ok(firstPerson(s),s)
  }
  assert.equal(firstPerson('I/O errors in SQLite. Контроллер сверяет версию машины.'),undefined)
})

test('article lead and closing paragraphs may use first person',()=>{
  const page=load('<div class="prose"><h2>Body</h2><p>I built this.</p><p>The service checks state.</p><p>I would not ship it.</p></div>')
  assert.ok(firstPerson(technicalCopy(page)))
  assert.equal(firstPerson(technicalCopy(page,{edges:true})),undefined)
})

test('readers see headings, links, captions, accessible names and preview text',()=>{
  for(const html of ['<h2>Как я запускал</h2>','<a>Мой проект</a>','<figcaption>Проверяю диск</figcaption>',
    '<a aria-label="My notes"></a>','<title>We built</title>','<meta property="og:description" content="Покажу">']){
    assert.ok(firstPerson(technicalCopy(load(html))),html)
  }
  const page=load('<h2 id="why-i-built">Design</h2><code>my</code><pre>Проверяем</pre><blockquote>We</blockquote><q>Я</q>')
  assert.equal(firstPerson(technicalCopy(page)),undefined)
  assert.equal(page('pre').length,1)
})
