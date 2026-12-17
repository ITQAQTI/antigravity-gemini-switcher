'use strict'
const sha = data => require('node:crypto').createHash('sha256').update(data).digest('hex')
// Only the parts of a packaged Electron app used by the public installer.
module.exports=function archive(version, patch={}) {
  const files = {
    'package.json':JSON.stringify({name:'antigravity',main:'dist/main.js',version}),
    'dist/main.js':'// synthetic test host',
    'dist/preload.js':'// no integration installed',
    'dist/utils.js':'exports.getHubWebContents=()=>null;exports.getLocalHubWindows=()=>[]',
    ...patch
  }
  const tree={files:{}}, data=[]
  let offset=0
  for (const [name, content] of Object.entries(files)) {
    const parts=name.split('/'), key=parts.pop(), b=Buffer.from(content)
    let file=tree
    for (const part of parts) file=file.files[part]??={files:{}}
    const hash=sha(b)
    file.files[key]={offset:String(offset),size:b.length,integrity:{algorithm:'SHA256',hash,blockSize:4194304,blocks:[hash]}}
    offset+=b.length
    data.push(b)
  }
  const json=Buffer.from(JSON.stringify(tree)), header=Buffer.alloc(16+Math.ceil(json.length/4)*4)
  ;[4,header.length-8,header.length-12,json.length].forEach((n,i)=>header.writeUInt32LE(n,i*4))
  json.copy(header,16)
  return Buffer.concat([header,...data])
}
