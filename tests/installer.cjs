'use strict'
// Offline, synthetic ASAR. Nothing from an installed application is read.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {spawnSync,spawn} = require('node:child_process')
const assert = require('node:assert/strict')
const sha = data => require('node:crypto').createHash('sha256').update(data).digest('hex')
const manager = path.resolve(__dirname, '../dist/Manager-test.exe')
const production = path.resolve(__dirname, '../dist/AntigravityGeminiSwitcher.exe')
assert.equal(process.platform, 'win32')
assert(fs.existsSync(manager) && fs.existsSync(production), 'Run build.ps1 and build.ps1 -TestBuild first')
const tmp = fs.realpathSync(os.tmpdir())
const root = fs.mkdtempSync(path.join(tmp, 'ag-gemini-test-中文 '))
const install = path.join(root, 'install')
const resource = path.join(install, 'resources', 'app.asar')
const dir = path.join(root, 'local', 'AntigravityInlineGemini')
const env = {...process.env, AG_RECOVERY_QA_ROOT:root}
const bytes = filename => fs.readFileSync(filename)
const app=path.join(install,'Antigravity.exe')
const stop=path.join(root,'close')
function run(exe, args, status = 0) {
  const r = spawnSync(exe, args, {env, windowsHide:true, timeout:30000, encoding:'utf8'})
  if (r.error) throw r.error
  assert.equal(r.status, status, r.stderr || r.stdout || 'Unexpected exit code')
  return r.stdout.trim()
}
function check(args,state,code=0,exe=manager) {
  const json=JSON.parse(run(exe,args,code))
  assert.equal(json.status,state,JSON.stringify(json))
  assert.equal(json.exitCode,code)
  return json
}
function waitFor(fn) {
  const end=Date.now()+15000
  while(!fn()) {
    if (Date.now()>end) throw Error('Timeout waiting for fixture')
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,100)
  }
}
function openMock() {
  for (const file of [stop,stop+'.ready']) if (fs.existsSync(file)) fs.unlinkSync(file)
  spawn(app,[stop],{env,windowsHide:true,stdio:'ignore'}).unref()
  waitFor(()=>fs.existsSync(stop+'.ready'))
}

function testBootstrap() {
  const launcher=path.join(root,'install.ps1')
  const local=path.join(root,'AntigravityGeminiSwitcher.exe')
  const source=fs.readFileSync(path.resolve(__dirname,'../install.ps1'),'utf8')
  const guide=fs.readFileSync(path.resolve(__dirname,'../AGENTS.md'),'utf8')
  const pin=source.match(/^\$expected = '([a-f0-9]{64})'/m)?.[1]
  const version=source.match(/^\$version = '(\d+\.\d+\.\d+)'/m)?.[1]
  assert(pin && version && guide.includes("$sha = '"+pin+"'") &&
    guide.includes('/releases/download/v'+version+'/AntigravityGeminiSwitcher.exe'),
    'The agent guide and the bootstrap must pin the same release')
  const digest=sha(bytes(manager))
  const testSource=source.replace(/^\$expected = '[a-f0-9]{64}'/m,"$expected = '"+digest+"'")
  assert.notEqual(source,testSource,'Bootstrap needs a pinned release SHA-256')
  fs.writeFileSync(launcher,testSource)
  const nativePS=path.join(process.env.WINDIR,'System32/WindowsPowerShell/v1.0/powershell.exe')
  const ps=spawnSync('pwsh.exe',['-NoProfile','-NonInteractive','-Command','exit 0'],{windowsHide:true}).status===0
      ? 'pwsh.exe' : nativePS
  // Exercise the direct EXE path with Windows PowerShell, even on machines
  // where the default policy prevents running an unsigned .ps1.
  const nativeCommand='[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); '+
    '& (Join-Path $env:AG_RECOVERY_QA_ROOT "AntigravityGeminiSwitcher.exe") --status | Out-String; exit $LASTEXITCODE'
  const flags=['-NoProfile','-NonInteractive','-File',launcher]
  function shell(args,state,code=0) {
    return check([...flags,...args],state,code,ps)
  }
  fs.writeFileSync(local,'corrupt')
  shell(['-Status'],'bootstrap_failed',20)
  assert(!fs.existsSync(dir))
  fs.copyFileSync(manager,local)
  const direct=check(['-NoProfile','-NonInteractive','-Command',nativeCommand],'ready',0,nativePS)
  assert.equal(direct.appPath,app)
  const report=shell(['-Status','-AppPath',app],'ready')
  assert.equal(report.appPath,app)
  assert.equal(report.toolVersion,version)
  shell(['-Status','-NoDefer'],'invalid_arguments',64)
  assert(!fs.existsSync(dir))
  shell(['-AppPath','Antigravity.exe'],'invalid_arguments',64)
  shell(['-AppPath',app+'" --install'],'invalid_arguments',64)
  shell(['-AppPath',app,'-NoDefer'],'installed')
  shell([],'already_installed')
  shell(['-Status'],'already_installed')
  run(manager,['--remove'])
  openMock()
  shell(['-NoDefer'],'app_running',11)
  shell([],'waiting_for_exit',10)
  shell(['-CancelPending'],'cancelled')
  fs.writeFileSync(stop,'')
  waitFor(()=>!check(['--status'],'ready').running)
  console.log('PASS PowerShell bootstrap, hash refusal, Unicode, JSON and pending commands')
}

