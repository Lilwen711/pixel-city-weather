<p align="center">
  <img src="./docs/assets/app-icon.png" width="84" alt="Pixel City Weather Logo" />
</p>

<h1 align="center">Pixel City Weather · 像素城市天气</h1>

<p align="center">
  一款受 <strong>4-Ink Risograph（四色孔版印刷）</strong> 启发的像素风多城市实时天气应用<br/>
  支持 <strong>Web 网页端</strong> 与 <strong>跨平台轻量桌面小窗（Tauri 2 · Windows / macOS / Linux）</strong>，默认免 Key 开箱即用
</p>

<p align="center">
  <a href="https://github.com/Lilwen711/pixel-city-weather/actions/workflows/ci.yml"><img src="https://github.com/Lilwen711/pixel-city-weather/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://lilwen711.github.io/pixel-city-weather/"><img src="https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0e7490?style=flat-square" alt="Live Demo" /></a>
  <a href="https://github.com/Lilwen711/pixel-city-weather/releases"><img src="https://img.shields.io/badge/Download-Releases-1f6feb?style=flat-square" alt="Releases" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="License: MIT" /></a>
  <a href="https://v2.tauri.app/"><img src="https://img.shields.io/badge/Desktop-Tauri%202-24C8D8?style=flat-square" alt="Tauri 2" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/Web-React%2019-61DAFB?style=flat-square" alt="React 19" /></a>
</p>

<p align="center">
  <a href="https://lilwen711.github.io/pixel-city-weather/">🌐 在线体验</a> ·
  <a href="https://github.com/Lilwen711/pixel-city-weather/releases">⬇️ 下载桌面端</a> ·
  <a href="./docs/DEPLOY.md">🛠️ 自托管与和风反代指南</a> ·
  <a href="./README.en.md">📖 English</a>
</p>

<p align="center">
  <img src="./docs/assets/hero-demo.gif" width="740" alt="Pixel City Weather 动态演示：北京晨午暮夜四时段日月轨迹与东京雷暴、雷克雅未克暴雪、杭州晨雾、香港大风" />
</p>

## 🖼️ 界面一览

| 桌面轻透小窗与 4-Ink 像素菜单 | 多城地标对比画廊（Gallery） |
| :---: | :---: |
| ![桌面轻透小窗](./docs/assets/desktop-widget.png) | ![多城对比画廊](./docs/assets/city-gallery.png) |

## ✨ 核心特性

- **四色孔版印刷动态实景**：根据实时太阳高度角、月相与天气状况，动态渲染晴、多云、阴、雾、雨、雷暴、雪与大风；拖动底部 24 小时时间轴即可预览全天昼夜色彩渐变。
- **27 座手绘像素城市地标**：
  - **桌面小窗**默认聚焦 20 座中国核心城市（北上广深、香港及 15 座新一线），贴合日常桌面常驻看天气习惯；
  - **网页端**额外收录 7 座国际经典地标（东京、京都、纽约、巴黎、悉尼、雷克雅未克、苏格兰高地），支持多城画廊同屏对比与全球城市搜索。
