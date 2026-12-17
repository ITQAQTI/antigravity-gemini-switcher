using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

internal static partial class Manager {
    static Version VersionOf(string file){
        var v=FileVersionInfo.GetVersionInfo(file);
        if(!string.Equals(v.ProductName,"Antigravity",StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("无法确认安装包产品。");
        return new Version(v.FileMajorPart,v.FileMinorPart,v.FileBuildPart);
    }
    static bool Consent(){
        using(var output=Console.OpenStandardOutput()){
            var b=Encoding.ASCII.GetBytes("READY\n");output.Write(b,0,b.Length);output.Flush();
        }
        var task=Task.Factory.StartNew(()=>new StreamReader(Console.OpenStandardInput(),Encoding.ASCII).ReadLine());
        return task.Wait(15000)&&task.Result=="INSTALL";
    }
    static Process Installer(string expected,DateTime start){
        Process result=null;
        foreach(var p in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(expected))){
            try{
                if(result==null&&p.StartTime.ToUniversalTime()>=start&&SamePath(p.MainModule.FileName,expected)){
                    // Keep an open handle even if NSIS moves its executable.
                    var unused=p.Handle;
                    result=p;
                }
            }catch{}
            if(p!=result)p.Dispose();
        }
        return result;
    }
    static bool Settle(Process parent,string installer,DateTime started){
        // Only follow this one user-initiated update. No startup registration,
        // repeated service or work on ordinary app exits.
        var sw=Stopwatch.StartNew();
        Process running=null;
        try{
            while(sw.ElapsedMilliseconds<12000){
                running=Installer(installer,started);
                if(running!=null)break;
                Thread.Sleep(70);
            }
            if(running!=null){
                if(!running.WaitForExit(900000)){Log("安装尚未结束，停止恢复。");return false;}
                Log("本次安装进程已结束，退出码 "+running.ExitCode+"。");
            }
            if(!parent.WaitForExit(120000)){Log("旧窗口仍在使用，取消恢复。");return false;}
            // A very fast update can complete before process enumeration.
            // Exclude a still-running installer or another app instance.
            for(int i=0;i<40;i++){
                if(!Running()&&File.Exists(AppExe)&&File.Exists(Live)){
                    using(var again=Installer(installer,started)){
                        if(again==null)return true;
                    }
                }
                Thread.Sleep(250);
            }
            Log("应用仍在使用或安装未完成，未修改资源。");return false;
        }finally{if(running!=null)running.Dispose();}
    }
    static void Restore(Archive previous,Version expected){
        if(VersionOf(AppExe)!=expected){Log("未检测到目标版本，保留现有文件。");return;}
        var incoming=ReadTarget();
        if(new Version(incoming.Version)!=expected)throw new InvalidDataException("应用与资源版本不匹配。");
        if(incoming.Present){Log("新版本已包含 Gemini 侧栏，未重复写入。");return;}
        Thread.Sleep(450);
        if(Running()||VersionOf(AppExe)!=expected||Archive.Load(Live).Fingerprint!=incoming.Fingerprint)
            throw new IOException("更新文件仍在变化，已停止恢复。");
        // Save the exact incoming version before attempting any changes.
        SaveNew(Path.Combine(BaseDir,"updates",incoming.Fingerprint,"original.asar"),incoming.Bytes);
        var clean=Addons(previous,incoming);
        Archive prepared;
        try{prepared=Prepare(clean);}
        catch{
            if(clean==incoming)throw;
            Log("插件版本不兼容，改为仅恢复 Gemini。");
            prepared=Prepare(incoming);
        }
        ReplaceArchive(incoming,prepared);
        Log("恢复成功 "+previous.Version+" → "+incoming.Version+"，已校验新版侧栏与更新入口。");
    }
    static int AfterUpdate(int parentId){
        var pending=Path.Combine(Local,"antigravity-updater","pending","Antigravity-x64.exe");
        if(!SamePath(Self,Helper)||!File.Exists(pending))return 2;
        using(var parent=Process.GetProcessById(parentId)){
            if(parent.SessionId!=Process.GetCurrentProcess().SessionId)return 2;
#if !QA
            SetTarget(parent.MainModule.FileName);
#endif
            if(!SamePath(parent.MainModule.FileName,ExpectedParent))return 2;
            var old=ReadTarget();
            if(!Current(old)||!IsBound(old))return 2;
            var incoming=VersionOf(pending);
            if(incoming<=new Version(old.Version)||VersionOf(AppExe)!=new Version(old.Version))return 2;
            bool owns=false;
            using(var gate=new Mutex(false,@"Local\Antigravity-Gemini-Update-"+Archive.Hash(Encoding.UTF8.GetBytes(Live.ToUpperInvariant())).Substring(0,18))){
                try{
                    try{owns=gate.WaitOne(0);}catch(AbandonedMutexException){owns=true;}
                    if(!owns)return 3;
                    var started=DateTime.UtcNow.AddSeconds(-1);
                    if(!Consent())return 4;
                    Log("收到应用内重启更新 "+old.Version+" → "+incoming+"。");
                    if(!Settle(parent,pending,started))return 5;
                    int rc=0;
                    try{Restore(old,incoming);}
                    catch(Exception error){Log("保留官方更新。恢复跳过 "+error.Message);rc=6;}
                    // The normal installer was asked to leave relaunching to us.
                    // Even a version whose integration changed must still start.
                    if(File.Exists(AppExe)&&File.Exists(Live)&&!Running()){
                        ValidateFiles();
                        VersionOf(AppExe);
                        // Our standard streams are the old Electron process's one-shot
                        // update handshake. A direct .NET Framework launch can pass
                        // those closed pipes to the next app, breaking console.info.
                        // Open the verified GUI executable through the Windows shell.
                        var start=new ProcessStartInfo(AppExe,"--updated"){WorkingDirectory=AppDir,UseShellExecute=true};
                        using(var p=Process.Start(start)){
                            if(p==null)throw new IOException("未能确认 Antigravity 是否已重新启动。");
                            Log("已请求 Windows 重新启动 Antigravity。");
                        }
                    }
                    return rc;
                }finally{if(owns)gate.ReleaseMutex();}
            }
        }
    }
}
