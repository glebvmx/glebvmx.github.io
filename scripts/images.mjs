import fs from 'node:fs'
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import {chromium} from 'playwright'
import {load} from 'cheerio'

fs.mkdirSync('public/fonts',{recursive:true})
for (const lang of ['latin','cyrillic']) {
  fs.copyFileSync('node_modules/@fontsource-variable/inter/files/inter-'+lang+'-wght-normal.woff2','public/fonts/inter-'+lang+'.woff2')
}
fs.copyFileSync('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2','public/fonts/mono.woff2')
for(const [pkg,name] of [['@fontsource-variable/inter','inter'],['@fontsource/ibm-plex-mono','mono']]){
  fs.copyFileSync('node_modules/'+pkg+'/LICENSE','public/fonts/'+name+'-license.txt')
}
const logo = fs.readFileSync('static/favicon.svg','utf8')
const square = Buffer.from(logo.replace('0 0 40 40','-7 -7 54 54').replace('<path','<rect x="-7" y="-7" height="54" width="54" fill="white"/><path'))
await sharp(square).resize(180).png().toFile('public/apple-touch-icon.png')
fs.writeFileSync('public/favicon.ico',await pngToIco([await sharp(square).resize(32).png().toBuffer()]))
fs.mkdirSync('public/og',{recursive:true})
// Hugo emits a convenience redirect for the default language.
fs.rmSync('public/en/index.html',{force:true})
const browser=await chromium.launch()
try{
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  const font=lang=>fs.readFileSync('public/fonts/inter-'+lang+'.woff2').toString('base64')
  const illustration=load(fs.readFileSync('public/index.html'))('.machine').toString()
  await page.setContent(`<style>
  @font-face{font-family:Inter;src:url(data:font/woff2;base64,${font('latin')})}
  @font-face{font-family:Inter;src:url(data:font/woff2;base64,${font('cyrillic')});unicode-range:U+0400-045F}
  body{--paper:#fff;--plate:#f1f4fa;--side:#dce3ef;--blue:#214fd8;font:600 32px Inter;color:#151922;margin:64px}
  header{display:flex;gap:18px;align-items:center;color:var(--blue)}header svg{width:56px}
  .machine{width:498px;position:absolute;right:16px;top:116px;color:#484f5e}
  h1{display:flex;align-items:center;height:340px;width:650px;font-size:62px;line-height:1.08;letter-spacing:-2px;margin:20px 0}
  footer{font-size:26px;color:#484f5e}</style><header>${logo}<span></span></header><h1></h1>${illustration}<footer>glebvmx.github.io</footer>`)
  for(const file of fs.readdirSync('public',{recursive:true}).filter(f=>f.endsWith('.html'))){
    const $=load(fs.readFileSync('public/'+file))
    const path=new URL($('meta[property="og:image"]').attr('content')).pathname
    const headline=$('.role').text() || $('h1').text()
    await page.evaluate(async ([author,title])=>{
      document.querySelector('span').textContent=author
      const h=document.querySelector('h1')
      h.textContent=title
      h.style.fontSize='62px'
      await document.fonts.ready
      while (h.scrollHeight>341 && parseInt(h.style.fontSize)>36) h.style.fontSize=parseInt(h.style.fontSize)-2+'px'
    },[$('.brand').text(),headline])
    await page.screenshot({path:'public'+path})
  }
} finally{await browser.close()}
