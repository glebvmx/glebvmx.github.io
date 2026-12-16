import {spawn} from 'node:child_process'
export const origin='http://127.0.0.1:4174'
export async function serve(callback){
  const server=spawn('python3',['-m','http.server','4174','--bind','127.0.0.1','--directory','public'],{stdio:'ignore'})
  try {
    for(let i=0;i<50;i++){
      if(server.exitCode!==null) throw Error('Preview failed to start')
      if(await fetch(origin).then(r=>r.ok).catch(()=>false))return await callback()
      await new Promise(resolve=>setTimeout(resolve,100))
    }
    throw Error('Preview timed out')
  }finally{server.kill()}
}
