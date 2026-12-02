# 🎵 Flexbar Cider 插件

在 Flexbar 上查看 Cider 专辑封面和实时播放进度，控制播放、音量、聆听模式和播放开关。

[![最新版本](https://img.shields.io/github/v/release/AzureSonw/flexbar-plugin-cider?label=release&color=5865f2)](https://github.com/AzureSonw/flexbar-plugin-cider/releases/latest) [![Cider 4.0](https://img.shields.io/badge/Cider-4.0-ec4899)](#-快速开始) [![FlexDesigner 2.2.2+](https://img.shields.io/badge/FlexDesigner-2.2.2%2B-5865f2)](#-快速开始) [![Windows 11](https://img.shields.io/badge/Windows-11-0078d4)](#-下载与平台支持) [![macOS 15+ 实验性支持](https://img.shields.io/badge/macOS-15%2B%20experimental-6b7280)](#-下载与平台支持) [![MIT 许可证](https://img.shields.io/badge/license-MIT-22c55e)](LICENSE)

[English](README.md) · 当前版本：[v2.3.0](https://github.com/AzureSonw/flexbar-plugin-cider/releases/tag/v2.3.0)

## ✨ 功能

- **🎵 Now Playing：** 显示专辑封面、Unicode 歌名和歌手，歌手下方的实时进度条随按键宽度调整。进度条仅供显示，点击按键任意位置可播放或暂停。
- **⏯️ 播放控制：** 上一首、播放/暂停、下一首。播放/暂停键的图标跟随 Cider：播放时显示暂停图标，暂停时显示播放图标。
- **🎨 外观设置：** 可开关的封面播放/暂停图标、自定义进度条颜色，以及系统字体和字号选择。
- **🔊 音量：** 原生滑块控制 Cider 的播放音量，并同步 Cider 内的音量变化。
- **🎧 聆听模式：** 按 **Off → Gaming → Unwind → Cozy → Off** 循环，或用独立按钮直接选择模式。五个按钮均与 Cider 同步。
- **🔀 播放开关：** Shuffle、Loop、Smart Queue Optimizer 和 Autoplay（∞）按钮显示 Cider 的当前状态，并同步 Cider 内的修改。

## 🚀 快速开始

需要 Flexbar，以及安装在同一台电脑上的 **Cider 4.0** 和 **FlexDesigner 2.2.2+**。

1. 从 Releases 下载[对应平台的安装包](#-下载与平台支持)。
2. 通过 FlexDesigner 的插件管理器安装 `.flexplugin` 文件。
3. 按下方教程[创建并复制 Cider token](#-获取-cider-api-token)。
4. 打开 **FlexDesigner → Settings → Application → Cider**（设置 → 应用 → Cider），将 token 粘贴到 **Cider API Token**。
5. 点击 **TEST CONNECTION**，确认显示 **Connected to Cider**，再点击 **SAVE TOKEN**。
6. 从按键库添加 Cider 控件到布局，保存并上传到 Flexbar。

## 🔑 获取 Cider API Token

### 在 Cider 中

1. 打开 **Cider → 设置 → 连接**。
2. 找到 **外部应用** 下的 **WebSockets API**，保持 API 服务启用。
3. 点击 **Manage External Application Access to Cider**。
4. 点击 **新建** 创建 token。
5. 在新建的条目上点击 **拷贝**。

### 在 FlexDesigner 中

1. 打开 **Settings → Application → Cider**（设置 → 应用 → Cider）。
2. 将复制的 token 粘贴到 **Cider API Token**。
3. 点击 **TEST CONNECTION**，确认显示 **Connected to Cider**。
4. 点击 **SAVE TOKEN**，保存后生效。

连接测试不会自动保存 token。请妥善保管 token，并在使用插件时保持 Cider 运行。

## 🎨 Now Playing 外观设置

打开 **FlexDesigner → Settings → Application → Cider**（设置 → 应用 → Cider），向下找到 **Now Playing Appearance**。

| 设置 | 功能 |
| --- | --- |
| Show Play/Pause Overlay | 默认开启。播放时显示暂停图标，暂停时显示播放图标；关闭后仍可点击按键切换播放状态。 |
| Auto-hide Play/Pause Overlay | 默认关闭。开启后，图标在初始化或播放状态改变时出现，经过设定时间后隐藏。 |
| Hide Overlay After | **1–30 秒的整数**，默认 **3 秒**；需同时开启图标显示与自动隐藏。 |
| Timeline Color | 设置进度条已播放部分的颜色，默认为白色。 |
| Now Playing Font | 选择电脑上已安装的字体，或 **System Default**；只用于歌名和歌手。 |
| Now Playing Font Size | 将歌名字号设为 **12–30 px**，留空则沿用按键字号；歌手文字会自动调整以适应空间。 |

点击字体设置下方的 **SAVE APPEARANCE** 即可立即应用，无需重新连接 Cider 或上传布局。**Cider Connection** 中的 **SAVE TOKEN** 仅保存连接 Token；两个区域均保留另一区域已保存的值。所选字体不可用时会回退到系统默认字体。

开启自动隐藏后，使用任一播放/暂停控件，或直接在 Cider 中切换播放状态，都会显示对应图标并重新计时。图标隐藏后仍可点击按键切换播放状态。

## 🎛️ 可用控制

| 控件 | 功能 |
| --- | --- |
| Now Playing | 显示封面、歌名/歌手和播放进度；点击可播放或暂停。 |
| Previous | 上一首。 |
| Play/Pause | 切换播放或暂停。图标跟随 Cider：播放时显示暂停图标，暂停时显示播放图标。无法读取状态（停止、Cider 未运行）时恢复布局里原本的样式，包括自定义图片和隐藏图标的设置。 |
| Next | 下一首。 |
| Volume | 调整 Cider 的播放音量，范围为 0–100%。 |
| Listening Mode | 按 Off → Gaming → Unwind → Cozy → Off 循环。 |
| Listening Mode - Off | 直接选择 Off。 |
| Listening Mode - Gaming | 直接选择 Gaming。 |
| Listening Mode - Unwind | 直接选择 Unwind。 |
| Listening Mode - Cozy | 直接选择惬意模式，模拟温暖的咖啡馆听感。 |
| Shuffle | 开启或关闭随机播放。 |
| Loop | 切换 Cider 的循环模式，显示 Loop Off、Loop All 或 Loop One。 |
| Smart Queue Optimizer | 开启或关闭智能队列优化，需要在 Cider 中开启 Automix。 |
| Autoplay | 开启或关闭自动连播（∞）：队列播完后 Cider 继续播放推荐内容。 |

循环按钮显示当前模式，独立按钮用蓝色背景高亮当前模式。Off 使用 `close-box-outline`，Gaming 使用 `gamepad-variant-outline`，Unwind 使用 `bed-king-outline`，Cozy（惬意）使用咖啡杯图标 `coffee-outline`。

Shuffle、Loop、Smart Queue Optimizer 和 Autoplay 开启时显示蓝色背景，在 Cider 内修改后约 3 秒内同步。Cider 拒绝切换时，按键保持显示 Cider 的实际状态。Cider 正在优化队列时，Smart Queue Optimizer 显示 **Optimizing**。

进度条不能拖动或跳转播放位置；时间信息不可用或按键过窄时会隐藏。调整 Now Playing 宽度后，请应用修改并上传布局。

## 📦 下载与平台支持

从[最新 Release](https://github.com/AzureSonw/flexbar-plugin-cider/releases/latest) 下载：

| 平台 | 安装包 |
| --- | --- |
| Windows 11 x64 | [com.sonw.cider.flexplugin](https://github.com/AzureSonw/flexbar-plugin-cider/releases/latest/download/com.sonw.cider.flexplugin) |
| macOS 15+ Apple Silicon | [com.sonw.cider.macos-arm64.flexplugin](https://github.com/AzureSonw/flexbar-plugin-cider/releases/latest/download/com.sonw.cider.macos-arm64.flexplugin) |
| macOS 15+ Intel | [com.sonw.cider.macos-x64.flexplugin](https://github.com/AzureSonw/flexbar-plugin-cider/releases/latest/download/com.sonw.cider.macos-x64.flexplugin) |

macOS 为**实验性支持**：两种架构均通过 CI 检查，实体 Flexbar 测试目前仅在 Windows 上完成。macOS 用户可能需要从 GitHub 手动下载对应安装包。

安装包应匹配 FlexDesigner 的运行架构：通过 Rosetta 运行 Intel 版 FlexDesigner 时，请选择 Intel 包。

## 🔧 故障排查

| 问题 | 处理方法 |
| --- | --- |
| 连接测试失败 | 保持 Cider 运行，检查 **Settings → Connectivity → External Applications → RPC Server**。从 **Manage External Application Access to Cider** 重新复制 token，正确粘贴并测试后，点击 **SAVE TOKEN**。另外请确认安装包与平台和架构匹配：例如 macOS 安装了 Windows 版安装包，或下载了错误的 macOS 架构版本，也可能导致连接测试失败。 |
| 显示 **Set Cider Token** | 在 **FlexDesigner → Settings → Application → Cider** 中配置并保存 token。 |
| 更新似乎没有生效 | 保存并上传布局，然后重启 FlexDesigner，清理仍在运行的旧链接后端。 |
| 部分字符缺失 | 安装对应语言的系统字体；插件不附带字体。 |
| Smart Queue Optimizer 无法切换 | 在 Cider 中开启 Automix，并确认 token 具有 Queue 权限。 |

## 🛠️ 从源码构建

使用 **Node.js 20.20.2**（见 [.node-version](.node-version)）和 npm，在仓库目录运行：

```sh
npm ci
npm test
npm run build
npm run plugin:validate
npm run plugin:pack
```

请在目标系统及架构上构建，Canvas 原生组件与平台相关。输出文件为 `com.sonw.cider.flexplugin`；正式发布会分别构建 Windows x64、macOS arm64 和 macOS x64 安装包。

## 📁 项目结构

| 文件 | 用途 |
| --- | --- |
| [src/plugin.js](src/plugin.js) | FlexDesigner 集成与控件操作。 |
| [src/musicControl.js](src/musicControl.js) | 与 Cider 通信并获取封面。 |
| [src/canvasRenderer.js](src/canvasRenderer.js) | 绘制 Now Playing。 |
| [manifest.json](com.sonw.cider.plugin/manifest.json) | 插件信息与控件定义。 |
| [ui/global_config.vue](com.sonw.cider.plugin/ui/global_config.vue) | Token 设置与连接测试。 |

## 📄 许可证与参考

[MIT License](LICENSE) · © 2026 Sonw。安装包包含项目及第三方许可证说明。

[Flexbar SDK](https://flexdocumentation.readthedocs.io/en/latest/sdk/index.html) · [YouTube Music 插件 — README 风格参考](https://github.com/MrCodeEU/Flexbar-Plugin-Youtube-Music-Desktop-App)
