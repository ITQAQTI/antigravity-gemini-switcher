using System;
using System.IO;
using System.Text;
using System.Reflection;
using System.Windows.Forms;
using System.Diagnostics;

[assembly: AssemblyTitle("Antigravity 内嵌 Gemini 管理")]
[assembly: AssemblyVersion("3.0.0.0")]
[assembly: AssemblyFileVersion("3.0.0.0")]

internal static partial class Manager {
    static readonly string BaseDir, Self, ToolHash;
    static Manager(){
        BaseDir=Path.Combine(Local,"AntigravityGeminiSwitcher");
        Self=Assembly.GetExecutingAssembly().Location;
        ToolHash=Archive.Hash(File.ReadAllBytes(Self));
    }
    static bool SamePath(string a,string b){return String.Equals(Path.GetFullPath(a),Path.GetFullPath(b),StringComparison.OrdinalIgnoreCase);}
    static void SaveNew(string path,byte[] bytes){
        EnsureSafe(path);
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        if(File.Exists(path)){
            if(Archive.Hash(File.ReadAllBytes(path))!=Archive.Hash(bytes))throw new IOException("安装目录有不同内容的文件，已保留原文件。");
            return;
        }
        string t=Path.Combine(Path.GetDirectoryName(path),".ag-"+Guid.NewGuid().ToString("N")+".tmp");
        try {
            using(var f=new FileStream(t,FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(bytes,0,bytes.Length);f.Flush(true);}
            if(Archive.Hash(File.ReadAllBytes(t))!=Archive.Hash(bytes))throw new IOException("写入校验失败。");
            File.Move(t,path);
        }finally{if(File.Exists(t))File.Delete(t);}
    }
    static bool Running(){
        bool active=false;
        foreach(var p in Process.GetProcessesByName("Antigravity")){
            using(p)try{if(SamePath(p.MainModule.FileName,AppExe))active=true;}
            catch(InvalidOperationException){}catch{if(!p.HasExited)active=true;}
        }
        return active;
    }
    [STAThread] public static int Main(string[] args){
        if(args.Length>0 && args[0]!="--open") {
            if(args[0]=="--install"||args[0]=="--status"||args[0]=="--uninstall")return AgentCommand(args);
            return 64;
        }
        try {
            if(args.Length>0) {
                if((args.Length!=3&&(args.Length!=4||args[3]!="--no-preload"))||args[1]!="--app")return 64;
                Choose(args[2]);
                return Launch(args.Length==3);
            }
#if QA
            return 64;
#else
            Application.EnableVisualStyles();
            if(SelectTarget())Show();
            return 0;
#endif
        } catch(Exception error) {
#if QA
            Console.OutputEncoding=new UTF8Encoding(false);Console.Error.WriteLine(error.Message);
#else
            MessageBox.Show(error.Message,"Antigravity + Gemini",MessageBoxButtons.OK,MessageBoxIcon.Warning);
#endif
            return 1;
        }
    }
}