function stub(version, compatible = true) {
  const files = {
    'package.json':JSON.stringify({name:'antigravity', main:'dist/main.js', version}),
    'dist/main.js':'// offline test stub',
    'dist/preload.js':'// empty preload',
    'dist/utils.js':[
      'function createWindow(url, storageManager, options) {',
      '    const isSshWindow = false;',
      '    const hubContents = getHubWebContents(win);',
      '    const skipBootstrapMint = Boolean(options?.partition || options?.navigationPolicy);',
      '    void loadHubWindowUrl(win, url, { skipBootstrapMint });',
      '    return win;', '}'
    ].join('\n'),
    'dist/updater.js':[
      'async function quitAndInstall(isSilent = false) {',
      'const updater = electron_updater_1.autoUpdater;',
      "if (process.platform === 'win32' && updater.installerPath) {",
      compatible ? 'await killLanguageServer();' : 'await changed();',
      '            electron_updater_1.autoUpdater.quitAndInstall(isSilent, true);',
      '            launched = Boolean(updater.quitAndInstallCalled);', '}', '}'
    ].join('\n'),
    'node_modules/electron-updater/out/BaseUpdater.js':
      'this.install(isSilent, isSilent ? isForceRunAfter : this.autoRunAppAfterInstall)',
    'node_modules/electron-updater/out/NsisUpdater.js':
      'if (options.isSilent) args.push("/S"); if (options.isForceRunAfter) args.push("--force-run");'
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

try {
  fs.mkdirSync(path.dirname(resource),{recursive:true})
  const marker=path.join(root,'Mock.cs')
  fs.writeFileSync(marker,[
    'using System.Reflection;',
    '[assembly: AssemblyProduct("Antigravity")]',
    '[assembly: AssemblyFileVersion("2.41.2.0")]',
    'class Program { static void Main(string[] args) {',
    'System.IO.File.WriteAllText(args[0]+".ready","");',
    'for (int i=0;i<600 && !System.IO.File.Exists(args[0]);i++) System.Threading.Thread.Sleep(100);',
    '} }'
  ].join('\n'))
  run(path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),
      ['/nologo','/platform:x64','/target:winexe','/out:'+path.join(install,'Antigravity.exe'),marker])
  const original=stub('2.41.2')
  fs.writeFileSync(resource,original)
  // Never run a mutating production command against an auto-detected target.
  run(production,['--unknown-command'],64)
  check(['--status','--app',app],'ready',0,production)
  check(['--status','--app',app],'ready')
  check(['--install','--app','Antigravity.exe'],'invalid_arguments',64)
  check(['--install','--app',path.join(root,'Antigravity.exe')],'not_found',2)
  check(['--install','--app',app,'--app',app],'invalid_arguments',64)
  check(['--status','--defer'],'invalid_arguments',64)
  assert(!fs.existsSync(dir), 'a status check must be read-only')
  assert.deepEqual(bytes(resource),original)
  testBootstrap()
  assert.deepEqual(bytes(resource),original)
  check(['--install'],'installed')
  const installed=bytes(resource)
  assert.notDeepEqual(installed,original)
  assert(installed.includes(Buffer.from('ag-inline-caption')))
  const helper=path.join(dir,'runtime',sha(bytes(manager)),'GeminiRecovery.exe')
  assert.deepEqual(bytes(helper),bytes(manager))
  fs.unlinkSync(helper)
  assert.equal(check(['--status'],'ready').hasSwitcher,true)
  check(['--install'],'updated')
  assert.deepEqual(bytes(helper),bytes(manager))
  fs.writeFileSync(helper,'corrupted helper')
  check(['--install'],'failed',1)
  assert.equal(bytes(helper).toString(),'corrupted helper')
  assert.deepEqual(bytes(resource),installed)
  fs.copyFileSync(manager,helper)
  const backup=path.join(dir,sha(installed),'before.asar')
  assert.deepEqual(bytes(backup),original)
  assert.equal(check(['--status'],'already_installed').verified,true)
  check(['--install'],'already_installed')
  assert.deepEqual(bytes(resource),installed)
  fs.writeFileSync(backup,stub('2.41.1'))
  check(['--status'],'failed',1)
  check(['--install'],'failed',1)
  run(manager,['--remove'],1)
  assert.deepEqual(bytes(resource),installed)
  fs.writeFileSync(backup,original)
  run(manager,['--remove'])
  assert.deepEqual(bytes(resource),original)
  openMock()
  check(['--install'],'app_running',11)
  check(['--install','--defer'],'waiting_for_exit',10)
  check(['--install','--defer'],'waiting_for_exit',10)
  check(['--status'],'waiting_for_exit',10)
  check(['--cancel-pending'],'cancelled')
  waitFor(()=>JSON.parse(run(manager,['--status'])).status==='ready')
  check(['--cancel-pending'],'no_pending')
  assert.deepEqual(bytes(resource),original)
  check(['--install','--defer'],'waiting_for_exit',10)
  assert.deepEqual(bytes(resource),original)
  fs.writeFileSync(stop,'')
  waitFor(()=>bytes(resource).equals(installed))
  check(['--status'],'already_installed')
  run(manager,['--remove'])
  openMock()
  check(['--install','--defer'],'waiting_for_exit',10)
  const changed=stub('2.41.2',false)
  fs.writeFileSync(resource,changed)
  fs.writeFileSync(stop,'')
  waitFor(()=>fs.readFileSync(path.join(dir,'recovery.log'),'utf8').includes('target_changed'))
  assert.deepEqual(bytes(resource),changed)
  console.log('PASS JSON, paths, running app, defer, cancel, one-shot install and drift protection')
  for(const input of [stub('2.41.1'),stub('2.41.2',false),Buffer.from('invalid')]) {
    fs.writeFileSync(resource,input)
    check(['--status'],'failed',1)
    check(['--install'],'failed',1)
    assert.deepEqual(bytes(resource),input)
  }
  console.log('PASS install, repeat, backup validation, exact restore and incompatible updates')
} finally {
  fs.writeFileSync(stop,'')
  // Only remove this test's own new temporary directory.
  if (path.dirname(root)===tmp && path.basename(root).startsWith('ag-gemini-test-') &&
      fs.realpathSync(root)===root && fs.existsSync(path.join(root,'Mock.cs'))) {
    fs.rmSync(root,{recursive:true,maxRetries:3})
  }
}
