# 用 Agent 安装 Antigravity Gemini Switcher

当用户要在自己的电脑上安装或升级本项目时，使用下列入口。只需查看链接、审查代码或构建时，请保持客户端原样。需要能在目标 Windows x64 电脑上运行本地命令的 Agent。纯云端环境无法安装到用户桌面。

这是第三方工具。它会在当前用户的 `%LOCALAPPDATA%\AntigravityInlineGemini` 备份应用资源，给桌面版的 `resources\app.asar` 加入切换按钮和适配的更新恢复入口。请使用桌面用户身份，遵守本机权限和安全策略。无需提供密码、Cookie、API 密钥或聊天记录。

## 只有仓库链接

可以直接取用下方固定版本的 EXE。适合没有 Git 或不能运行本地脚本的电脑。用 PowerShell 在同一会话执行下列命令。工具未签名，先核对下载来源和 SHA-256。校验失败就停止。

~~~powershell
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$dir = Join-Path ([IO.Path]::GetTempPath()) ('ag-switch-' + [Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $dir
$exe = Join-Path $dir 'AntigravityGeminiSwitcher.exe'
$url = 'https://github.com/ITQAQTI/antigravity-gemini-switcher/releases/download/v2.7.0/AntigravityGeminiSwitcher.exe'
$sha = '951288e2415b20f6dcfcbef718f3836d8a52e6c3fadac68c47b66be27c330a70'
Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $exe -TimeoutSec 90
if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ne $sha) { throw 'SHA-256 mismatch' }
& $exe --install --defer | Out-String
~~~

`--install --defer` 会先检查兼容性。可先用 `& $exe --status | Out-String` 单独检查。保留管道来等待图形程序并读取一行 UTF-8 JSON。需要指定客户端时追加 `--app "D:\Apps\Antigravity\Antigravity.exe"` 到参数末尾、管道之前。用完后可清理本次创建的临时下载文件夹，保留本地备份目录。

## 已有仓库或解压的发布包

在项目根目录运行 `.\install.ps1`，与上面的安装命令等效。脚本优先使用随附或已缓存的同版程序，缺少时从固定的 GitHub Release 下载，校验后才执行。无需自行构建。两个入口选一个即可。

| 目的 | PowerShell 脚本 | EXE 参数 |
| --- | --- | --- |
| 自动安装或升级 | `.\install.ps1` | `--install --defer` |
| 只读检查 | `.\install.ps1 -Status` | `--status` |
| 客户端运行时直接返回 | `.\install.ps1 -NoDefer` | `--install` |
| 取消一次性等待 | `.\install.ps1 -CancelPending` | `--cancel-pending` |
| 指定安装位置 | 追加 `-AppPath "完整路径\Antigravity.exe"` | 追加 `--app "完整路径\Antigravity.exe"` |

## 判断结果

读取返回的 `status`、`verified`、`message` 和 `exitCode`。只在 `verified=true` 且状态为 `installed`、`updated` 或 `already_installed` 时报告安装成功。

| 退出码 | 状态 | 应对 |
| --- | --- | --- |
| 0 | `installed` / `updated` / `already_installed` | 校验通过。用原快捷方式启动，点击左上角模式名称选择 Gemini。需要时由用户在网页里登录 |
| 0 | `ready` | 只读预检通过。`hasSwitcher=true` 表示已有按钮，需要更新或修复。要安装时运行安装入口 |
| 10 | `waiting_for_exit` | 尚未装好。一次性助手已在等待。请用户保存工作，6 小时内正常退出客户端。无需关掉正在执行任务的 Agent。退出约数秒后复查 `-Status`，也可以下次打开后复查 |
| 11 / 12 | `app_running` / `busy` | 客户端正在运行且禁用了等待，或正在更新。请稍后复查，勿终止进程 |
| 2 / 3 | `not_found` / `multiple_installations` | 未找到桌面版或有多个候选项。请用户指定目标。可从 `candidates` 选择，再传入完整路径 |
| 0 | `cancelled` / `no_pending` | 已取消等待或当前没有待安装任务 |
| 1 / 20 / 64 | `failed` / `bootstrap_failed` / `invalid_arguments` | 根据 `message` 说明失败原因。保留原文件和备份，检查版本、写入权限、下载校验或参数 |

等待期间如遇应用变更，助手会停止。等待不会跨 Windows 注销或重启，成功后也不会自动打开客户端。不要强制退出、修改快捷方式、注册启动项、关闭安全防护或把其他版本的备份写回。不要公开包含本机路径的原始输出。

## For English-speaking agents

For a user-requested install on the local Windows x64 desktop, run `.\install.ps1` in this repo or use the hash-checked EXE example above. Only report success if `verified` is true. Exit 10 means a one-time helper is waiting for the app to close. Save work and quit normally within six hours, then check `-Status`. Never force-close the host, bypass device policies or request credentials. See [README](README.md) for manual removal and offline tests.
