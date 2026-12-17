'use strict'
// node tests/launch.cjs path\to\electron.exe
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process')
const pack=require('./archive.cjs')
const runtime=fs.realpathSync(process.argv[2])
const manager=path.resolve(__dirname,'../dist/Manager-test.exe')
const tmp=fs.realpathSync(os.tmpdir())
const root=fs.mkdtempSync(path.join(tmp,'ag-launch-中文 '))
const app=path.join(root,'install','Antigravity.exe')
const live=path.join(root,'install/resources/app.asar')
const env={...process.env,AG_RECOVERY_QA_ROOT:root}
const out=path.join(root,'host.log')
function run(exe,args,status=0){
  const r=spawnSync(exe,args,{env,windowsHide:true,timeout:26000,encoding:'utf8'})
  if(r.error)throw r.error
  assert.equal(r.status,status,(r.stderr||r.stdout||'')+(fs.existsSync(out)?fs.readFileSync(out,'utf8'):''))
  return r.stdout
}
try {
  fs.mkdirSync(path.dirname(live),{recursive:true})
  fs.mkdirSync(path.join(root,'profile'))
  const dir=path.dirname(runtime)
  fs.copyFileSync(runtime,app)
  for(const file of fs.readdirSync(dir,{withFileTypes:true})){
    if(file.name==='locales'||(file.isFile()&&/\.(dll|pak|bin|dat|json)$/.test(file.name)))
      fs.cpSync(path.join(dir,file.name),path.join(root,'install',file.name),{recursive:true})
  }
  const old=process.argv[3]==='--updates-only'?null:process.argv[3]
  const assets={
    'dist/main.js':fs.readFileSync(path.join(__dirname,'packaged-host.cjs'),'utf8'),
    'dist/utils.js':'const windows=exports.windows=new Map();exports.getLocalHubWindows=()=>[...windows.keys()];exports.getHubWebContents=w=>windows.get(w)'
  }
  const pending=path.join(root,'local/antigravity-updater/pending/Antigravity-x64.exe')
  fs.mkdirSync(path.dirname(pending),{recursive:true})
  fs.writeFileSync(pending,'non-executable fixture, never run')
  const example=pack('2.41.2',{...assets,
    'dist/updater.js':'electron_updater_1.autoUpdater.quitAndInstall(isSilent, true);',
    'node_modules/electron-updater/out/BaseUpdater.js':'this.install(isSilent, isSilent ? isForceRunAfter : this.autoRunAppAfterInstall)',
    'node_modules/electron-updater/out/NsisUpdater.js':'if (options.isForceRunAfter) args.push("--force-run");',
    'node_modules/electron-updater/index.js':[
      'exports.autoUpdater={installerPath:'+JSON.stringify(pending)+',',
      'downloadedUpdateHelper:{downloadedFileInfo:{isAdminRightsRequired:false}},',
      'autoRunAppAfterInstall:true,quitAndInstallCalled:false,',
      'quitAndInstall(...args){this.args=args;this.forceRun=this.autoRunAppAfterInstall;this.quitAndInstallCalled=true}}'
    ].join('\n')
  })
  const clean=pack('2.41.2',assets)
  const legacy=old?pack('2.41.2',{...assets,
    'dist/ag-inline/inline.js':fs.readFileSync(path.join(old,'source/inline.js')),
    'dist/ag-inline/restart.js':fs.readFileSync(path.join(old,'source/restart.js')),
    'dist/preload.js':fs.readFileSync(path.join(old,'dist/hub.js'))
  }):null
  let installed
  for(const test of process.argv.includes('--updates-only')?['update']:[...(old?['legacy']:[]),'clean','on-demand','update']){
    const warm=test!=='on-demand'
    const data=test==='legacy'?legacy:test==='update'?example:clean
    env.AG_TEST_UPDATE=test==='update'?'1':'0'
    fs.writeFileSync(live,data)
    env.AG_TEST_LEGACY=test==='legacy'?'1':'0'
    env.AG_TEST_WARM=warm?'1':'0'
    const flags=warm?[]:['--no-preload']
    const setup=JSON.parse(run(manager,installed&&test==='clean'?['--status']:['--install',...flags]))
    assert(setup.verified && setup.legacy===(test==='legacy'))
    if(installed)assert.equal(setup.launcher,installed)
    installed=setup.launcher
    fs.writeFileSync(out,'')
    run(setup.launcher,['--open','--app',app,...flags])
    const result=fs.readFileSync(out,'utf8').trim()
    if(test==='update')assert.match(result,/^handoff\nPASS resumed through launcher\nPASS /)
    else assert.match(result,/^PASS /)
    assert.deepEqual(fs.readFileSync(live),data)
    console.log(test,result)
  }
  run(manager,['--uninstall'])
}finally{
  if(path.dirname(root)===tmp && path.basename(root).startsWith('ag-launch-') &&
      fs.realpathSync(root)===root && fs.existsSync(live)){
    fs.rmSync(root,{recursive:true,maxRetries:4})
  }
}
