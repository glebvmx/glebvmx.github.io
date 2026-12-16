import fs from 'node:fs'
import assert from 'node:assert/strict'

const file = 'data/releases.json'
const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}
for (const [name, path] of Object.entries({ctx:'docs/', 'llm-bench':''})) {
  if (process.env.OFFLINE && data[name]) continue
  const repo = 'https://github.com/glebvmx/' + name
  const docs = 'https://glebvmx.github.io/' + name + '/' + path
  try {
    const [meta, latest] = await Promise.all(['','/releases/latest'].map(async suffix => {
      const res = await fetch('https://api.github.com/repos/glebvmx/' + name + suffix, {signal:AbortSignal.timeout(9000)})
      assert(res.ok)
      return res.json()
    }))
    assert(meta.html_url === repo && meta.private === false && meta.has_pages)
    assert(meta.homepage.startsWith(docs.replace(/docs\/$/, '')))
    assert(/^v\d+\.\d+\.\d+$/.test(latest.tag_name))
    assert(latest.html_url === repo+'/releases/tag/'+latest.tag_name)
    const date = new Date(latest.published_at).toISOString().slice(0,10)
    assert((await fetch(docs, {signal:AbortSignal.timeout(9000)})).ok)
    data[name] = {repo:meta.html_url,docs,tag:latest.tag_name, url:latest.html_url,date}
  } catch {
    if (!data[name]) throw Error('Missing baseline for '+name)
    console.warn('Using last verified metadata for', name)
  }
}
fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n')
