import {chromium} from 'playwright'
import {AxeBuilder} from '@axe-core/playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {serve,origin} from './server.mjs'
import {moves} from './routes.mjs'
const strictArticle='/articles/rattle-strict-lz4/'
const paths=fs.readdirSync('public',{recursive:true}).filter(f=>f.endsWith('.html')&&!moves.has(f)).map(f=>'/'+f.replace(/index\.html$/,''))
fs.mkdirSync('reports',{recursive:true})
await serve(async()=>{
  const browser=await chromium.launch()
  try{
    let errors=0
    for(const [name,width,height,colorScheme,js] of [['desktop',1440,980,'light',true],['laptop',1024,768,'light',false],['tablet',768,1024,'dark',false],['mobile',390,844,'dark',true],['small',320,650,'light',false]]){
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
        if(['/','/ru/','/projects/ctx/','/ru/articles/why-ctx/','/articles/rattle-decode-into/','/ru/articles/rattle-decode-into/',strictArticle,'/ru'+strictArticle].includes(route)){
          await page.screenshot({path:'reports/'+name+route.replaceAll('/','-')+'view.png',fullPage:true})
        }
        if(route.endsWith(strictArticle)){
          assert(await page.locator('.prose pre').evaluateAll(blocks=>blocks.every(b=>b.scrollWidth<=b.clientWidth)))
          assert.equal(await page.locator('[data-rs-live]').isVisible(),js)
          assert.equal(await page.locator('[data-rs-static] .rs-cells:visible').count(),js?0:2)
          assert(await page.locator('.rs-rates').isVisible())
        }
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
          const own=['blood-lz4','rattle-rnd','rattle-acl-engine','gitlab-restic-drive','rattle','artex']
          assert.deepEqual(await directory.locator('strong a').evaluateAll(links=>links.map(a=>a.href)),own.map(name=>'https://github.com/glebvmx/'+name))
          for(const parent of ['anthropics/rattle','BaaRai/ARTEX']){
            assert(await directory.locator('a[href="https://github.com/'+parent+'"]').isVisible())
          }
          assert.deepEqual(await page.locator('.project h3').allTextContents(),['CLAVIRT','HOP NOS','CTX','LLM Bench'])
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
        await page.goto(origin+'/'+file.replace(/index.html$/,''))
        await page.waitForURL(origin+path,{timeout:7000})
        if(js){
          const section='section-probe'
          await page.goto(origin+'/'+file.replace(/index.html$/,'')+'#'+section)
          await page.waitForURL(origin+path+'#'+section,{timeout:7000})
        }
      }
      for(const prefix of ['/','/ru/']){
        await page.goto(origin+prefix)
        assert(await page.locator('.identity img').evaluate(img=>img.complete && img.naturalWidth>0))
        const projects=page.locator('.project')
        assert.equal(await projects.count(),4)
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
        assert.equal(await projects.nth(0).locator('small').textContent(),prefix==='/'?'Open source':'Открытый код')
        assert.equal(await projects.nth(1).locator('small').textContent(),prefix==='/'?'Featured':'Избранное')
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
        await page.click('#theme')
        await page.click('.tools [hreflang]')
        assert.equal(page.url(),origin+'/ru/')
        assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme==='dark'?'light':'dark')
      }
      await page.goto(origin+strictArticle)
      const demo=page.locator('.rs-demo')
      if(js)await demo.locator('[data-pair="2,5"]').click()
      for(const [lang,path] of [['ru','/ru'+strictArticle],['en',strictArticle]]){
        await page.locator('.tools [hreflang="'+lang+'"]').click()
        await page.waitForURL(origin+path)
        assert.equal(await page.locator('html').getAttribute('lang'),lang)
        if(!js)continue
        assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme==='dark'?'light':'dark')
        assert.equal(await demo.getAttribute('data-accepted'),'false')
        assert.equal(await demo.locator('[data-rs-bytes]').textContent(),'AAAAAAAABCDEF')
        assert.equal(await demo.locator('[data-rs-result]').textContent(),lang==='ru'?'Strict отклоняет блок':'Strict rejects the block')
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
