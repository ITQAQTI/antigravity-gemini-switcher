using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using System.Threading;

internal static partial class Manager {
    static void Show(){
        var state=ReadTarget();
        var entry=Inspect();
        using(var form=new Form()){
            form.Text=DisplayName;
            form.Font=new Font("Microsoft YaHei UI",9.5f);
            form.FormBorderStyle=FormBorderStyle.FixedDialog;
            form.StartPosition=FormStartPosition.CenterScreen;
            form.MaximizeBox=false;
            form.MinimizeBox=false;
            form.ClientSize=new Size(504,350);
            form.AutoScaleMode=AutoScaleMode.None;
            form.BackColor=Color.FromArgb(247,248,251);
            form.ForeColor=Color.FromArgb(31,37,50);
            var title=new Label{Text="在 Antigravity 里使用 Gemini",Font=new Font(form.Font.FontFamily,15,FontStyle.Bold),
                Left=22,Top=16,Width=465,Height=36};
            var version=new Label{Text="Antigravity "+state.Version+"     /     切换器 "+ToolVersion.ToString(3),
                Left=24,Top=57,Width=458,Height=24};
            var target=new Label{Text=AppDir,UseMnemonic=false,AutoEllipsis=true,ForeColor=Color.DimGray,
                Left=24,Top=81,Width=458,Height=24};
            var info=new Label{Text="在开始菜单添加「Antigravity + Gemini」，保留官方文件和原快捷方式。增强版启动时会短暂使用本机调试连接，加载后关闭。",
                Left=24,Top=114,Width=458,Height=46};
            var warm=new CheckBox{Left=25,Top=163,Width=453,Height=26,
                Text="工作区就绪后在后台预加载 Gemini",Checked=entry==null||entry.Preload};
            var hint=new Label{Left=24,Top=193,Width=458,Height=24,ForeColor=Color.DimGray,
                Text="关闭后首次切换时才连接 Gemini。主题自动跟随客户端。"};
            var status=new Label{Left=24,Top=231,Width=458,Height=50,ForeColor=Color.FromArgb(45,67,122)};
            var remove=new Button{Text="移除入口",Left=24,Top=292,Width=98,Height=35};
            var start=new Button{Text="启动增强版",Left=238,Top=292,Width=112,Height=35};
            var save=new Button{Left=360,Top=292,Width=120,Height=35,BackColor=Color.FromArgb(34,83,175),ForeColor=Color.White,FlatStyle=FlatStyle.Flat};
            save.FlatAppearance.BorderSize=0;
            form.Controls.AddRange(new Control[]{title,version,target,info,warm,hint,status,remove,start,save});
            using(var g=form.CreateGraphics()){
                float scale=g.DpiX/96f;
                form.ClientSize=new Size((int)(504*scale),(int)(350*scale));
                foreach(Control c in form.Controls)c.Bounds=new Rectangle((int)(c.Left*scale),(int)(c.Top*scale),(int)(c.Width*scale),(int)(c.Height*scale));
            }
            Action sync=()=>{
                bool current=entry!=null&&entry.Current;
                bool dirty=current&&entry.Preload!=warm.Checked;
                save.Text=entry==null?"安装独立入口":!current?"更新独立入口":dirty?"保存设置":"已安装";
                save.Enabled=!current||dirty;
                start.Enabled=current&&!dirty;
                remove.Visible=current;
                status.Text=state.Present?"检测到旧版切换器。增强版只在本次运行中停用旧按钮和旧恢复逻辑。":
                    current?"从开始菜单的「Antigravity + Gemini」打开。已运行的窗口需先保存工作并完全退出。":
                    "切换左侧列表时，右侧工作区会保留到你选中会话。";
            };
            warm.CheckedChanged+=delegate{sync();};
            Action<bool> apply=uninstall=>{
                try{
                    using(var gate=new Mutex(false,@"Local\Antigravity-Gemini-Setup")){
                        if(!EnterGate(gate))throw new IOException("另一项安装操作正在进行。");
                        try{
                            if(uninstall)Uninstall();else Install(state,warm.Checked);
                            entry=Inspect();
                        }finally{gate.ReleaseMutex();}
                    }
                    sync();
                    status.Text=uninstall?"已移除增强入口。官方客户端和登录数据保持原样。":
                        "已保存。请完全退出已打开的客户端，再点「启动增强版」或从开始菜单打开。";
                }catch(Exception e){MessageBox.Show(form,e.Message,DisplayName);}
            };
            save.Click+=delegate{apply(false);};
            remove.Click+=delegate{
                if(MessageBox.Show(form,"移除本版启动器与开始菜单入口？保留登录数据、旧版文件和原客户端。",DisplayName,
                   MessageBoxButtons.OKCancel,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.OK)apply(true);
            };
            start.Click+=delegate{
                try{
                    var current=Inspect();
                    if(current==null||!current.Current)throw new IOException("请重新检查安装状态。");
                    if(Running())throw new IOException("请先保存工作并完全退出 Antigravity。");
                    using(Process.Start(new ProcessStartInfo(Launcher,Arguments(current.Preload)){
                        WorkingDirectory=Runtime,UseShellExecute=true})){}
                    form.Close();
                }catch(Exception e){MessageBox.Show(form,e.Message,DisplayName);}
            };
            sync();
            form.ShowDialog();
        }
    }
}
