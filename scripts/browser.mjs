import {chromium} from 'playwright'
import {AxeBuilder} from '@axe-core/playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {serve,origin} from './server.mjs'
import {moves} from './routes.mjs'
const strictArticle='/articles/rattle-strict-lz4/'
const forwardingArticle='/articles/rattle-lz4-forwarding/'

async function checkForwarding(page,js,lang){
  const example=page.locator('.prose pre code').filter({hasText:'back = 896'})
  // Each displacement and its first 16 source bytes should fit on one line.
  const lines=await example.evaluate(el=>{
    const range=document.createRange()
    range.selectNodeContents(el)
    return range.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)
  })
  assert(lines>1 && lines<=2.1,'The two source prefixes must occupy two lines')
  const lanes=page.locator('figure.lz-panel[data-forwarding-lanes]')
  const sweep=page.locator('figure.lz-panel[data-forwarding-sweep]')
  const range='.forward-controls input[type=range]'
  for(const [panel,min,max] of [[lanes,'32','64'],[sweep,'1','128']]){
    assert(await panel.isVisible())
    for(const controls of await panel.locator('.forward-controls').all())assert.equal(await controls.isVisible(),js)
    const slider=panel.locator(range)
    assert.equal(await slider.isVisible(),js)
    assert.equal(await slider.getAttribute('min'),min)
    assert.equal(await slider.getAttribute('max'),max)
    assert.equal(await slider.inputValue(),'56')
  }
  const split=lanes.locator('output[data-split]')
  const unit='B'
  const length=sweep.locator('.forward-controls select')
  const base=sweep.locator('output[data-base]'),final=sweep.locator('output[data-final]')
  for(const output of [split,base,final])assert(await output.isVisible())
  assert.equal(await split.innerText(),'24 + 8 '+unit)
  assert.equal(await length.isVisible(),js)
  assert.equal(await length.inputValue(),'65536')
  const format=new Intl.NumberFormat(lang)
  async function checkRates(before,after){
    for(const [output,value] of [[base,before],[final,after]]){
      assert.equal((await output.innerText()).replace(/\s/g,' '),format.format(value).replace(/\s/g,' '))
    }
  }
  await checkRates(6302,80600)
  if(!js)return
  await lanes.locator(range).press('ArrowRight')
  assert.equal(await split.innerText(),'25 + 7 '+unit)
  // Rounded medians from rattle-rnd v0.1.6, docs/measurements/v016/report/offsets.csv.
  for(const [size,before,after] of [[16,10302,16424],[64,11421,13614],[256,8735,22272],[4096,6460,53766],[65536,6302,80600]]){
    await length.selectOption(String(size))
    await checkRates(before,after)
  }
  await sweep.locator(range).press('Home')
  await checkRates(48116,73585)
  await sweep.locator(range).press('End')
  await checkRates(47046,48566)
  await lanes.locator(range).press('ArrowLeft')
  await sweep.locator(range).fill('56')
}

