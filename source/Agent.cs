using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

internal static partial class Manager {
    static readonly Version ToolVersion = Assembly.GetExecutingAssembly().GetName().Version;

    static int Report(string status, int code, string message, Archive state=null, string[] candidates=null) {
        var record = new {
            status, exitCode=code, toolVersion=ToolVersion.ToString(3),
            appPath=state==null ? null : AppExe, appVersion=state==null ? null : state.Version,
            running=state!=null && Running(), hasSwitcher=state!=null && state.Present,
            verified=status=="installed" || status=="updated" || status=="already_installed",
            message, candidates
        };
        byte[] json = Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(record)+"\n");
        using (var output=Console.OpenStandardOutput()) {
            output.Write(json,0,json.Length);
            output.Flush();
        }
        return code;
    }

    static bool HelperValid() {
        if (!File.Exists(Helper)) return false;
        if (new FileInfo(Helper).Length>2097152 || Archive.Hash(File.ReadAllBytes(Helper))!=ToolHash)
            throw new InvalidDataException("恢复程序校验未通过，保留原文件。");
        return true;
    }

    static void CheckUpgrade(Archive state) {
        if (!state.Recovery) {
            if (state.Fingerprint!=Archive.Previous) throw new InvalidDataException("请先用原管理工具移除旧版按钮。");
            return;
        }
        var match=Regex.Match(state.Text("dist/ag-inline/restart.js"),@"helperDigest='([0-9a-f]{64})'");
        if (!match.Success) throw new InvalidDataException("无法确认原恢复程序。");
        var hash=match.Groups[1].Value;
        var file=Path.Combine(BaseDir,"runtime",hash,"GeminiRecovery.exe");
        if (!File.Exists(file) || new FileInfo(file).Length>2097152 || Archive.Hash(File.ReadAllBytes(file))!=hash)
            throw new InvalidDataException("缺少已验证的原恢复程序。请用原管理工具检查安装。");
        var v=FileVersionInfo.GetVersionInfo(file);
        if (new Version(v.FileMajorPart,v.FileMinorPart,v.FileBuildPart,v.FilePrivatePart)>ToolVersion)
            throw new InvalidDataException("已装有更新的版本，请使用最新的安装脚本。");
    }

    // Rebuild the expected bytes in memory, including on a read-only check.
    // A stray marker in an archive or a missing backup does not count as success.
    static string Plan(Archive state) {
        if (state.Present && !Current(state)) CheckUpgrade(state);
        var clean=state.Present ? Original(state) : state;
        var expected=clean.Integrate(ToolHash).Fingerprint;
        if (Current(state) && expected!=state.Fingerprint)
            throw new InvalidDataException("已安装的应用资源与备份不符，保留原文件。");
        return expected;
    }

    static Archive CommitInstall(Archive state, string expected) {
        Install(state);
        var result=ReadTarget();
        if (result.Fingerprint!=expected || !Current(result) || !IsBound(result) || !HelperValid())
            throw new InvalidDataException("安装结果校验失败。请检查应用和恢复程序。");
        Original(result);
        return result;
    }

    static string GateName {
        get {return @"Local\Antigravity-Gemini-Update-"+Archive.Hash(Encoding.UTF8.GetBytes(Live.ToUpperInvariant())).Substring(0,18);}
    }
    static bool EnterGate(Mutex gate) {
        try { return gate.WaitOne(0); }
        catch (AbandonedMutexException) { return true; }
    }

    static int AgentCommand(string[] args) {
        string action=args[0], target=null;
        bool defer=false;
        Archive state=null;
        try {
            for (int i=1;i<args.Length;i++) {
                if (args[i]=="--app" && target==null && i+1<args.Length && LocalAppPath(args[i+1])) target=args[++i];
                else if (args[i]=="--defer" && action=="--install" && !defer) defer=true;
                else return Report("invalid_arguments",64,"参数无效。请使用本地 Antigravity.exe 的完整路径。");
            }
            var paths=target==null ? Discover() : new string[]{target};
            if (paths.Length>1) return Report("multiple_installations",3,"请选择唯一的安装路径。",null,paths);
            if (paths.Length==0) return Report("not_found",2,"未找到 Antigravity 桌面版，请指定安装路径。");
            try { Choose(paths[0]); }
            catch (FileNotFoundException) { return Report("not_found",2,"未找到客户端或资源包。"); }
            catch (DirectoryNotFoundException) { return Report("not_found",2,"未找到安装目录。"); }
            if (action=="--cancel-pending") {
                if (CancelPending()) return Report("cancelled",0,"已取消等待。");
                return Report("no_pending",0,"当前没有等待中的安装。");
            }
            using (var gate=new Mutex(false,GateName)) {
                if (!EnterGate(gate)) return Report("busy",12,"正在安装或更新，请稍后检查。");
                try {
                    state=ReadTarget();
                    string expected=Plan(state);
                    if (HelperValid() && Current(state) && IsBound(state))
                        return Report("already_installed",0,"已核对安装、备份和恢复程序。",state);
                    if (Pending()) return Waiting(state);
                    if (action=="--status")
                        return Report("ready",0,"检查通过，尚未安装或需要更新。",state);
                    if (Running() && !Current(state)) {
                        if (!defer) return Report("app_running",11,"请保存工作并正常退出客户端。",state);
                        StartPending(state);
                        return Waiting(state);
                    }
                    bool updating=state.Present;
                    state=CommitInstall(state,expected);
                    return Report(updating?"updated":"installed",0,"已安装并校验。请用原快捷方式打开 Antigravity。",state);
                } finally { gate.ReleaseMutex(); }
            }
        } catch (Exception error) {
            return Report("failed",1,error.Message,state);
        }
    }
}