- **同源像素 UI 与离线字体**：内置开源中文像素字体 [Fusion Pixel 12px Proportional SC](https://github.com/TakWolf/fusion-pixel-font)（零外网字体依赖），右键菜单、城市搜索弹窗与提示气泡实时跟随当前天气 4 色墨水换肤。
- **免 Key 开箱即用**：默认使用免费免 Key 的 [Open-Meteo](https://open-meteo.com/)；断网或接口超时可一键进入内置**离线演示**，也可按需扩展和风天气（见 [部署文档](./docs/DEPLOY.md)）。

### 桌面端跨平台支持

| 平台 | 无边框透明小窗 & 托盘 | 置顶显示 | 开机自动启动 | 贴桌面底层 |
| :--- | :---: | :---: | :---: | :---: |
| **Windows** | ✅ | ✅ | ✅（注册表） | ✅（`Win+D` 保留） |
| **macOS** | ✅ | ✅ | 🧪 实验支持（待实机验证） | 🧪 实验支持（待实机验证） |
| **Linux** | ✅ | ✅ | 🧪 实验支持（待实机验证） | —（自动隐藏） |

<details>
<summary>⚙️ 工程与交互细节（点击展开）</summary>

- **Windows 原生体验优化**：Win32 `WM_SIZING` 实时锁定卡片比例、跨异构 DPI 多屏防越界拖拽、拔屏自动拉回主屏、后台隐藏至托盘后 0Hz 停帧节能。
- **弱网与休眠恢复**：`localStorage` 离线缓存热启动、校园网认证页劫持识别、系统休眠唤醒自动同步、断网指数退避重连，以及 PWA 静态资源离线缓存。
- **时间轴自动复位**：滑动浏览其他时段后，3 秒无操作自动平滑回归当前实时小时。

</details>

## 🚀 快速开始

### 1. 网页版（推荐，无需 API Key）

前置要求：**Node.js 20.19+**（已内置 `.nvmrc`）

```bash
git clone https://github.com/Lilwen711/pixel-city-weather.git
cd pixel-city-weather
npm install
npm run dev
```

启动后在浏览器打开 `http://localhost:5173` 即可体验。  
若处于完全离线环境，可直接在报错卡片点击 **离线演示**，或在 `.env.local` 中设置 `VITE_WEATHER_PROVIDER=demo` 进入纯离线演示模式。

### 2. 桌面端本地运行与打包

先安装对应系统的 Tauri 2 构建前置工具（Node.js 20.19+ 与 [Rust 1.77+ & Cargo](https://rustup.rs/) 为三端通用）：

- **Windows**：安装 [Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)（勾选“使用 C++ 的桌面开发”工作负载，否则会报 `link.exe not found`）；Win10/11 已自带 WebView2。
- **macOS**：运行 `xcode-select --install` 安装 Xcode Command Line Tools。
- **Linux（Ubuntu / Debian）**：
  ```bash
  sudo apt update && sudo apt install -y \
    build-essential pkg-config libssl-dev \
    libwebkit2gtk-4.1-dev libayatana-appindicator3-dev \
    libgtk-3-dev librsvg2-dev
  ```

然后启动或打包纯净开源版桌面应用：

```bash
# 开发模式启动桌面小窗
npm run desktop:dev

# 打包当前系统安装包（强制纯净开源模式，零私有配置残留）
npm run desktop:build:oss
```

## 🛠️ 自托管部署与和风天气接入

如需自建网页托管（Nginx / HTTPS）、接入和风天气（QWeather）并配置服务端缓存与防刷反向代理，或了解维护者发布构建命令（`build` / `build:oss`），请参阅独立指南：

👉 **[docs/DEPLOY.md](./docs/DEPLOY.md)**

## 📁 项目结构

```text
src/
  components/   # 天气卡片、像素右键菜单、城市搜索弹窗、画廊、像素图标集
  data/         # 27 座内置城市配置与离线演示数据
  engine/       # 4-Ink 像素渲染引擎、天文轨迹、微交互帧循环、27 城地标场景
  lib/          # 桌面端跨平台无边框窗口拖拽桥接
  services/     # 双源天气请求、离线缓存、定位与城市搜索
src-tauri/      # Tauri 2 Rust 后端（窗口状态、多屏适配、系统托盘与平台能力）
deploy/         # Nginx 静态托管与和风天气防刷反代配置模板
docs/           # 展示素材与自托管部署文档
```

## 📄 开源协议

本项目基于 [MIT License](./LICENSE) 开源。  
中文字体使用 [Fusion Pixel 12px Proportional SC](https://github.com/TakWolf/fusion-pixel-font)（SIL OFL 1.1），英文字体使用 [Hedvig Letters Sans](https://fonts.google.com/specimen/Hedvig+Letters+Sans)（SIL OFL 1.1）。
