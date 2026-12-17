using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Map=System.Collections.Generic.Dictionary<string,object>;

internal static partial class Manager {
    // The only endpoint we accept is the random UUID emitted on the PRIVATE
    // stderr of the child we just created. No HTTP discovery, port scanning,
    // renderer debugging, or connections to existing desktop sessions.
    static readonly Regex ChildBanner=new Regex(
        @"^Debugger listening on (ws://127\.0\.0\.1:[1-9][0-9]{0,4}/[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12})\s*$");

    static int Launch(bool preload){
        if(!SamePath(Self,Launcher))throw new IOException("请通过已安装的开始菜单入口启动。");
        using(var gate=new Mutex(false,LaunchMutex)){
            if(!EnterGate(gate))throw new IOException("增强版已启动，请返回已有窗口。");
            try{
                if(Running())throw new IOException("请先保存工作并完全退出 Antigravity，再从开始菜单打开 Antigravity + Gemini。");
                var state=ReadTarget();
                var locks=new List<FileStream>();
                try{
                    foreach(string name in Assets)locks.Add(File.Open(Path.Combine(Runtime,name),FileMode.Open,FileAccess.Read,FileShare.Read));
                    VerifyRuntime();
                    bool updated=false;
                    while(true){
                        bool restart;
                        int status=StartClient(preload,state,updated,out restart);
                        if(!restart||status!=0)return status;
                        if(!WaitForUpdate())return 0;
                        try{state=ReadTarget();}
                        catch{
                            // A future official build may use different Hub APIs.
                            // Start normally if it is still the right product.
                            ValidateFiles();
                            VersionOf(AppExe);
                            if(!Running()){
                                using(Process.Start(new ProcessStartInfo(AppExe,"--updated"){
                                    WorkingDirectory=AppDir,UseShellExecute=true})){}
                            }
                            return 0;
                        }
                        updated=true;
                    }
                }finally{foreach(var f in locks)f.Dispose();}
            }finally{gate.ReleaseMutex();}
        }
    }

    static string PendingInstaller {get{return Path.Combine(Local,"antigravity-updater","pending","Antigravity-x64.exe");}}
    static bool WaitForUpdate(){
        var clock=Stopwatch.StartNew();
        bool found=false;
        while(!found&&clock.ElapsedMilliseconds<2500){
            if(Running())return false;
            foreach(var p in Process.GetProcessesByName("Antigravity-x64")){
                using(p)try{
                    if(!SamePath(p.MainModule.FileName,PendingInstaller))continue;
                    found=true;
                    if(!p.WaitForExit(900000))return false;
                }catch(InvalidOperationException){}catch{return false;}
            }
            if(!found)Thread.Sleep(125);
        }
        // Wait for complete, stable executable and archive files. Never race
        // a native relaunch, an incomplete replacement or a changed product.
        string prev=null;
        for(int i=0;i<35;i++){
            if(Running())return false;
            try{
                ValidateFiles();
                var file=new FileInfo(Live);
                if(file.Length<32)throw new InvalidDataException();
                string signature=VersionOf(AppExe)+" "+File.GetLastWriteTimeUtc(AppExe).Ticks+" "+file.LastWriteTimeUtc.Ticks+" "+file.Length;
                if(prev==signature)return !Running();
                prev=signature;
            }catch{prev=null;}
            Thread.Sleep(450);
        }
        return false;
    }
    static int StartClient(bool preload,Archive state,bool updated,out bool restart){
        int requested=0;
        string signal="AG-SWITCHER-"+Guid.NewGuid().ToString("N");
        string pending=state.InteractiveUpdate?PendingInstaller:null;
        var start=new ProcessStartInfo(AppExe,"--inspect=127.0.0.1:0 --inspect-publish-uid=stderr"){
            WorkingDirectory=AppDir,UseShellExecute=false,CreateNoWindow=true,
            RedirectStandardInput=true,RedirectStandardError=true,RedirectStandardOutput=true
        };
        if(updated)start.Arguments+=" --updated";
        foreach(var key in new[]{"ELECTRON_RUN_AS_NODE","NODE_OPTIONS","NODE_PATH","NODE_INSPECT_RESUME_ON_START"})
            start.EnvironmentVariables.Remove(key);
#if QA
        start.Arguments+=" --user-data-dir=\""+Path.Combine(Root,"profile")+"\"";
#endif
        var banner=new TaskCompletionSource<string>();
        using(var child=new Process{StartInfo=start}){
            child.ErrorDataReceived+=delegate(object sender,DataReceivedEventArgs e){
                if(pending!=null&&e.Data==signal){Interlocked.Exchange(ref requested,1);return;}
                if(banner.Task.IsCompleted)return;
                if(e.Data==null){banner.TrySetResult(null);return;}
                var match=ChildBanner.Match(e.Data);
                if(match.Success)banner.TrySetResult(match.Groups[1].Value);
            };
            if(!child.Start())throw new IOException("未能启动 Antigravity。");
            child.StandardInput.Close();
            // Keep draining both streams until exit. In particular a broken
            // stdout pipe can otherwise trigger EPIPE in Electron on update.
            var drain=child.StandardOutput.BaseStream.CopyToAsync(Stream.Null);
            child.BeginErrorReadLine();
            bool loaded=false;
            try{
                if(banner.Task.Wait(10000)&&banner.Task.Result!=null&&!child.HasExited){
                    using(var limit=new CancellationTokenSource(7000)){
                        loaded=ConnectChild(child,banner.Task.Result,preload,state.Present,pending,signal,limit.Token).GetAwaiter().GetResult();
                    }
                }
            }catch(Exception ex){
#if QA
                Console.Error.WriteLine(ex.GetType().Name+" "+ex.Message);
#else
                Debug.WriteLine(ex.GetType().Name);
#endif
            }
            if(!loaded&&!child.HasExited){
                const string failure="未能确认加载 Gemini。请保存工作并完全退出本次客户端以关闭临时调试连接，然后检查版本。";
#if QA
                Console.Error.WriteLine(failure);
#else
                System.Windows.Forms.MessageBox.Show(failure,DisplayName);
#endif
            }
            child.WaitForExit();
            try{drain.Wait(1000);}catch(AggregateException){}
            restart=loaded&&Volatile.Read(ref requested)==1;
            return loaded?child.ExitCode:1;
        }
    }

