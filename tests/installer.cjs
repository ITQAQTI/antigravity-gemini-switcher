'use strict'
// Offline, synthetic ASAR. Nothing from an installed application is read.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {spawnSync} = require('node:child_process')
const assert = require('node:assert/strict')
const sha = data => require('node:crypto').createHash('sha256').update(data).digest('hex')
const manager = path.resolve(__dirname, '../dist/Manager-test.exe')
const production = path.resolve(__dirname, '../dist/AntigravityGeminiSwitcher.exe')
assert.equal(process.platform, 'win32')
assert(fs.existsSync(manager) && fs.existsSync(production), 'Run build.ps1 and build.ps1 -TestBuild first')
const tmp = fs.realpathSync(os.tmpdir())
const root = fs.mkdtempSync(path.join(tmp, 'ag-gemini-test-'))
const install = path.join(root, 'install')
const resource = path.join(install, 'resources', 'app.asar')
const dir = path.join(root, 'local', 'AntigravityInlineGemini')
const env = {...process.env, AG_RECOVERY_QA_ROOT:root}
const bytes = filename => fs.readFileSync(filename)
function run(exe, args, status = 0) {
  const r = spawnSync(exe, args, {env, windowsHide:true, timeout:30000, encoding:'utf8'})
  if (r.error) throw r.error
  assert.equal(r.status, status, r.stderr || r.stdout || 'Unexpected exit code')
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
    'class Program { static int Main() { return 0; } }'
  ].join('\n'))
  run(path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),
      ['/nologo','/platform:x64','/target:winexe','/out:'+path.join(install,'Antigravity.exe'),marker])
  const original=stub('2.41.2')
  fs.writeFileSync(resource,original)
  run(production,['--install'],64)
  assert.deepEqual(bytes(resource),original)
  run(manager,['--install'])
  const installed=bytes(resource)
  assert.notDeepEqual(installed,original)
  assert(installed.includes(Buffer.from('ag-inline-caption')))
  const helper=path.join(dir,'runtime',sha(bytes(manager)),'GeminiRecovery.exe')
  assert.deepEqual(bytes(helper),bytes(manager))
  const backup=path.join(dir,sha(installed),'before.asar')
  assert.deepEqual(bytes(backup),original)
  run(manager,['--install'])
  assert.deepEqual(bytes(resource),installed)
  fs.writeFileSync(backup,stub('2.41.1'))
  run(manager,['--remove'],1)
  assert.deepEqual(bytes(resource),installed)
  fs.writeFileSync(backup,original)
  run(manager,['--remove'])
  assert.deepEqual(bytes(resource),original)
  for(const input of [stub('2.41.1'),stub('2.41.2',false),Buffer.from('invalid')]) {
    fs.writeFileSync(resource,input)
    run(manager,['--install'],1)
    assert.deepEqual(bytes(resource),input)
  }
  console.log('PASS install, repeat, backup validation, exact restore and incompatible updates')
} finally {
  // Only remove this test's own new temporary directory.
  if (path.dirname(root)===tmp && path.basename(root).startsWith('ag-gemini-test-') &&
      fs.realpathSync(root)===root && fs.existsSync(path.join(root,'Mock.cs'))) {
    fs.rmSync(root,{recursive:true,maxRetries:3})
  }
}
