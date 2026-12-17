// Match whole words in both scripts. Russian verbs can imply a first-person
// subject. This list catches recurring editorial patterns, not all inflections.
const personal=new Set(`
  i me my mine myself we us our ours ourselves
  я меня мне мной мною мы нас нам нами
  мой моя моё мое мои моего моей моему мою моим моими моих моём моем
  наш наша наше наши нашего нашей нашему нашу нашим нашими наших нашем
  проверяю проверяем проверим сверяю сверяем сравниваю сравниваем сравним
  использую используем разрабатываю разрабатываем проектирую проектируем
  фиксирую фиксируем сохраняю сохраняем храню храним оставляю оставляем
  запускаю запускаем читаю читаем пишу пишем вижу видим получаю получаем
  выполняю выполняем выбираю выбираем считаю считаем разделяю разделяем
  разбираю разбираем разберём разберем рассмотрим покажу покажем расскажу
  попробуем посмотрим представим возьмём возьмем делаю делаем хочу хотим
`.trim().split(/\s+/))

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
