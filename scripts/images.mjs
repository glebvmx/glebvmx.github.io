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
  await page.setContent(`<style>
  @font-face{font-family:Inter;src:url(data:font/woff2;base64,${font('latin')})}
  @font-face{font-family:Inter;src:url(data:font/woff2;base64,${font('cyrillic')});unicode-range:U+0400-045F}
  body{font:500 30px Inter;color:#202b36;margin:0}
  header,footer{display:flex;align-items:center;padding-inline:68px}
  header{background:#172b40;color:#fff;height:112px}
  header svg{width:48px}header path{fill:white}
  small{margin-left:auto;font-size:22px;letter-spacing:3px;text-transform:uppercase}
  main{margin:0 68px;height:408px;display:flex;flex-direction:column;justify-content:center}
  h1{font-weight:660;line-height:1.22;letter-spacing:-.038em;margin:0;text-wrap:balance}
  p{margin:22px 0 0;font-size:36px;line-height:1.3;color:#225da8;text-wrap:balance}
  p:empty{display:none}
  footer{height:109px;border-top:1px solid #c8d4df;justify-content:space-between;color:#435971;font-size:25px}
  .home main,.info main{background:#f5f7fa;margin:0;padding:0 68px}
  .home main{background:linear-gradient(118deg,#0b1524,#10283c);color:#f4f9ff}.home p{font-size:44px;color:#71f8da}.project p{font-size:43px}
  .article p{order:-1;font-size:29px;margin:0 0 22px}
  </style><header>${logo}<small></small></header>
  <main><h1></h1><p></p></main><footer><span></span><span></span></footer>`)
  for(const file of fs.readdirSync('public',{recursive:true}).filter(f=>f.endsWith('.html'))){
    const $=load(fs.readFileSync('public/'+file))
    if($('meta[name="robots"]').attr('content')==='noindex')continue
    const path=new URL($('meta[property="og:image"]').attr('content')).pathname
    const url=new URL($('link[rel=canonical]').attr('href'))
    const [section,id]=url.pathname.replace(/^\/(ru\/)?/,'').split('/')
    const ru=$('html').attr('lang')==='ru'
    const title=$('title').text().split(' — ').slice(0,-1).join(' — ')
    const pageTitle=$('h1').text()
    const category=$('.crumb a').last().text()
    const card={kind:'info',label:ru?'Инженерия':'Engineering',headline:pageTitle,
      sub:'',link:url.host+url.pathname,detail:''}
    if(!section){
      Object.assign(card,{kind:'home',label:'glebvmx',headline:pageTitle,sub:$('.role').text(),detail:'Rattler Lang  ·  CLAVIRT  ·  HOP NOS'})
    }else if(section==='articles' && id){
      Object.assign(card,{kind:'article',label:category,headline:title,sub:$('aside a[href*="/projects/"]').first().text().trim(),
        link:url.host+(ru?'/ru/articles/':'/articles/'),detail:$('time').first().text()})
    }else if(section==='projects' && id){
      const [name,subtitle]=pageTitle.split(' — ')
      Object.assign(card,{kind:'project',label:category,headline:name,sub:subtitle||$('article .stack').text(),
        detail:$('.kicker').text()||$('article small').text()||$('article .links a').last().text().split(' · ')[0]})
    }else{
      card.sub=section==='about' || section==='projects' ? 'Rattler Lang  ·  CLAVIRT  ·  HOP NOS' : $('.intro').text()
    }
    await page.evaluate(async ({kind,label,headline,sub,link,detail})=>{
      const el=s=>document.querySelector(s)
      document.body.className=kind
      const h=el('h1')
      h.textContent=headline
      el('small').textContent=label
      el('p').textContent=sub
      el('footer span').textContent=link
      el('footer span:last-child').textContent=detail
      await document.fonts.ready
      const fits=()=>[...document.querySelectorAll('header,footer,main,h1,p')].every(e=>
        e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1) &&
        Math.min(h.getBoundingClientRect().top,sub?el('p').getBoundingClientRect().top:630)>=150
      for(let size=kind==='project'?98:kind==='article'?74:82;size>=52;size-=2){
        h.style.fontSize=size+'px'
        if(fits())return
      }
      throw Error('Cover text overflow: '+headline)
    },card)
    await page.screenshot({path:'public'+path})
  }
} finally{await browser.close()}
