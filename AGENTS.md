# 用 Agent 安装 Antigravity Gemini Switcher

当用户要在自己的电脑上安装或升级本项目时，使用下列入口。只需查看链接、审查代码或构建时，请保持客户端原样。需要能在目标 Windows x64 电脑上运行本地命令的 Agent。纯云端环境无法安装到用户桌面。

这是未签名的第三方 Windows 工具。3.0.0 在当前用户的 `%LOCALAPPDATA%\AntigravityGeminiSwitcher` 保存独立启动器，并新增开始菜单入口 **Antigravity + Gemini**。安装不写入客户端目录，不改已有快捷方式，可在客户端运行时完成。增强版启动时短暂使用本机调试连接，加载后关闭。首次安装默认预加载 Gemini 网页，可选按需加载。

## 只有仓库链接

用桌面用户身份在 PowerShell 中运行以下命令。无需 Git、管理员权限或调整执行策略。仅检查时把 `--install` 换成 `--status`。用户要求关闭预加载时使用 `--install --no-preload`。不要运行其他来源的二进制文件，校验失败立即停止。

~~~powershell
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$dir = Join-Path ([IO.Path]::GetTempPath()) ('ag-switch-' + [Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $dir
$exe = Join-Path $dir 'AntigravityGeminiSwitcher.exe'
$url = 'https://github.com/ITQAQTI/antigravity-gemini-switcher/releases/download/v3.0.0/AntigravityGeminiSwitcher.exe'
$sha = '42d66f876bfab227bcaca273af03daf044756a8d9ea057c3333caf24c4018c14'
Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $exe -TimeoutSec 90
$guard = [IO.File]::Open($exe, 'Open', 'Read', 'Read')
try {
    if ((Get-FileHash -InputStream $guard -Algorithm SHA256).Hash -ne $sha) { throw 'SHA-256 mismatch' }
    & $exe --install | Out-String
} finally {
    $guard.Dispose()
}
~~~

保留管道以等待图形程序并读取一行 UTF-8 JSON。指定客户端时，在管道前追加 `--app "D:\Apps\Antigravity\Antigravity.exe"`。复查可用同一文件运行 `& $exe --status | Out-String`。只清理本次下载的临时文件，保留用户的安装目录和备份。

## 已有仓库或解压的发布包

也可在根目录运行 `.\install.ps1`。脚本优先选用同目录中的发布版 EXE，缺少时从固定版本的 GitHub Release 下载，核对 SHA-256 后运行。两个入口任选一个。脚本不执行在线文本，不需要自行编译。

| 目的 | PowerShell 脚本 | EXE 参数 |
| --- | --- | --- |
| 安装或升级，已有设置保持不变 | `.\install.ps1` | `--install` |
| 只读检查 | `.\install.ps1 -Status` | `--status` |
| 安装或更新为按需加载 | `.\install.ps1 -NoPreload` | `--install --no-preload` |
| 安装或更新为后台预加载 | `.\install.ps1 -Preload` | `--install --preload` |
| 用户要求移除本版入口 | `.\install.ps1 -Uninstall` | `--uninstall` |
| 指定客户端 | 追加 `-AppPath "完整路径\Antigravity.exe"` | 追加 `--app "完整路径\Antigravity.exe"` |

## 判断结果

只在 `exitCode=0`、`verified=true` 且状态为 `installed`、`updated` 或 `already_installed` 时报告独立入口安装成功。复查 `-Status` 应返回 `already_installed`。`verified` 只表示启动器、组件和快捷方式通过校验，无法验证网页版登录或实际界面。检查返回的 `preload` 是否符合用户选择。

| 退出码 | 状态 | 应对 |
| --- | --- | --- |
| 0 | `installed` / `updated` / `already_installed` | 告知用户下次从开始菜单的 **Antigravity + Gemini** 打开。若 `running=true`，先保存工作并正常退出已有窗口 |
| 0 | `ready` | 预检通过。若用户要求安装，请运行安装入口。`legacy=true` 表示识别出旧版，旧文件保持原样 |
| 0 | `removed` | 本版入口已移除或原本就不存在。保留登录数据与旧版文件 |
| 2 / 3 | `not_found` / `multiple_installations` | 未找到客户端或存在多个候选。根据用户指定的位置或 `candidates` 确定目标再重试 |
| 12 | `busy` | 另一项管理操作正在进行，稍后复查 |
| 1 / 20 / 64 | `failed` / `bootstrap_failed` / `invalid_arguments` | 根据 `message` 检查应用版本、文件、下载校验、权限或参数。保留原文件 |

安装不会自动运行或重启客户端。请勿强行退出客户端、替换原快捷方式、绕过设备安全策略或覆盖旧版资源。无需密码、Cookie 或聊天记录。请由用户亲自在网页中登录，避免公开包含本机路径的完整结果。

## For English-speaking agents

For an authorized installation on a local Windows x64 desktop, use `.\install.ps1` or the hash-checked EXE above. Run `-Status` to verify. A successful installation has `verified=true` and status `installed`, `updated` or `already_installed`. Leave active work intact. Tell the user to quit normally and reopen from **Antigravity + Gemini** in the Start menu. The optional `-NoPreload` flag defers the Gemini connection until first use. See [README](README.md) for startup behavior, limitations and removal.