    static async Task<bool> ConnectChild(Process child,string uri,bool preload,bool legacy,string pending,string signal,CancellationToken token){
        using(var ws=new ClientWebSocket()){
            ws.Options.Proxy=new WebProxy();
            await ws.ConnectAsync(new Uri(uri,UriKind.Absolute),token);
            var json=new JavaScriptSerializer();
            var module=json.Serialize(Path.Combine(Runtime,"companion.js"));
            var expected=json.Serialize(AppExe);
            string identity="(()=>{if(typeof process!=='object'||!process.pid||!process.type||!process.execPath||!process.getBuiltinModule)return 'starting';"+
                "if(process.type!=='browser'||process.pid!=="+child.Id+"||process.execPath.toLowerCase()!=="+expected+".toLowerCase())return 'wrong';"+
                "if(typeof setImmediate!=='function')return 'starting';";
            string load=
                "const inspector=process.getBuiltinModule('node:inspector');"+
                "try{if(!process.mainModule?.filename)return 'failed';const file="+module+";const req=process.getBuiltinModule('node:module').createRequire(file);"+
                "return req(file).install("+json.Serialize(preload)+","+json.Serialize(legacy)+","+json.Serialize(pending)+","+json.Serialize(signal)+")?'ready':'failed'}"+
                "catch{return 'failed'}finally{setImmediate(()=>inspector.close())}})()";
            const int tries=150;
            for(int id=1;id<=tries&&!child.HasExited;id++){
                // The Node runtime may be only partly initialized at first.
                // On the final try also close the listener for a missing entry.
                var code=identity+(id==tries?"":"if(!process.mainModule?.filename)return 'starting';")+load;
                var bytes=Encoding.UTF8.GetBytes(json.Serialize(new{id,method="Runtime.evaluate",
                    @params=new{expression=code,returnByValue=true}}));
                await ws.SendAsync(new ArraySegment<byte>(bytes),WebSocketMessageType.Text,true,token);
                var response=new byte[16384];
                int size=0;
                WebSocketReceiveResult part;
                do{
                    if(size>=response.Length)return false;
                    part=await ws.ReceiveAsync(new ArraySegment<byte>(response,size,response.Length-size),token);
                    if(part.MessageType!=WebSocketMessageType.Text)return false;
                    size+=part.Count;
                }while(!part.EndOfMessage);
                var packet=json.Deserialize<Map>(Encoding.UTF8.GetString(response,0,size));
                if(!packet.ContainsKey("id")||Convert.ToInt32(packet["id"])!=id)return false;
                var result=(Map)((Map)packet["result"])["result"];
                var value=result.ContainsKey("value")?result["value"] as string:null;
                if(value=="starting"||value==null){await Task.Delay(20,token);continue;}
                try{await ws.CloseOutputAsync(WebSocketCloseStatus.NormalClosure,"",token);}catch(WebSocketException){}
                return value=="ready";
            }
        }
        return false;
    }
}
