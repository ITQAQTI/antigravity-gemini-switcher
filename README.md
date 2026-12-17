# Antigravity Gemini Switcher

**在同一个 Antigravity 窗口里使用 Gemini 网页版。** 左上角切换会话列表，右侧继续显示当前工作。选中一条记录或新建会话时，右侧才切换。

[下载 Windows x64 版](https://github.com/ITQAQTI/antigravity-gemini-switcher/releases/latest/download/AntigravityGeminiSwitcher-win-x64.zip) · [所有版本与校验值](https://github.com/ITQAQTI/antigravity-gemini-switcher/releases) · [更新记录](CHANGELOG.md) · [MIT](LICENSE)

## 让 Agent 帮你安装

把下面这句话发给**能在你这台 Windows x64 电脑上执行命令的 Agent**。如果你已经约定发链接就代表安装，直接发仓库链接即可。

> 请帮我安装这个项目，按仓库的 AGENTS.md 操作，装好后检查结果。https://github.com/ITQAQTI/antigravity-gemini-switcher

[Agent 安装说明与命令](AGENTS.md) · [查看安装脚本](install.ps1)

- 自动查找已安装的 Antigravity 桌面版，核对版本、备份和文件校验值。只有多份安装或找不到时才需要你指定位置。
- **客户端还开着时**，工具会等待最多 6 小时。保存工作，正常退出 Antigravity，等几秒后再用原快捷方式打开。助手不会强制关闭客户端，也不会开机自启。
- 工具会备份并修改本机的 `resources\app.asar`。Agent 不需要登录你的 Google 账号。首次使用 Gemini 时，由你在内嵌页面登录。

已经下载仓库或解压发布包，也可以在根目录用 PowerShell 运行 `.\install.ps1`。只检查用 `.\install.ps1 -Status`，取消等待用 `.\install.ps1 -CancelPending`。安装脚本只运行校验通过的指定版本。设备限制脚本运行时，可按 [AGENTS.md](AGENTS.md) 直接使用校验过的 EXE。

## 功能预览

A community-built Windows utility for opening Gemini inside Antigravity. Switch the sidebar without losing your current view. Select a chat to switch the main pane.

| 切换列表 | 打开 Gemini 记录 |
| --- | --- |
| <img src="docs/switch.png" width="256" alt="左上角的 Gemini 和 Antigravity 切换菜单"><br><br><img src="docs/heading.png" width="215" alt="可点击的 Gemini 会话名"> | <img src="docs/sidebar.png" width="256" alt="Gemini 最近会话、搜索和菜单"> |

预览图由组件在本地测试界面中生成，使用虚构会话。

## 安装前

本项目为第三方本地工具，与 Google 无隶属关系。适用于 **Windows x64 的 Antigravity 桌面客户端**，要求应用目录可写。使用前请保存工作。管理工具会备份并修改所选安装目录的 `resources\app.asar`。如果你的设备由组织管理，请先确认允许修改客户端。

- 已用 Antigravity 2.40.1、2.41.1 和 2.41.2 的资源副本做过兼容性测试。其他版本需要匹配相同的窗口和更新入口。
- 需要自行安装 Antigravity，并有权访问 Gemini 网页版。账号、地区、组织策略和登录方式可能限制使用。
- 下载包不含 Antigravity、Google 账号、第三方插件或桌宠素材。发布的管理工具未经代码签名，也可自行编译。

## 手动安装与使用

1. 从上方链接下载并解压 Windows x64 压缩包。退出 Antigravity。
2. 打开 `AntigravityGeminiSwitcher.exe`，选择本机安装目录中的 **Antigravity.exe**。不要选择卸载程序或更新安装包。
3. 核对窗口显示的版本和安装路径，点「安装切换按钮」。如果已有兼容版本，点「更新切换按钮」。
4. 用原来的快捷方式打开 Antigravity。点左上角模式名称，选择「Gemini」，按网页提示登录。
5. 在「最近」中选一条记录，或点「新建会话」。点右侧顶部会话名，可查看这条记录支持的操作。

| 操作 | 结果 |
| --- | --- |
| 切换左上角的模式 | 仅更换左侧列表，保留右侧当前内容 |
| 点击标题、右键点击记录或点 `…` | 打开会话菜单，可重命名、固定、取消固定或删除。标题获得焦点时可按 F2 改名 |
| 打开设置或弹窗 | 内嵌网页让出显示区域，关闭后返回原来的会话 |
| 点「Gemini 额度」 | 查看当前登录账号的用量。侧栏显示剩余比例，网页数据不可用时显示提示 |
| 使用已安装的兼容桌宠 | 保留右下角交互。无需安装桌宠也能使用切换按钮 |

**会话管理会操作真实的 Gemini 账号。** 删除或重命名前请核对弹窗中的目标。切换列表不会发送消息。关闭应用、刷新网页或打开其他会话前请先保存重要草稿。

## 更新、移除与排错

- **应用内更新**　使用 Antigravity 的「重启更新」。仅在识别到支持的 Windows 交互式更新流程时，工具才会在安装结束后尝试恢复侧栏并重开客户端。不会添加开机启动项、计划任务或修改快捷方式。
- **手动安装或更新后按钮消失**　退出客户端，重新运行管理工具。版本或校验不匹配时保留原文件，切勿拿旧版 `app.asar` 覆盖新版。其他插件须独立安装，迁移仅对少数已验证的本地备份生效。
- **移除**　退出客户端，重新打开安装时的管理工具，选中同一份 `Antigravity.exe`，点「移除切换按钮」。工具会移除恢复入口并还原对应版本的备份。移除工具不会删除云端聊天。
- **备份位置**　`%LOCALAPPDATA%\AntigravityInlineGemini` 内保存应用资源备份、辅助程序和 `recovery.log`。移除或恢复前请保留这个目录。向他人求助时请勿公开原始日志、资源包或个人资料目录。

## 登录与隐私

Gemini 在独立的本地浏览器分区中运行，登录状态由客户端保存。工具读取网页上已加载的会话标题、当前会话标识、菜单选项和可用的用量信息。额度卡会在前台按需刷新。聊天和会话管理请求由 Gemini 网页处理，使用对应 Google 账号的服务与额度。

项目不提供跨应用记忆同步，不会把对话追加到另一个应用的输入框，也不需要填写 API 密钥。关闭或移除切换按钮不会自动退出 Google 账号。共用电脑时请先在内嵌网页中退出账号。

## 从源码构建

在 Windows x64 上安装 .NET Framework 4.x 及其 C# 编译器。在仓库根目录打开 PowerShell。

~~~powershell
.\build.ps1
~~~

输出为 `dist\AntigravityGeminiSwitcher.exe`。构建只生成文件，不会安装或重开客户端。脚本将 `source/hub/` 中按功能拆分的脚本合并为一个沙箱预加载脚本，再将它与其余资源嵌入管理工具。

## 离线测试

安装与还原测试需要 Node.js 20 或更新版本和允许运行本地脚本的 PowerShell。优先使用 PowerShell 7。测试使用临时目录中的模拟客户端和合成资源。界面测试另需本机 Electron 运行程序，开发时使用 Electron 43.3.0。网页和额度响应均由本地测试数据提供。

~~~powershell
.\build.ps1
.\build.ps1 -TestBuild
node .\tests\installer.cjs
.\tests\ui.ps1 -Electron 'C:\path\to\electron.exe'
~~~

安装测试覆盖自动安装、校验失败、中文路径、重复安装、退出等待、取消和原样还原。`-TestBuild` 生成专用于测试的 `Manager-test.exe`。发布时只使用常规构建。界面测试覆盖独立切换、同名会话、过时菜单、重命名与取消、草稿、设置、额度和桌宠。

## English quick start

**Agent install** — Send [this repository](https://github.com/ITQAQTI/antigravity-gemini-switcher) to a local Windows x64 agent and ask it to follow [AGENTS.md](AGENTS.md). Run `.\install.ps1` from a checkout or the release ZIP. Use `-Status` to verify. If the client is running, save your work and exit normally within six hours. Reopen it with your usual shortcut after installation.

1. Save your work and quit Antigravity. Download and extract the [Windows x64 build](https://github.com/ITQAQTI/antigravity-gemini-switcher/releases/latest/download/AntigravityGeminiSwitcher-win-x64.zip).
2. Open `AntigravityGeminiSwitcher.exe`, select the installed `Antigravity.exe`, verify the location and click **安装切换按钮**. The manager backs up and patches `resources/app.asar`. Its interface is in Chinese.
3. Open Antigravity normally and select **Gemini** at the top left. Sign in on the embedded website. Chat actions affect the signed-in account.
4. To uninstall, quit Antigravity, run the same manager and choose **移除切换按钮**. Keep `%LOCALAPPDATA%\AntigravityInlineGemini` for recovery.

This is an unofficial, unsigned utility. Compatibility depends on the desktop client and the Gemini website. No Google software, third-party extensions, session data or credentials are bundled.
