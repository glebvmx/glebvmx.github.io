import assert from 'node:assert/strict'

export const googlebot='Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'

export function checkSnippetDirectives($, headers, url){
  const meta=$('meta[name]').toArray()
    .filter(node=>/^(?:robots|googlebot)$/i.test(node.attribs.name))
    .map(node=>node.attribs.content || '')
  const directives=[...meta,headers?.get('x-robots-tag') || ''].join(',')
  assert(!/(?:^|[\s,:])(?:none|noindex|nosnippet)\b|\bmax-snippet\s*:\s*(?!-1\b)\d+/i.test(directives),
    url+' has a restrictive index or snippet directive')
  assert.equal($('[data-nosnippet]').length,0,url+' excludes text from snippets')
}

export function checkRobots(body, root){
  const rules=body.split(/\r?\n/).map(line=>line.replace(/#.*$/,'').trim()).filter(Boolean)
  assert.deepEqual(rules,['User-agent: *','Allow: /','Sitemap: '+new URL('sitemap.xml',root).href])
}
