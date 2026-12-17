using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Reflection;
using System.Windows.Forms;
using System.Drawing;
using System.Diagnostics;
using System.Collections.Generic;
using System.Threading;

[assembly: AssemblyTitle("Antigravity 内嵌 Gemini 管理")]
[assembly: AssemblyVersion("2.7.0.0")]
[assembly: AssemblyFileVersion("2.7.0.0")]

internal static partial class Manager {
    static readonly string BaseDir, Self, ToolHash, Helper, LogFile;
    static Manager(){
        // Target.cs supplies Local. Initialize dependent paths only after all
        // partial class field initializers have run, regardless of file order.
        BaseDir=Path.Combine(Local,"AntigravityInlineGemini");
        Self=Assembly.GetExecutingAssembly().Location;
        ToolHash=Archive.Hash(File.ReadAllBytes(Self));
        Helper=Path.Combine(BaseDir,"runtime",ToolHash,"GeminiRecovery.exe");
        LogFile=Path.Combine(BaseDir,"recovery.log");
    }
    static bool SamePath(string a,string b){return String.Equals(Path.GetFullPath(a),Path.GetFullPath(b),StringComparison.OrdinalIgnoreCase);}
    static void Log(string text){
        try{
            Directory.CreateDirectory(BaseDir);
            if(File.Exists(LogFile)&&new FileInfo(LogFile).Length>262144)File.WriteAllText(LogFile,"",Encoding.UTF8);
            File.AppendAllText(LogFile,DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")+"  "+text+Environment.NewLine,Encoding.UTF8);
        }catch{}
    }
    static void SaveNew(string path,byte[] bytes){
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        if(File.Exists(path)){
            if(Archive.Hash(File.ReadAllBytes(path))!=Archive.Hash(bytes))throw new IOException("同名备份不匹配，已保留原文件。");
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
    static Archive Original(Archive a){
        string folder=Path.Combine(BaseDir,a.Fingerprint);
        string backup=Path.Combine(folder,"before.asar"),check=Path.Combine(folder,"before.sha256"),expected;
        if((a.Fingerprint==Archive.Installed||a.Fingerprint==Archive.MouseFix)&&!File.Exists(check)){
            expected=Archive.Original;
            backup=Path.Combine(BaseDir,"2.40.0-DF6EB71F","before.asar");
            if(!File.Exists(backup))backup=Live+".before-inline-DF6EB71F";
        }else{
            if(!File.Exists(check))throw new Exception("没有找到匹配的同版本备份。保留现有资源。");
            expected=File.ReadAllText(check).Trim();
        }
        var b=Archive.Load(backup);
        if(b.Fingerprint!=expected||b.Version!=a.Version||b.Present)throw new Exception("安装备份的版本或校验值不匹配。");
        return b;
    }
    static void ReplaceArchive(Archive original,Archive next){
        ValidateFiles();
        if(VersionOf(AppExe)!=new Version(original.Version))throw new IOException("安装目录中的版本已变化，操作已停止。");
        if(Running())throw new Exception("请先保存工作并退出 Antigravity。");
        if(original.Version!=next.Version)throw new Exception("不能用其他版本的资源替换当前应用。");
        if(original.Fingerprint==next.Fingerprint)return;
        if((File.GetAttributes(Live)&FileAttributes.ReparsePoint)!=0)throw new Exception("不支持链接的应用资源。");
        string temp=Live+".gemini-"+Guid.NewGuid().ToString("N");
        string rollback=temp+".prev";
        try{
            SaveNew(temp,next.Bytes);
            if(Running()||Archive.Load(Live).Fingerprint!=original.Fingerprint)throw new IOException("应用状态已改变。已停止写入。");
            File.Replace(temp,Live,rollback);
            try{
                if(Archive.Load(rollback).Fingerprint!=original.Fingerprint||Archive.Load(Live).Fingerprint!=next.Fingerprint)
                    throw new IOException("写入后的文件校验失败。");
            }catch{
                if(File.Exists(rollback)&&!Running())File.Replace(rollback,Live,null);
                throw;
            }
            try{File.Delete(rollback);}catch{}
        }finally{if(File.Exists(temp))File.Delete(temp);}
    }
    static Archive Prepare(Archive clean){
        var updated=clean.Integrate(ToolHash);
        var folder=Path.Combine(BaseDir,updated.Fingerprint);
        SaveNew(Path.Combine(folder,"before.asar"),clean.Bytes);
        SaveNew(Path.Combine(folder,"before.sha256"),Encoding.ASCII.GetBytes(clean.Fingerprint));
        SaveNew(Helper,File.ReadAllBytes(Self));
        RememberTarget(updated);
        return updated;
    }
    static bool Current(Archive state){
        return state.Recovery&&state.Text("dist/ag-inline/restart.js").Contains("helperDigest='"+ToolHash+"'");
    }
    static void Install(Archive state){
        if(Current(state)){
            SaveNew(Helper,File.ReadAllBytes(Self));
            RememberTarget(state);
            Log("已核对 "+state.Version+"，无需重复安装。");return;
        }
        if(state.Present&&!state.Recovery&&state.Fingerprint!=Archive.Previous)throw new Exception("已有其他版本的按钮。请先用原工具移除。");
        // Never apply patches on top of an existing integration. Upgrades
        // require a known pristine backup matching the active archive hash.
        Archive clean=state.Present?Original(state):state;
        var active=Prepare(clean);
        if(state.Present)SaveNew(Path.Combine(BaseDir,"previous","sidebar-"+state.Fingerprint+".asar"),state.Bytes);
        ReplaceArchive(state,active);
        Log("已安装 "+active.Version+" 的 Gemini 侧栏、会话标题和应用内更新恢复。");
    }
    static void Uninstall(Archive state){
        if(!state.Present)throw new Exception("当前没有安装按钮。");
        ReplaceArchive(state,Original(state));
        Log("已移除 "+state.Version+" 的 Gemini 侧栏和更新恢复入口。");
    }
    static int Run(string[] args){
        if(args.Length==2&&args[0]=="--after-update")return AfterUpdate(int.Parse(args[1]));
        if(args[0]=="--finish-install")return FinishInstall(args);
        if(args[0]=="--install"||args[0]=="--status"||args[0]=="--cancel-pending")return AgentCommand(args);
#if QA
        if(args.Length!=1)return 64;
        if(args[0]=="--remove"){Uninstall(ReadTarget());return 0;}
#endif
        return 64;
    }
    [STAThread] public static int Main(string[] args){
        if(args.Length>0){
            try{return Run(args);}catch(Exception e){
                Log("操作未完成 "+e.GetType().Name+" · "+e.Message);
#if QA
                Console.Error.WriteLine(e);
#endif
                return 1;
            }
        }
#if QA
        return 64;
#else
        Show();return 0;
#endif
    }
#if !QA
    static void Show(){
        Application.EnableVisualStyles();
        try{
            if(!SelectTarget())return;
            var state=ReadTarget();
            bool remove=Current(state)||(state.Present&&!state.Recovery&&state.Fingerprint!=Archive.Previous);
            using(var form=new Form()){
                form.Text="Antigravity 内嵌 Gemini";
                form.FormBorderStyle=FormBorderStyle.FixedDialog;form.MinimizeBox=false;form.MaximizeBox=false;
                form.StartPosition=FormStartPosition.CenterScreen;
                form.AutoScaleMode=AutoScaleMode.None;
                form.Font=new Font("Microsoft YaHei UI",9.5f);
                form.BackColor=Color.FromArgb(28,29,32);form.ForeColor=Color.White;
                form.ClientSize=new Size(440,244);
                string action=remove?"移除切换按钮":state.Present?"更新切换按钮":"安装切换按钮";
                var title=new Label{Text=Current(state)?"Gemini 更新恢复已启用":state.Present?"Gemini 侧栏已安装":"在侧栏切换 Gemini",Font=new Font(form.Font.FontFamily,14,FontStyle.Bold),Left=22,Top=20,Width=403,Height=38};
                var detail=new Label{Text="Antigravity "+state.Version+"    ·    侧栏工具 "+Assembly.GetExecutingAssembly().GetName().Version.ToString(3)+"\r\n"+(Current(state)?"点击顶部 Gemini 会话名可管理当前记录。应用内「重启更新」后尝试恢复按钮，移除按钮会关闭恢复功能。":state.Present&&remove?"请先移除旧版切换按钮，再安装新版。":"工具会备份并修改 resources\\app.asar，添加 Gemini 侧栏和更新恢复入口。请先退出 Antigravity。"),Left=24,Top=65,Width=394,Height=82,ForeColor=Color.FromArgb(202,205,212)};
                var target=new Label{Text=AppDir,UseMnemonic=false,AutoEllipsis=true,Left=24,Top=147,Width=394,Height=29,ForeColor=Color.FromArgb(172,177,187)};
                var close=new Button{Text="关闭",Left=194,Top=188,Width=78,Height=34,DialogResult=DialogResult.Cancel,FlatStyle=FlatStyle.Flat};
                var go=new Button{Text=action,Left=280,Top=188,Width=136,Height=34,FlatStyle=FlatStyle.Flat,ForeColor=Color.FromArgb(27,29,32),BackColor=Color.FromArgb(230,233,238)};
                close.FlatAppearance.BorderColor=Color.FromArgb(76,79,84);
                go.FlatAppearance.BorderSize=0;
                form.CancelButton=close;
                form.Controls.AddRange(new Control[]{title,detail,target,close,go});
                using(var g=form.CreateGraphics()){
                    float scale=g.DpiX/96f;
                    form.ClientSize=new Size((int)(440*scale),(int)(244*scale));
                    foreach(Control c in form.Controls)c.Bounds=new Rectangle((int)(c.Left*scale),(int)(c.Top*scale),(int)(c.Width*scale),(int)(c.Height*scale));
                }
                go.Click+=delegate{
                    try{
                        foreach(Process p in Process.GetProcessesByName("Antigravity")){
                            using(p)if(string.Equals(p.MainModule.FileName,AppExe,StringComparison.OrdinalIgnoreCase)){
                                MessageBox.Show(form,"请保存工作并完全退出 Antigravity，然后再点击「"+action+"」。如果刚完成应用更新，请重新打开此工具。","Antigravity 正在运行");return;
                            }
                        }
                        if(remove && MessageBox.Show(form,"移除内嵌按钮和自动恢复，并还原同版本备份？已保存的会话不会因此删除。","确认移除",MessageBoxButtons.OKCancel,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.OK)return;
                        if(ReadTarget().Fingerprint!=state.Fingerprint)throw new IOException("文件已经发生变化，请重新打开管理工具。");
                        go.Enabled=false;if(remove)Uninstall(state);else Install(state);
                        MessageBox.Show(form,"操作已完成。请用原来的快捷方式打开 Antigravity。",action);
                        form.Close();
                    }catch(Exception error){go.Enabled=true;MessageBox.Show(form,error.Message,"未完成操作");}
                };
                Application.Run(form);
            }
        }catch(Exception e){MessageBox.Show(e.Message,"Antigravity 内嵌 Gemini");}
    }
#endif
}
