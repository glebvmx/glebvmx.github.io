import {chromium} from 'playwright'
import {AxeBuilder} from '@axe-core/playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {serve,origin} from './server.mjs'
import {moves} from './routes.mjs'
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
        if(['/','/ru/','/projects/ctx/','/ru/articles/why-ctx/'].includes(route)){
          await page.screenshot({path:'reports/'+name+route.replaceAll('/','-')+'view.png',fullPage:true})
        }
        if(route.endsWith('/projects/clavirt/') || route.endsWith('/projects/hop-nos/')){
          const blocks=page.locator('figure.capture .transcript')
          assert.equal(await blocks.count(),route.endsWith('/hop-nos/')?6:4)
          for(const block of await blocks.all()){
            assert(await block.isVisible())
            const layout=await block.evaluate(el=>{
              const box=el.getBoundingClientRect()
              const content=el.querySelector('code,td')
              const cells=[...el.querySelectorAll('th,td')]
              const text=getComputedStyle(el.closest('.prose').querySelector('p'))
              const output=getComputedStyle(content)
              return {
                size:output.fontSize,
                compact:parseFloat(output.fontSize)<parseFloat(text.fontSize) &&
                  parseFloat(output.lineHeight)<=parseFloat(text.lineHeight),
                fits:box.left>=0 && box.right<=innerWidth && el.scrollWidth<=el.clientWidth+1,
                columns:cells.every(cell=>{
                  const rect=cell.getBoundingClientRect()
                  return rect.left>=box.left && rect.right<=box.right && cell.scrollWidth<=cell.clientWidth+1
                    && getComputedStyle(cell).whiteSpace==='nowrap'
                })
              }
            })
            assert.deepEqual(layout,{size:width<=620?'13px':'14px',compact:true,fits:true,columns:true},name+' '+route)
          }
          const diagram=page.locator('figure.architecture svg:visible')
          assert.equal(await diagram.count(),1)
          assert.equal(await diagram.locator('.component').count(),route.endsWith('/hop-nos/')?9:10)
          assert.equal(await diagram.locator('.controller .detail').evaluate(el=>getComputedStyle(el).fill),'rgb(255, 255, 255)')
          const overflow=await diagram.locator('.component text').evaluateAll(labels =>
            labels.filter(label => label.getBBox().width > label.parentNode.querySelector('rect').getBBox().width - 6)
              .map(label => label.textContent))
          assert.deepEqual(overflow,[])
          await page.locator('.architecture').screenshot({path:'reports/'+name+route.replaceAll('/','-')+'map.png'})
        }
        if(await page.locator('.project').count()){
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
          const oldSection=file.startsWith('ru/')?'какие-компоненты-я-оставил-в-buildroot':'what-i-kept-in-buildroot'
          await page.goto(origin+'/'+file.replace(/index.html$/,'')+'#'+oldSection)
          await page.waitForURL(origin+path+'#userland',{timeout:7000})
        }
      }
      for(const prefix of ['/','/ru/']){
        await page.goto(origin+prefix)
        const projects=page.locator('.project')
        assert.equal(await projects.count(),4)
        const links=projects.nth(0).locator('.links a').or(projects.nth(1).locator('.links a'))
        assert.equal(await links.count(),10)
        for(let i=0;i<10;i++){
          const expected=await links.nth(i).getAttribute('href')
          assert(expected.startsWith(prefix))
          await links.nth(i).click()
          assert.equal(page.url(),origin+expected)
          await page.goto(origin+prefix)
        }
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
        assert(await page.locator('#architecture').evaluate(el=>Math.abs(el.getBoundingClientRect().top-24)<2))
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
