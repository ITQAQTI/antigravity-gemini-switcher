using System;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

internal static partial class Manager {
    static readonly Version ToolVersion=Assembly.GetExecutingAssembly().GetName().Version;

    static int Report(string status,int code,string message,Archive state=null,Entry entry=null,string[] candidates=null){
        var record=new{
            status,exitCode=code,toolVersion=ToolVersion.ToString(3),
            appPath=state==null?null:AppExe,appVersion=state==null?null:state.Version,
            running=state!=null&&Running(),clientModified=false,
            legacy=state!=null&&state.Present,hasSwitcher=entry!=null||state!=null&&state.Present,
            verified=entry!=null&&entry.Current&&code==0,
            preload=entry!=null&&entry.Preload,
            shortcut=entry==null?null:Link,launcher=entry==null?null:entry.PathName,
            message,candidates
        };
        byte[] json=Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(record)+"\n");
        using(var output=Console.OpenStandardOutput()){output.Write(json,0,json.Length);output.Flush();}
        return code;
    }
    static int AgentCommand(string[] args){
        string action=args[0],target=null;
        bool? preload=null;
        Archive state=null;
        try{
            for(int i=1;i<args.Length;i++){
                if(args[i]=="--app"&&target==null&&i+1<args.Length&&LocalAppPath(args[i+1]))target=args[++i];
                else if(action=="--install"&&args[i]=="--defer")continue; // 2.x clients
                else if(action=="--install"&&preload==null&&(args[i]=="--preload"||args[i]=="--no-preload"))
                    preload=args[i]=="--preload";
                else return Report("invalid_arguments",64,"参数无效，请使用本地 Antigravity.exe 完整路径。");
            }
            var paths=target==null?Discover():new string[]{target};
            if(paths.Length>1)return Report("multiple_installations",3,"请选择要集成的客户端。",null,null,paths);
            if(paths.Length==0)return Report("not_found",2,"未找到 Antigravity 桌面版，请指定安装路径。");
            try{Choose(paths[0]);}
            catch(FileNotFoundException){return Report("not_found",2,"未找到客户端或资源包。");}
            catch(DirectoryNotFoundException){return Report("not_found",2,"未找到安装目录。");}
            using(var gate=new Mutex(false,@"Local\Antigravity-Gemini-Setup")){
                if(!EnterGate(gate))return Report("busy",12,"管理工具正在运行。");
                try{
                    if(action=="--uninstall"){
                        Uninstall();
                        return Report("removed",0,"已移除独立入口，客户端和登录数据保持原样。");
                    }
                    state=ReadTarget();
                    var entry=Inspect();
                    bool warm=preload??(entry==null||entry.Preload);
                    if(entry!=null&&entry.Current&&entry.Preload==warm)
                        return Report("already_installed",0,"已核对独立启动器和组件。请从开始菜单打开 Antigravity + Gemini。",state,entry);
                    if(action=="--status")return Report("ready",0,"可以安装或更新独立启动器。",state,entry);
                    Install(state,warm);
                    var result=Inspect();
                    if(result==null||!result.Current||result.Preload!=warm)
                        throw new IOException("未能验证开始菜单入口。");
                    return Report(entry==null?"installed":"updated",0,
                        "请保存工作并正常退出已打开的客户端，然后从开始菜单打开 Antigravity + Gemini。",state,result);
                }finally{gate.ReleaseMutex();}
            }
        }catch(Exception error){return Report("failed",1,error.Message,state);}
    }
}
