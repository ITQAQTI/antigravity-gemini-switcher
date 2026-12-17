'use strict';
// Called only by the interactive Windows branch of the host's quitAndInstall.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const helperDigest='__RECOVERY_SHA256__';
function same(a,b){return path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase()}
exports.prepare=async function prepare(updater){
  if(process.platform!=='win32'||!process.env.LOCALAPPDATA||!updater?.installerPath||
     updater.quitAndInstallCalled||updater.downloadedUpdateHelper?.packageFile||
     updater.downloadedUpdateHelper?.downloadedFileInfo?.isAdminRightsRequired!==false)return null;
  const local=process.env.LOCALAPPDATA;
  const pending=path.join(local,'antigravity-updater','pending','Antigravity-x64.exe');
  if(!same(updater.installerPath,pending)||!fs.statSync(pending).isFile())return null;
  const dir=path.join(local,'AntigravityInlineGemini','runtime',helperDigest);
  const file=path.join(dir,'GeminiRecovery.exe');
  if(!fs.existsSync(file)||fs.statSync(file).size>2*1024*1024||
     crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==helperDigest)return null;
  // If the companion is missing or cannot start, leave the official updater
  // in charge of relaunching the app. Nothing runs on a normal launch/quit.
  return new Promise(resolve=>{
    const worker=spawn(file,['--after-update',String(process.pid)],{
      cwd:dir,shell:false,detached:true,windowsHide:true,stdio:['pipe','pipe','ignore']
    });
    let done=false,read='';
    const timeout=setTimeout(()=>finish(null),6500);
    const finish=value=>{
      if(done)return;
      done=true;clearTimeout(timeout);
      if(!value)handoff(false);
      resolve(value);
    };
    function handoff(installing){
      try{worker.stdin.end(installing?'INSTALL\n':'CANCEL\n')}catch{}
      worker.stdout.destroy();worker.unref();
    }
    worker.on('error',()=>finish(null));
    worker.stdin.on('error',()=>finish(null));
    worker.stdout.on('error',()=>finish(null));
    worker.once('exit',()=>finish(null));
    worker.stdout.setEncoding('utf8');
    worker.stdout.on('data',s=>{
      read+=s;
      if(read.includes('\n')||read.length>32)finish(read.trim()==='READY'?handoff:null);
    });
  });
};
