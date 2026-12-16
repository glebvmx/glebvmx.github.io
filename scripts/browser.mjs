import {chromium} from 'playwright'
import {AxeBuilder} from '@axe-core/playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {serve,origin} from './server.mjs'
const paths=fs.readdirSync('public',{recursive:true}).filter(f=>f.endsWith('.html')).map(f=>'/'+f.replace(/index\.html$/,''))
fs.mkdirSync('reports',{recursive:true})
await serve(async()=>{
  const browser=await chromium.launch()
  try{
    let errors=0
    for(const [name,width,height,colorScheme,js] of [['desktop',1440,980,'light',true],['mobile',390,844,'dark',true],['small',320,650,'light',false]]){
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
        if(['/','/ru/','/projects/ctx/','/ru/articles/why-ctx/'].includes(route)){
          await page.screenshot({path:'reports/'+name+route.replaceAll('/','-')+'view.png',fullPage:true})
        }
        if(route.endsWith('/projects/clavirt/')){
          const diagram=page.locator('figure.architecture svg:visible')
          assert.equal(await diagram.count(),1)
          assert.equal(await diagram.locator('.component').count(),10)
          assert.equal(await diagram.locator('.controller .detail').evaluate(el=>getComputedStyle(el).fill),'rgb(255, 255, 255)')
          const overflow=await diagram.locator('.component text').evaluateAll(labels =>
            labels.filter(label => label.getBBox().width > label.parentNode.querySelector('rect').getBBox().width - 6)
              .map(label => label.textContent))
          assert.deepEqual(overflow,[])
          await page.locator('.architecture').screenshot({path:'reports/'+name+route.replaceAll('/','-')+'map.png'})
        }
        if(js){
          const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
          for(const v of audit.violations){
            console.error(route,v.id,v.nodes.slice(0,2).map(n=>n.target))
            errors++
          }
        }
      }
      for(const prefix of ['/','/ru/']){
        await page.goto(origin+prefix)
        const links=page.locator('.card-reading a')
        assert.equal(await links.count(),3)
        for(let i=0;i<3;i++){
          const expected=await links.nth(i).getAttribute('href')
          assert(expected.startsWith(prefix))
          await links.nth(i).click()
          assert.equal(page.url(),origin+expected)
          await page.goto(origin+prefix)
        }
      }
      if(js){
        await page.goto(origin+'/')
        await page.click('#theme')
        await page.click('.tools [hreflang]')
        assert.equal(page.url(),origin+'/ru/')
        assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme==='dark'?'light':'dark')
      }
      await context.close()
      console.log(name,paths.length,'pages, JS',js)
    }
    assert.equal(errors,0)
  }finally{await browser.close()}
})
