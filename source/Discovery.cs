using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using Microsoft.Win32;

internal static partial class Manager {
    const string AppName = "Antigravity.exe";

    // A path from a registry value is data only. Never evaluate a command
    // line, follow a network location, or use an uninstaller as the app.
    static bool LocalAppPath(string path) {
        return !String.IsNullOrEmpty(path)
            && Regex.IsMatch(path, @"^[a-zA-Z]:[\\/]")
            && path.IndexOfAny(Path.GetInvalidPathChars()) < 0
            && String.Equals(Path.GetFileName(path), AppName, StringComparison.OrdinalIgnoreCase);
    }

    static void Choose(string path) {
        if (!LocalAppPath(path)) throw new InvalidDataException("需要 Antigravity.exe 的本地完整路径。");
#if QA
        if (!SamePath(path,AppExe)) throw new FileNotFoundException();
        ValidateFiles();
#else
        SetTarget(path);
#endif
    }

#if !QA
    static void Candidate(HashSet<string> found, string path) {
        try {
            Choose(path);
            VersionOf(AppExe);
            found.Add(AppExe);
        } catch (Exception) {
            // Ignore stale installer entries and unrelated executables.
        }
    }

    static void RegistryCandidates(HashSet<string> found, RegistryKey hive, string prefix) {
        try {
            using (var key = hive.OpenSubKey(prefix + @"App Paths\" + AppName)) {
                if (key != null) Candidate(found, Convert.ToString(key.GetValue(null)).Trim().Trim('"'));
            }
            using (var list = hive.OpenSubKey(prefix + "Uninstall")) {
                if (list == null) return;
                foreach (var name in list.GetSubKeyNames()) {
                    try {
                        using (var entry = list.OpenSubKey(name)) {
                            if (entry == null) continue;
                            var display = Convert.ToString(entry.GetValue("DisplayName"));
                            if (!Regex.IsMatch(display, @"^Antigravity(?:$|\s)", RegexOptions.IgnoreCase)) continue;
                            var dir = Convert.ToString(entry.GetValue("InstallLocation")).Trim().Trim('"');
                            if (dir.Length > 0) Candidate(found,Path.Combine(dir,AppName));
                            var icon = Convert.ToString(entry.GetValue("DisplayIcon")).Trim();
                            Candidate(found,Regex.Replace(icon, @",\s*-?\d+$", "").Trim().Trim('"'));
                        }
                    } catch (Exception) { /* inaccessible entry */ }
                }
            }
        } catch (Exception) { /* unavailable registry view */ }
    }
#endif

    static string[] Discover() {
#if QA
        return new string[]{AppExe};
#else
        var found = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var app in Process.GetProcessesByName("Antigravity")) {
            using (app) try { Candidate(found,app.MainModule.FileName); } catch (Exception) {}
        }
        Candidate(found,Path.Combine(Local,"Programs","antigravity",AppName));
        Candidate(found,Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Antigravity",AppName));
        foreach (var hive in new[]{Registry.CurrentUser,Registry.LocalMachine}) {
            RegistryCandidates(found,hive,@"SOFTWARE\Microsoft\Windows\CurrentVersion\");
            RegistryCandidates(found,hive,@"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\");
        }
        var paths = new List<string>(found);
        paths.Sort(StringComparer.OrdinalIgnoreCase);
        return paths.ToArray();
#endif
    }
}
