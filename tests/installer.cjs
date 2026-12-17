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

function bootstrap() {
  const script=path.join(root,'install.ps1')
  const local=path.join(root,'AntigravityGeminiSwitcher.exe')
  const source=fs.readFileSync(path.resolve(__dirname,'../install.ps1'),'utf8')
  const altered=source.replace(/^\$expected = '[a-f0-9]{64}'/m,"$expected = '"+sha(bytes(manager))+"'")
  assert.notEqual(source,altered)
  fs.writeFileSync(script,altered)
  const winPS=path.join(process.env.WINDIR,'System32/WindowsPowerShell/v1.0/powershell.exe')
  const ps=spawnSync('pwsh.exe',['-NoProfile','-NonInteractive','-Command','exit 0'],{windowsHide:true}).status===0?'pwsh.exe':winPS
  const flags=['-NoProfile','-NonInteractive','-File',script]
  const shell=(args,state,code=0)=>check([...flags,...args],state,code,ps)
  fs.writeFileSync(local,'damaged')
  shell(['-Status'],'bootstrap_failed',20)
  fs.copyFileSync(manager,local)
  const direct=check(['-NoProfile','-NonInteractive','-Command',
    '[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); '+
    '& (Join-Path $env:AG_RECOVERY_QA_ROOT "AntigravityGeminiSwitcher.exe") --status | Out-String; exit $LASTEXITCODE'],
    'ready',0,winPS)
  assert.equal(direct.appPath,app)
  const info=shell(['-Status','-AppPath',app],'ready')
  assert(!fs.existsSync(path.join(root,'local')))
  assert.equal(info.toolVersion,'3.0.0')
  assert.equal(info.appPath,app)
  shell(['-AppPath',app+'" --install'],'invalid_arguments',64)
  shell(['-Status','-NoPreload'],'invalid_arguments',64)
  shell(['-Uninstall','-Preload'],'invalid_arguments',64)
  shell(['-Preload','-NoPreload'],'invalid_arguments',64)
  assert.equal(shell(['-NoPreload'],'installed').preload,false)
  assert.equal(shell([],'already_installed').preload,false)
  assert.equal(shell(['-Preload'],'updated').preload,true)
  assert(shell(['-Status'],'already_installed').verified)
  shell(['-Uninstall'],'removed')
  console.log('PASS PowerShell install, digest check, preferences, Unicode path, status and removal')
}

const stub=require('./archive.cjs')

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
  check(['--status','--app',path.join(root,'missing','Antigravity.exe')],'not_found',2,production)
  check(['--status','--app',app],'ready')
  check(['--install','--app','Antigravity.exe'],'invalid_arguments',64)
  check(['--install','--app',path.join(root,'Antigravity.exe')],'not_found',2)
  check(['--install','--app',app,'--app',app],'invalid_arguments',64)
  check(['--status','--defer'],'invalid_arguments',64)
  assert(!fs.existsSync(path.join(root,'local')) && !fs.existsSync(path.join(root,'programs')), 'a status check must be read-only')
  assert.deepEqual(bytes(resource),original)
  const checksum=sha(original)
  const checkHost=()=>{
    assert.equal(sha(bytes(resource)),checksum,'client archive must stay untouched')
    assert.deepEqual(fs.readdirSync(path.dirname(resource)),['app.asar'])
    assert.deepEqual(fs.readdirSync(install).sort(),['Antigravity.exe','resources'])
  }
  bootstrap()
  openMock()
  const first=check(['--install','--defer'],'installed')
  assert(first.running && first.verified && first.preload)
  assert.equal(first.clientModified,false)
  assert(fs.existsSync(first.shortcut))
  assert(first.shortcut.startsWith(root+path.sep))
  assert(fs.existsSync(first.launcher))
  assert.deepEqual(bytes(first.launcher),bytes(manager))
  assert(!fs.existsSync(dir),'must not create old recovery files')
  checkHost()
  check(['--install'],'already_installed')
  check(['--status'],'already_installed')
  assert.equal(check(['--install','--no-preload'],'updated').preload,false)
  assert.equal(check(['--status'],'already_installed').preload,false)
  checkHost()
  fs.writeFileSync(stop,'')
  waitFor(()=>!check(['--status'],'already_installed').running)
  const script=path.join(path.dirname(first.launcher),'hub.js')
  const intact=bytes(script)
  fs.writeFileSync(script,'bad digest')
  check(['--status'],'failed',1)
  check(['--install'],'failed',1)
  assert.equal(bytes(script).toString(),'bad digest')
  fs.writeFileSync(script,intact)
  check(['--uninstall'],'removed')
  check(['--status'],'ready')
  assert(!fs.existsSync(first.shortcut))
  assert(!fs.existsSync(first.launcher))
  fs.writeFileSync(first.shortcut,'unrelated')
  check(['--install'],'failed',1)
  assert.equal(bytes(first.shortcut).toString(),'unrelated')
  fs.unlinkSync(first.shortcut)
  checkHost()
  console.log('PASS read-only client, running install, genuine shortcut, preference, digest refusal and remove')
  for(const input of [stub('2.41.1'),stub('2.41.2',{'dist/utils.js':'// changed API'}),
                     stub('2.41.2',{'package.json':JSON.stringify({name:'antigravity',version:'2.41.2',main:'dist/main.js',type:'module'})}),
                     stub('2.41.2',{'dist/ag-inline/inline.js':'// unknown legacy'}),
                     Buffer.from('invalid')]) {
    fs.writeFileSync(resource,input)
    check(['--status'],'failed',1)
    check(['--install'],'failed',1)
    assert.deepEqual(bytes(resource),input)
  }
  console.log('PASS incompatible package or unrecognized integration left unchanged')
} finally {
  fs.writeFileSync(stop,'')
  // Only remove this test's own new temporary directory.
  if (path.dirname(root)===tmp && path.basename(root).startsWith('ag-gemini-test-') &&
      fs.realpathSync(root)===root && fs.existsSync(path.join(root,'Mock.cs'))) {
    fs.rmSync(root,{recursive:true,maxRetries:3})
  }
}
