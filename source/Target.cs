using System;
using System.IO;
using System.Windows.Forms;

// Automatic discovery and the interactive picker share the same read-only checks.
internal static partial class Manager {
#if QA
    static readonly string Root = Path.GetFullPath(Environment.GetEnvironmentVariable("AG_RECOVERY_QA_ROOT"));
    static readonly string Local = Path.Combine(Root, "local");
    static readonly string AppDir = Path.Combine(Root, "install");
    static readonly string Programs = Path.Combine(Root,"programs");
#else
    static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    static string AppDir;
    static readonly string Programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);

    static bool SelectTarget() {
        using (var picker = new OpenFileDialog()) {
            picker.Title = "选择本机安装的 Antigravity.exe";
            picker.Filter = "Antigravity|Antigravity.exe";
            picker.FileName = "Antigravity.exe";
            picker.CheckFileExists = true;
            picker.CheckPathExists = true;
            picker.Multiselect = false;
            picker.RestoreDirectory = true;
            var standard = Path.Combine(Local, "Programs", "antigravity");
            if (Directory.Exists(standard)) picker.InitialDirectory = standard;
            if (picker.ShowDialog() != DialogResult.OK) return false;
            SetTarget(picker.FileName);
            return true;
        }
    }

    static void SetTarget(string file) {
        file = Path.GetFullPath(file);
        if (!String.Equals(Path.GetFileName(file), "Antigravity.exe", StringComparison.OrdinalIgnoreCase)
            || file.StartsWith(@"\\", StringComparison.Ordinal)
            || new DriveInfo(Path.GetPathRoot(file)).DriveType == DriveType.Network)
            throw new InvalidDataException("请选择本地安装目录中的 Antigravity.exe。");
        AppDir = Path.GetDirectoryName(file);
        ValidateFiles();
    }
#endif
    static string AppExe { get { return Path.Combine(AppDir, "Antigravity.exe"); } }
    static string Live { get { return Path.Combine(AppDir, "resources", "app.asar"); } }

    static void ValidateFiles() {
        foreach (string path in new string[] { AppDir, AppExe, Path.Combine(AppDir, "resources"), Live }) {
            if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
                throw new InvalidDataException("请选择应用实际安装目录。当前路径含有链接。");
        }
    }

    static Archive ReadTarget() {
        ValidateFiles();
        var state = Archive.Load(Live);
        if (VersionOf(AppExe) != new Version(state.Version))
            throw new InvalidDataException("程序与应用资源的版本不一致。请先完成官方更新。");
        return state;
    }

    static Version VersionOf(string file) {
        var v=System.Diagnostics.FileVersionInfo.GetVersionInfo(file);
#if QA
        if(v.ProductName=="Electron" && SamePath(file,AppExe))return new Version(2,41,2);
#endif
        if(!String.Equals(v.ProductName,"Antigravity",StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("无法确认桌面客户端产品。");
        return new Version(v.FileMajorPart,v.FileMinorPart,v.FileBuildPart);
    }
}
