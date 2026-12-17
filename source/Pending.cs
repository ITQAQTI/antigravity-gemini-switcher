using System;
using System.Diagnostics;
using System.IO;
using System.Threading;

internal static partial class Manager {
    // A single helper for this app and Windows session. No task, service or
    // login registration. Its cancellation event disappears with the worker.
    static string PendingName { get { return GateName+"-Install"; } }

    static int Waiting(Archive state) {
        return Report("waiting_for_exit",10,"已等待客户端退出。请在 6 小时内保存工作并正常退出，稍后用 -Status 核对。",state);
    }
    static bool Pending() {
        EventWaitHandle signal;
        if (!EventWaitHandle.TryOpenExisting(PendingName,out signal)) return false;
        using (signal) return !signal.WaitOne(0);
    }
    static bool CancelPending() {
        using (var gate=new Mutex(false,GateName)) {
            if (!EnterGate(gate)) throw new IOException("正在写入，请稍后检查安装状态。");
            try {
                EventWaitHandle signal;
                if (!EventWaitHandle.TryOpenExisting(PendingName,out signal)) return false;
                using (signal) signal.Set();
                var timer=Stopwatch.StartNew();
                while (EventWaitHandle.TryOpenExisting(PendingName,out signal)) {
                    signal.Dispose();
                    if (timer.ElapsedMilliseconds>4000) throw new IOException("尚未确认已取消，请稍后检查。");
                    Thread.Sleep(60);
                }
                return true;
            } finally { gate.ReleaseMutex(); }
        }
    }
    static void StartPending(Archive state) {
        SaveNew(Helper,File.ReadAllBytes(Self));
        if (!HelperValid()) throw new IOException("未找到等待程序。");
        var args="--finish-install \""+AppExe+"\" "+state.Fingerprint+" "+File.GetLastWriteTimeUtc(AppExe).Ticks;
        var start=new ProcessStartInfo(Helper,args) {
            UseShellExecute=true, WorkingDirectory=Path.GetDirectoryName(Helper)
        };
        using (var worker=Process.Start(start)) {
            if (worker!=null) {
                var timer=Stopwatch.StartNew();
                while (timer.ElapsedMilliseconds<8000 && !worker.HasExited) {
                    if (Pending()) return;
                    Thread.Sleep(50);
                }
            }
            throw new IOException("未能确认等待程序，请用 -Status 检查。");
        }
    }

    static int FinishInstall(string[] args) {
        if (args.Length!=4 || !SamePath(Self,Helper)) return 64;
        Choose(args[1]);
        bool created;
        using (var cancel=new EventWaitHandle(false,EventResetMode.ManualReset,PendingName,out created)) {
            if (!created) return 12;
            Log("等待正常退出后安装 "+ToolVersion.ToString(3)+"。");
            var timer=Stopwatch.StartNew();
            while (Running()) {
                if (timer.Elapsed>=TimeSpan.FromHours(6)) { Log("等待超时，未安装。");return 11; }
                if (cancel.WaitOne(1000)) { Log("已取消等待。");return 0; }
            }
            // Let the closing host finish. Do not compete with an updater.
            if (cancel.WaitOne(800)) return 0;
            using (var gate=new Mutex(false,GateName)) {
                if (!EnterGate(gate)) { Log("应用正忙，已停止等待安装。");return 12; }
                try {
                    if (cancel.WaitOne(0)) return 0;
                    var state=ReadTarget();
                    if (Running() || state.Fingerprint!=args[2] || File.GetLastWriteTimeUtc(AppExe).Ticks.ToString()!=args[3]) {
                        Log("target_changed · 应用已重开或版本已变化，未安装。");return 1;
                    }
                    CommitInstall(state,Plan(state));
                    Log("退出后安装完成，已核对备份和恢复程序。");
                    return 0;
                } finally { gate.ReleaseMutex(); }
            }
        }
    }
}
