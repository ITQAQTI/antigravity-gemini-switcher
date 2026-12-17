using System;
using System.IO;
using System.Text;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;

internal static partial class Manager {
    const string DisplayName="Antigravity + Gemini";
    const string Owner="Antigravity Gemini Switcher";
    static readonly string[] Assets={
        "companion.js","relaunch.js","hub.js","inline.js","surfaces.js","gemini.js","usage.js","pet.js","palette.js"
    };
    static string Key {get{return Archive.Hash(Encoding.UTF8.GetBytes(AppExe.ToUpperInvariant())).Substring(0,16);}}
    static string Location {get{return Path.Combine(BaseDir,Key);}}
    static string Runtime {get{return Path.Combine(Location,ToolHash.Substring(0,20));}}
    static string Launcher {get{return Path.Combine(Runtime,"Switcher.exe");}}
    static string Link {get{return Path.Combine(Programs,DisplayName+".lnk");}}
    static string Arguments(bool preload){return "--open --app \""+AppExe+"\""+(preload?"":" --no-preload");}

    static void EnsureSafe(string path){
        path=Path.GetFullPath(path);
        if(path.StartsWith(@"\\")||new DriveInfo(Path.GetPathRoot(path)).DriveType==DriveType.Network)
            throw new IOException("仅支持本地目录。");
        for(string p=path;!String.IsNullOrEmpty(p);p=Path.GetDirectoryName(p)){
            try{
                if((File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)throw new IOException("安装路径包含链接，已停止。");
            }catch(FileNotFoundException){}catch(DirectoryNotFoundException){}
        }
        if(path.StartsWith(AppDir.TrimEnd('\\')+@"\",StringComparison.OrdinalIgnoreCase))
            throw new IOException("安装器不能向客户端目录写入。");
    }
    static byte[] Asset(string name){
        using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using(var b=new MemoryStream()){
            if(s==null)throw new InvalidDataException("安装包缺少组件。");
            s.CopyTo(b);
            return b.ToArray();
        }
    }
    static void VerifyRuntime(){
        foreach(var name in Assets){
            string path=Path.Combine(Runtime,name);
            EnsureSafe(path);
            var bytes=Asset(name);
            if(new FileInfo(path).Length!=bytes.Length || Archive.Hash(File.ReadAllBytes(path))!=Archive.Hash(bytes))
                throw new InvalidDataException("组件校验失败 "+name+"。保留原文件。");
        }
    }

    sealed class Entry {
        public string PathName;
        public bool Preload;
        public bool Current {get{return SamePath(PathName,Launcher);}}
    }
    static Entry Shortcut(string path,bool write,bool preload){
        EnsureSafe(path);
        if(!write&&!File.Exists(path))return null;
        if(write)Directory.CreateDirectory(Programs);
        dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        dynamic item=null;
        try{
            item=shell.CreateShortcut(path);
            if(write){
                item.TargetPath=Launcher;
                item.WorkingDirectory=Runtime;
                item.IconLocation=AppExe+",0";
                item.Description=Owner;
                item.Arguments=Arguments(preload);
                item.Save();
                return null;
            }
            string target=item.TargetPath,args=item.Arguments;
            string folder=Path.GetDirectoryName(target);
            if(item.Description!=Owner||String.IsNullOrEmpty(folder)||
                !String.Equals(Path.GetFileName(target),"Switcher.exe",StringComparison.OrdinalIgnoreCase)||
                !Regex.IsMatch(Path.GetFileName(folder),"^[a-f0-9]{20}$")||
                !SamePath(Path.GetDirectoryName(folder),Location)||
                (args!=Arguments(true)&&args!=Arguments(false)))
                throw new IOException("已有同名快捷方式，已保留。请核对所选客户端路径。");
            EnsureSafe(target);
            if(!File.Exists(target)||new FileInfo(target).Length>2097152 ||
               Archive.Hash(File.ReadAllBytes(target)).Substring(0,20)!=Path.GetFileName(folder))
                throw new InvalidDataException("启动器校验未通过。请检查开始菜单入口。");
            var entry=new Entry{PathName=target,Preload=args==Arguments(true)};
            if(entry.Current)VerifyRuntime();
            return entry;
        }finally{
            if(item!=null)Marshal.FinalReleaseComObject(item);
            Marshal.FinalReleaseComObject(shell);
        }
    }
    static Entry Inspect(){return Shortcut(Link,false,false);}
    static void Install(Archive state,bool preload){
        EnsureSafe(Launcher);
        var before=Inspect();
        if(before!=null&&!before.Current){
            var old=System.Diagnostics.FileVersionInfo.GetVersionInfo(before.PathName);
            if(new Version(old.FileMajorPart,old.FileMinorPart,old.FileBuildPart,old.FilePrivatePart)>ToolVersion)
                throw new IOException("已安装更高版本。请使用最新管理工具。");
        }
        SaveNew(Launcher,File.ReadAllBytes(Self));
        foreach(string name in Assets)SaveNew(Path.Combine(Runtime,name),Asset(name));
        VerifyRuntime();
        string tmp=Path.Combine(Programs,"ag-gemini-"+Guid.NewGuid().ToString("N")+".lnk");
        try{
            Shortcut(tmp,true,preload);
            var check=Shortcut(tmp,false,false);
            if(check==null||!check.Current||check.Preload!=preload)throw new IOException("快捷方式校验失败。");
            if(ReadTarget().Fingerprint!=state.Fingerprint)throw new IOException("客户端正在更新，请稍后再试。");
            if(before==null)File.Move(tmp,Link);
            else{
                var prior=Inspect();
                if(prior==null||prior.PathName!=before.PathName||prior.Preload!=before.Preload)
                    throw new IOException("开始菜单入口已变化，请重试。");
                File.Replace(tmp,Link,null);
            }
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    static void Uninstall(){
        var entry=Inspect();
        if(entry==null)return;
        if(!entry.Current)throw new IOException("请使用已安装版本的管理工具移除。");
        if(SamePath(Launcher,Self))throw new IOException("请用下载包中的管理工具移除。");
        using(var gate=new Mutex(false,LaunchMutex)){
            if(!EnterGate(gate))throw new IOException("请先保存工作并退出增强版。");
            try{
                VerifyRuntime();
                File.Delete(Link);
                foreach(string name in Assets)File.Delete(Path.Combine(Runtime,name));
                File.Delete(Launcher);
                // Never recursively remove a path that may contain user data.
                if(Directory.GetFileSystemEntries(Runtime).Length==0)Directory.Delete(Runtime,false);
            }finally{gate.ReleaseMutex();}
        }
    }
    static string LaunchMutex {get{return @"Local\Antigravity-Switcher-Open-"+Key;}}
    static bool EnterGate(Mutex gate){
        try{return gate.WaitOne(0);}catch(AbandonedMutexException){return true;}
    }
}
