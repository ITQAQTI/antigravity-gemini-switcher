'use strict'
// Let electron-updater do its usual work. On the known interactive Windows
// path only, the existing launcher takes care of reopening after a successful
// handoff. Never spawn an installer, download an update or rewrite app.asar.
const fs=require('node:fs')
const path=require('node:path')
const installed=new WeakSet()
exports.follow=function follow(pending,signal){
  if(!pending||!signal||process.platform!=='win32')return
  try{
    const entry=path.join(process.resourcesPath,'app.asar','node_modules','electron-updater')
    const loaded=require.cache[require.resolve(entry)]
    if(!loaded)return
    const updater=loaded.exports.autoUpdater
    if(!updater||installed.has(updater)||typeof updater.quitAndInstall!=='function')return
    const original=updater.quitAndInstall
    const eligible=()=>{
      try{
        const download=updater.downloadedUpdateHelper
        return !updater.quitAndInstallCalled&&updater.autoRunAppAfterInstall===true&&
          !download?.packageFile&&download?.downloadedFileInfo?.isAdminRightsRequired===false&&
          path.resolve(updater.installerPath).toLowerCase()===pending.toLowerCase()&&
          fs.lstatSync(pending).isFile()
      }catch{return false}
    }
    updater.quitAndInstall=function(...args){
      if(this!==updater||args.length!==2||args[0]!==false||args[1]!==true||!eligible())
        return original.apply(this,args)
      updater.autoRunAppAfterInstall=false
      try{
        const result=original.apply(this,args)
        if(updater.quitAndInstallCalled)process.stderr.write('\n'+signal+'\n')
        return result
      }finally{updater.autoRunAppAfterInstall=true}
    }
    installed.add(updater)
  }catch{ /* Leave unsupported releases to their own updater. */ }
}