const paths=fs.readdirSync('public',{recursive:true}).filter(f=>f.endsWith('.html')&&!moves.has(f)).map(f=>'/'+f.replace(/index\.html$/,''))
fs.mkdirSync('reports',{recursive:true})
await serve(async()=>{
  const browser=await chromium.launch()
  try{
    let errors=0
    for(const [name,width,height,colorScheme,js] of [['desktop',1440,980,'light',true],['laptop',1024,768,'light',false],['tablet',768,1024,'dark',false],['phone',430,932,'light',true],['mobile',390,844,'dark',true],['small',320,650,'light',false]]){
      const context=await browser.newContext({viewport:{width,height},colorScheme,javaScriptEnabled:js})
      const page=await context.newPage()
      for(const route of paths){
        const res=await page.goto(origin+route)
        assert(res.ok())
        await page.evaluate(()=>document.fonts.ready)
        await page.locator("main h1").waitFor({state:"visible",timeout:4500})
        if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)){
          console.error('Overflow',name,route)
          errors++
        }
        if(['/','/ru/','/projects/','/ru/projects/','/projects/qedran/','/ru/projects/qedran/','/projects/ctx/','/ru/articles/why-ctx/','/articles/rattle-decode-into/','/ru/articles/rattle-decode-into/',strictArticle,'/ru'+strictArticle,forwardingArticle,'/ru'+forwardingArticle].includes(route)){
          await page.screenshot({path:'reports/'+name+route.replaceAll('/','-')+'view.png',fullPage:true})
        }
        if(route.endsWith('/articles/evaluating-llms/')){
          const charts=page.locator('.prose .bench-chart')
          assert.equal(await charts.count(),3)
          assert(await charts.evaluateAll(items=>items.every(el=>el.offsetWidth>0 && el.scrollWidth<=el.clientWidth)))
        }
        if(route.endsWith(strictArticle)){
          assert(await page.locator('.prose pre').evaluateAll(blocks=>blocks.every(b=>b.scrollWidth<=b.clientWidth)))
          assert.equal(await page.locator('[data-rs-live]').isVisible(),js)
          assert.equal(await page.locator('[data-rs-static] .rs-cells:visible').count(),js?0:2)
          assert(await page.locator('.rs-rates').isVisible())
        }
        if(route.endsWith(forwardingArticle))await checkForwarding(page,js,'en')
        if(route.endsWith('/projects/clavirt/')||route.endsWith('/projects/hop-nos/')){
          const diagram=page.locator('figure.architecture svg:visible')
          assert.equal(await diagram.count(),1)
          assert.equal(await diagram.locator('.component').count(),route.endsWith('/projects/clavirt/')?10:9)
          if(route.endsWith('/projects/clavirt/')){
            assert.equal(await diagram.locator('.controller .detail').evaluate(el=>getComputedStyle(el).fill),'rgb(255, 255, 255)')
          }
          const overflow=await diagram.locator('.component text').evaluateAll(labels =>
            labels.filter(label => label.getBBox().width > label.parentNode.querySelector('rect').getBBox().width - 6)
              .map(label => label.textContent))
          assert.deepEqual(overflow,[])
          assert.equal(await page.locator('figure.capture,.transcript').count(),0)
          await page.locator('.architecture').screenshot({path:'reports/'+name+route.replaceAll('/','-')+'map.png'})
        }
        if(['/','/ru/','/projects/','/ru/projects/'].includes(route)){
          const directory=page.locator('.research')
          const own=['artex','rattle-registry']
          assert.deepEqual(await directory.locator('strong a').evaluateAll(links=>links.map(a=>a.href)),own.map(name=>'https://github.com/glebvmx/'+name))
          for(const parent of ['papaonlegs/rattle-registry','BaaRai/ARTEX']){
            assert(await directory.locator('a[href="https://github.com/'+parent+'"]').isVisible())
          }
          const prefix=route.startsWith('/ru/')?'/ru/':'/'
          const repo='https://github.com/glebvmx/'
          const external=['blood-lz4','gitlab-restic-drive']
          const feature=page.locator('.qedran-feature')
          assert(await feature.locator('img').evaluate(img=>img.complete && img.naturalWidth>0))
          assert.deepEqual(await feature.locator('a').evaluateAll(items=>items.map(a=>a.getAttribute('href'))),[
            prefix+'projects/qedran/','https://github.com/anthropics/rattle',prefix+'projects/qedran/#verification',
            'https://qedran.dev/','https://qedran.dev/source'
          ])
          if(route===prefix){
            const dates=await page.locator('.all-posts .post:visible time').evaluateAll(items=>items.map(t=>t.dateTime))
            assert.equal(dates.length,6)
            assert.deepEqual(dates,[...dates].sort())
            assert.deepEqual(await page.locator('.directory > section').evaluateAll(items=>items.map(s=>s.className)),
              ['qedran-feature','','all-posts','research',''])
          }
          const titles=page.locator('.project-title')
          assert.deepEqual(await titles.allTextContents(),['CLAVIRT','HOP NOS','Blood LZ4','GitLab Restic Drive','CTX','LLM Bench'])
          assert.deepEqual(await titles.evaluateAll(links=>links.map(a=>a.getAttribute('href'))),[
            prefix+'projects/clavirt/',prefix+'projects/hop-nos/',...external.map(name=>repo+name),
            prefix+'projects/ctx/',prefix+'projects/llm-bench/'
          ])
          const icons=await page.locator('.project-icon path').evaluateAll(paths=>paths.map(path=>path.getAttribute('d')))
          assert.equal(icons.length,6)
          assert.equal(new Set(icons).size,6)
          const cards=page.locator('.project')
          assert.deepEqual(await cards.evaluateAll(items=>items.map(item=>item.id).filter(Boolean)),['systems','backup'])
          const columns=await cards.evaluateAll(items=>new Set(items.map(el=>el.getBoundingClientRect().left)).size)
          assert.equal(columns,width<=720?1:2)
          for(const slug of ['clavirt',...external,'ctx','llm-bench']){
            assert(await cards.locator('a[href="'+repo+slug+'"]').isVisible())
          }
          const guide=repo+'gitlab-restic-drive/blob/main/README'
          for(const suffix of ['.md'])assert(await cards.locator('a[href="'+guide+suffix+'"]').isVisible())
          await titles.first().focus()
          await page.keyboard.press('Tab')
          assert(await cards.first().locator('.links a').first().evaluate(a=>a===document.activeElement))
          await page.keyboard.press('Shift+Tab')
          assert(await titles.first().evaluate(a=>a===document.activeElement))
          await page.evaluate(()=>window.scrollTo(0,0))
        }
        if(route.endsWith('/projects/qedran/')){
          const rows=page.locator('.verification tbody tr')
          assert.equal(await rows.count(),7)
          assert(await rows.evaluateAll((items,mobile)=>items.every(row=>{
            const [project,claim,proofs]=[...row.cells].map(c=>c.getBoundingClientRect())
            return row.scrollWidth<=row.clientWidth+1 && (mobile
              ? claim.top>=project.bottom-1 && proofs.top>=claim.bottom-1
              : claim.left>=project.right-1 && proofs.left>=claim.right-1)
          }),width<=720))
          await rows.first().locator('a').first().focus()
          await page.keyboard.press('Tab')
          assert(await rows.first().locator('a').nth(1).evaluate(a=>a===document.activeElement))
          await page.evaluate(()=>window.scrollTo(0,0))
        }
        if(await page.locator('.docs').count()){
          const headings=await page.locator('.prose h2').count()
          assert(headings>0)
          assert.equal(await page.locator('.toc a').count(),headings)
          assert.equal(await page.locator('.drawers details:last-child a').count(),headings)
        }
        if(js){
          const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
          for(const v of audit.violations){
            console.error(route,v.id,v.nodes.slice(0,2).map(n=>n.target))
            errors++
          }
        }
      }
      for(const [file,path] of moves){
        if(path.startsWith('/blog-ru/')){
          const response=await context.request.get(origin+'/'+file)
          assert((await response.text()).includes('0;url='+path))
          continue
        }
        await page.goto(origin+'/'+file.replace(/index.html$/,''))
        await page.waitForURL(origin+path,{timeout:7000})
        if(js){
          const section='section-probe'
          await page.goto(origin+'/'+file.replace(/index.html$/,'')+'#'+section)
          await page.waitForURL(origin+path+'#'+section,{timeout:7000})
        }
      }
      if(js){
        await page.goto(origin+'/projects/rattler/#rattler-ip')
        await page.waitForURL(origin+'/projects/qedran/#ip-prefix',{timeout:7000})
        assert.equal(await page.locator('tr#ip-prefix th a').first().getAttribute('href'),'https://github.com/glebvmx/ip-prefix')
      }
      for(const prefix of ['/']){
        await page.goto(origin+prefix)
        assert(await page.locator('.identity img').evaluate(img=>img.complete && img.naturalWidth>0))
        await page.locator('.qedran-feature .links a').first().press('Enter')
        assert.equal(page.url(),origin+prefix+'projects/qedran/#verification')
        assert.equal(await page.locator('.tools [hreflang]').count(),0)
        await page.goto(origin+prefix)
        const projects=page.locator('.project')
        assert.equal(await projects.count(),6)
        for(const [index,expected] of [[0,prefix+'projects/clavirt/#architecture'],[1,prefix+'projects/hop-nos/#architecture']]){
          const links=projects.nth(index).locator('.links a')
          assert.equal(await links.count(),index===0?3:1)
          if(index===0)assert.equal(await links.last().getAttribute('href'),'https://github.com/glebvmx/clavirt')
          const architecture=projects.nth(index).locator('.links a[href$="#architecture"]')
          assert.equal(await architecture.getAttribute('href'),expected)
          await architecture.click()
          assert.equal(page.url(),origin+expected)
          await page.goto(origin+prefix)
        }
        assert.equal(await projects.nth(0).locator('small').textContent(),'Open source')
        assert.equal(await projects.nth(1).locator('small').textContent(),'Featured')
        const bounds=await projects.nth(1).boundingBox()
        await projects.nth(1).click({position:{x:12,y:Math.floor(bounds.height/2)}})
        assert.equal(page.url(),origin+prefix+'projects/hop-nos/')
        await page.goto(origin+prefix)
        const card=projects.nth(0)
        for(const term of ['PostgreSQL 17','ALB','VPC','NAT','Terraform'])assert((await card.innerText()).includes(term))
        await card.locator('a[href$="#managed-services"]').click()
        assert.equal(page.url(),origin+prefix+'projects/clavirt/#managed-services')
        assert(await page.locator('#managed-services').isVisible())
        for(const file of ['postgresql','alb','network']){
          assert(await page.locator('article a[href="https://github.com/glebvmx/clavirt/blob/main/examples/terraform/'+file+'.tf"]').isVisible())
        }
        await page.goto(origin+prefix)
        if(width<=940){
          await page.locator('.menu summary').press('Enter')
          assert(await page.locator('.menu nav').isVisible())
          await page.locator('.menu summary').press('Space')
        }
        await page.goto(origin+prefix+'projects/clavirt/')
        if(width<=1120){
          await page.locator('.drawers summary').last().press('Enter')
        }
        const jump=page.locator('nav:visible a[href="#architecture"]')
        await jump.click()
        assert(page.url().endsWith('#architecture'))
        assert(await page.locator('#architecture').evaluate(el=>{
          const top=el.getBoundingClientRect().top
          const max=document.documentElement.scrollHeight-innerHeight
          return (Math.abs(top-24)<2 || Math.abs(scrollY-max)<2) && top>=0 && top<innerHeight
        }))
      }
      if(js){
        await page.goto(origin+'/')
        const paper=()=>page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor)
        const light='rgb(255, 255, 255)', dark='rgb(14, 22, 33)'
        assert.equal(await paper(),colorScheme==='dark'?dark:light)
        await page.click('#theme')
        const expectedPaper=colorScheme==='dark'?light:dark
        assert.equal(await paper(),expectedPaper)
        await page.reload()
        assert.equal(await paper(),expectedPaper)
        assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme==='dark'?'light':'dark')
      }
      await page.goto(origin+forwardingArticle)
      if(js){
        await page.locator('#lane-offset').fill('64')
        await page.locator('#match-offset').fill('65')
        await page.locator('#match-length').selectOption('256')
      }
      await page.reload()
      if(js){
        assert.equal(await page.locator('[data-split]').innerText(),'32 + 0 B')
        assert.equal(await page.locator('#match-offset').inputValue(),'65')
        assert.equal(await page.locator('#match-length').inputValue(),'256')
      }
      await page.goto(origin+strictArticle)
      const demo=page.locator('.rs-demo')
      if(js)await demo.locator('[data-pair="2,5"]').click()
      for(const lang of ['en']){
        await page.reload()
        assert.equal(await page.locator('html').getAttribute('lang'),lang)
        if(!js)continue
        assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme==='dark'?'light':'dark')
        assert.equal(await demo.getAttribute('data-accepted'),'false')
        assert.equal(await demo.locator('[data-rs-bytes]').textContent(),'AAAAAAAABCDEF')
        assert.equal(await demo.locator('[data-rs-result]').textContent(),'Strict rejects the block')
      }
      if(js){
        await demo.locator('[data-rs-tail]').press('ArrowRight')
        assert.equal(await demo.getAttribute('data-accepted'),'true')
        assert.equal(await demo.locator('[data-rs-bytes]').textContent(),'AAAAAAAABCDEFG')
      }
      await context.close()
      console.log(name,paths.length,'pages, JS',js)
    }
    assert.equal(errors,0)
  }finally{await browser.close()}
})
