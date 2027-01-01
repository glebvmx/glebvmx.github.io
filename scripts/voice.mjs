// Match whole words in English technical copy.
const personal=new Set('i me my mine myself we us our ours ourselves'.split(' '))

export function firstPerson(text){
  const words=text.replace(/\bI\/O\b/gi,'').toLowerCase().match(/\p{L}+/gu) || []
  return words.find(word=>personal.has(word))
}

export function technicalCopy($,{edges=false}={}){
  const body=$('body').clone()
  body.find('script,style,code,pre,blockquote,q').remove()
  if(edges){
    const paragraphs=body.find('.prose > p')
    paragraphs.first().remove()
    paragraphs.last().remove()
  }
  const labels=body.find('[aria-label],[alt]').toArray().flatMap(n=>[n.attribs['aria-label'],n.attribs.alt])
  const meta=$('meta[name="description"],meta[property^="og:"],meta[name^="twitter:"]')
    .toArray().filter(n=>/(?:title|description|:alt)$/.test(n.attribs.property||n.attribs.name))
    .map(n=>n.attribs.content)
  return [body.text(),$('title').text(),...labels,...meta].join(' ')
}
