# Antigravity Gemini Switcher

**在同一个 Antigravity 窗口里使用 Gemini 网页版。** 左上角切换会话列表，右侧继续显示当前工作。选中一条记录或新建会话时，右侧才切换。

[下载 Windows x64 版](https://github.com/ITQAQTI/antigravity-gemini-switcher/releases/latest/download/AntigravityGeminiSwitcher-win-x64.zip) · [所有版本与校验值](https://github.com/ITQAQTI/antigravity-gemini-switcher/releases) · [更新记录](CHANGELOG.md) · [MIT](LICENSE)

**v3.0.0 从 Windows 开始菜单的「Antigravity + Gemini」启动。** 安装只新增独立入口，原快捷方式和客户端文件保持原样。升级后第一次使用，请先保存工作并完全退出已运行的 Antigravity。

## 让 Agent 帮你安装

把这句话发给**能在你这台 Windows x64 电脑上执行命令的 Agent**。如果你们已约定发链接代表安装，直接发仓库链接即可。

> 请按 AGENTS.md 安装或升级这个项目，保留我的原快捷方式，装好后检查结果。https://github.com/ITQAQTI/antigravity-gemini-switcher

[Agent 安装说明与命令](AGENTS.md) · [查看安装脚本](install.ps1)

工具会查找本机的 Antigravity，核对版本并验证安装结果。已打开的窗口可以继续使用。安装不会主动重启应用，Gemini 登录由你在内嵌网页完成。

在解压包或仓库根目录中也可以运行 `.\install.ps1`。只检查用 `.\install.ps1 -Status`。如果设备限制脚本运行，可按 [AGENTS.md](AGENTS.md) 使用校验过的 EXE。

## 三项变化

| 功能 | 你会看到什么 |
| --- | --- |
| 独立启动 | 切换器保存在用户目录。从新入口打开时加载到当前进程，无需改写 `Antigravity.exe`、`resources\app.asar` 或已有快捷方式 |
| Gemini 后台预加载 | 默认在本地工作区侧栏就绪后，窗口可见时后台加载一次。第一次切换复用同一个网页，不抢焦点。可取消勾选或使用 `.\install.ps1 -NoPreload` 改为首次切换时加载 |
| 主题同步 | 侧栏、内嵌聊天和额度详情跟随客户端的浅色或深色外观。切换时不会刷新网页或改写 Google 账号的主题设置 |

重新开启预加载用 `.\install.ps1 -Preload`。设置从下一次增强版启动生效。只运行安装命令会保留已有的预加载偏好。

## 功能预览

A community-built Windows utility for opening Gemini inside Antigravity. Switch the sidebar without losing your current view. Select a chat to switch the main pane.

| 切换列表与会话标题 | 深色侧栏 | 浅色侧栏 |
| --- | --- | --- |
| <img src="docs/switch.png" width="256" alt="左上角的 Gemini 和 Antigravity 切换菜单"><br><br><img src="docs/heading.png" width="215" alt="可点击的 Gemini 会话名"> | <img src="docs/sidebar.png" width="256" alt="深色模式的 Gemini 最近会话、搜索和菜单"> | <img src="docs/light.png" width="256" alt="同一组 Gemini 记录切换到浅色模式"> |

预览图由组件在本地测试界面中生成，使用虚构会话。

## 手动安装与使用

需要 **Windows x64、已安装的 Antigravity 桌面客户端和 Gemini 网页访问权限**。本项目为未签名的第三方工具，与 Google 无隶属关系。请核对下载来源与发布页的 SHA-256。请遵守设备和组织的安全策略。

1. 下载并解压 Windows x64 压缩包，打开 `AntigravityGeminiSwitcher.exe`。
2. 选择本机安装目录中的 **Antigravity.exe**，核对显示的路径和版本。首次安装默认勾选「工作区就绪后在后台预加载 Gemini」。
3. 点击「安装独立入口」。已安装时可更新入口或保存设置。
4. 保存工作并正常退出所有已打开的 Antigravity 窗口，点击「启动增强版」或从 Windows 开始菜单打开 **Antigravity + Gemini**。
5. 点左上角模式名称，选择「Gemini」。首次使用按网页提示登录。选中一条记录或点「新建会话」就能在原窗口内使用 Gemini。

| 操作 | 结果 |
| --- | --- |
| 切换左上角的模式 | 仅更换左侧列表，保留右侧当前内容 |
| 点击标题、右键点击记录或点 `…` | 打开会话菜单，可重命名、固定、取消固定或删除。标题获得焦点时可按 F2 改名 |
| 打开设置或弹窗 | 内嵌网页让出显示区域，关闭后返回原来的会话 |
| 点「Gemini 额度」 | 查看当前登录账号的用量。侧栏显示剩余比例，网页数据不可用时显示提示 |
| 使用已安装的兼容桌宠 | 保留右下角交互。无需安装桌宠也能使用切换按钮 |

**会话管理会操作真实的 Gemini 账号。** 删除或重命名前请核对弹窗中的目标。切换列表不会发送消息。关闭应用、刷新网页或打开其他会话前请先保存重要草稿。

## 更新与移除

- **从 2.x 升级**　新入口遇到能核实来源的旧版时，只在本次运行中停用旧按钮及旧版恢复逻辑。旧文件、备份、汉化和其他插件保持原样。原快捷方式仍按原来的配置启动。3.0 不会还原过去被修改过的文件。若需完全移除 2.x，请按[旧版说明](https://github.com/ITQAQTI/antigravity-gemini-switcher/tree/v2.7.0#更新移除与排错)使用对应版本的管理工具，并保留原备份。
- **客户端升级**　独立入口留在客户端目录之外。通过增强入口运行时，若识别到受支持的 Windows「重启更新」流程，启动器会等待更新后尝试重新加载。其他情况沿用官方更新流程。若自动打开了普通窗口，请保存并退出，再从新入口启动。要更换安装位置，请先用管理工具移除原路径的独立入口。
- **没有按钮**　确认已完全退出旧窗口且使用了新入口。新版客户端若改变本地工作区接口或禁用调试，可能暂时无法加载。请使用原快捷方式并等待兼容版，勿用旧资源覆盖新版。
- **移除 3.0**　退出增强版，用发布包中同一版本的管理工具选择同一份 `Antigravity.exe`，点「移除入口」，也可用 `.\install.ps1 -Uninstall`。移除本版启动器和开始菜单入口，保留登录数据、旧版文件和云端聊天。

## 启动与隐私

安装器将组件保存到 `%LOCALAPPDATA%\AntigravityGeminiSwitcher`，不注册服务、计划任务或开机启动项。增强入口只启动选定的客户端。启动时短暂启用绑定在 `127.0.0.1` 随机端口上的 Node 调试接口，通过子进程专用管道获取地址，核对进程与路径后加载本地组件，随即关闭接口。调试接口具备控制进程的能力，请只在可信的本机环境使用。若提示加载失败，请保存并完全退出本次客户端。启动器在会话中继续处理输出，客户端退出后结束或完成受支持的更新重开。

开启预加载会在你点开 Gemini 前连接 Google 并占用一定内存。想延后连接时请关闭预加载。网页使用独立的持久化浏览器分区。工具读取网页已加载的会话标题、当前会话标识、菜单选项和可用的用量信息。额度由 Gemini 网页提供，受账号、地区和网页版本影响。

无需 API 密钥。没有跨应用记忆同步，也不会把对话追加到另一个应用的输入框。移除切换器不会自动退出 Google 账号。共用电脑时请先在内嵌网页退出账号。

## 从源码构建与离线测试

在 Windows x64 上使用 .NET Framework 4.x 的 C# 编译器和 PowerShell。运行 `.\build.ps1` 后可直接使用 `dist\AntigravityGeminiSwitcher.exe`。构建不会安装或启动客户端。`install.ps1` 仅接受本仓库发布版的哈希值，自行编译的二进制请直接使用。

测试另需 Node.js 20 或更新版以及独立的 Electron 运行程序。

~~~powershell
.\build.ps1
.\build.ps1 -TestBuild
node .\tests\installer.cjs
.\tests\ui.ps1 -Electron 'C:\path\to\electron.exe'
node .\tests\launch.cjs 'C:\path\to\electron.exe'
~~~

安装测试在临时目录检验真实 Windows 快捷方式、中文路径、重复安装、散列校验、预加载开关与移除。界面测试覆盖侧栏、聊天标题与草稿、弹窗、额度、桌宠及主题变化。启动测试使用合成的 Electron 应用包，检查后台加载次数、工作区重载、临时接口关闭和模拟更新重开。`Manager-test.exe` 仅用于测试。

3.0 已在 Antigravity 2.41.2 上做只读兼容性检查，另用隔离的运行程序及 Electron 43.3.0 测试。网页和更新均由测试数据模拟，实际登录与官方在线更新仍取决于环境。下载包不包含客户端、第三方插件或账号数据。

## English quick start

Install on Windows x64 with a local agent using [AGENTS.md](AGENTS.md), or extract the [release ZIP](https://github.com/ITQAQTI/antigravity-gemini-switcher/releases/latest/download/AntigravityGeminiSwitcher-win-x64.zip), open `AntigravityGeminiSwitcher.exe`, select the installed `Antigravity.exe` and click **安装独立入口**. Save your work, fully quit Antigravity and open **Antigravity + Gemini** from the Start menu. Switch lists at the top left and select a chat to switch the main pane.

This unofficial, unsigned launcher leaves client files and existing shortcuts intact. It briefly uses a loopback Node inspector during startup, then closes it. Gemini preloads by default and follows the host theme. Use `.\install.ps1 -NoPreload` for on-demand loading. Quit the enhanced session and use `.\install.ps1 -Uninstall` to remove the current launcher.

## 致谢

独立启动、预加载与主题跟随的使用体验参考了 [L245T/antigravity-plugin](https://github.com/L245T/antigravity-plugin) 和其上游 [Riccardo-Vecchi/antigravity-plugin](https://github.com/Riccardo-Vecchi/antigravity-plugin)。本项目独立实现 Windows 启动器及侧栏切换逻辑。
