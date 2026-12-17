'use strict'
// Called once by the launcher, before the first local workspace loads.
const {app,ipcMain,session}=require('electron')
const path=require('node:path')
const installed=Symbol.for('ag-gemini-switcher.3')
const id='ag-switcher-hub-3'
function isLocal(url){
  try{
    const u=new URL(url)
    return ['http:','https:'].includes(u.protocol)&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)&&
      !!u.port&&!u.username&&!u.password
  }catch{return false}
}
function localOwner(wc,api){
  if(!api||wc.isDestroyed()||wc.session!==session.defaultSession||!isLocal(wc.getURL()))return
  return api.getLocalHubWindows().find(w=>!w.isDestroyed()&&api.getHubWebContents(w)===wc)
}
exports.install=function install(preload,legacy,pending,signal){
  // Never propagate the launch-only inspector options to future relaunches.
  app.commandLine.removeSwitch('inspect')
  app.commandLine.removeSwitch('inspect-publish-uid')
  if(app[installed])return true
  const dist=path.join(process.resourcesPath,'app.asar','dist')
  if(legacy){
    // Only the two byte-verified modules from this project's 2.x releases.
    // Leave the old launch path and its files untouched on disk.
    const old=require(path.join(dist,'ag-inline','inline.js'))
    const updater=require(path.join(dist,'ag-inline','restart.js'))
    old.mount=()=>{}
    updater.prepare=async()=>null
  }
  const mounts=new WeakMap()
  function connect(event){
    try{
      const wc=event.sender
      if(wc.isDestroyed()||!event.senderFrame||event.senderFrame!==wc.mainFrame)return
      const api=require.cache[require.resolve(path.join(dist,'utils.js'))]?.exports
      const win=localOwner(wc,api)
      if(!win)return
      require('./relaunch.js').follow(pending,signal)
      if(mounts.has(wc)){mounts.get(wc)();return}
      const bind=require('./inline.js').mount(win,wc,{preload,
        trusted:()=>localOwner(wc,api)===win})
      if(!bind)return
      mounts.set(wc,bind)
      bind()
    }catch{console.warn('[Gemini Switcher] Could not initialize the local workspace.')}
  }
  function register(){
    const host=session.defaultSession
    host.registerPreloadScript({type:'frame',id,filePath:path.join(__dirname,'hub.js')})
    ipcMain.on('ag-rail:hello-v3',connect)
    app.once('will-quit',()=>ipcMain.off('ag-rail:hello-v3',connect))
  }
  if(app.isReady())register()
  else app.prependOnceListener('ready',register)
  app[installed]=true
  return true
}
