<p align="center">
  <img src="./app-icon.png" width="84" alt="Pixel City Weather Logo" />
</p>

<h1 align="center">Pixel City Weather · 像素城市天气</h1>

<p align="center">
  一款受 <strong>4-Ink Risograph（四色孔版印刷）</strong> 启发的像素风多城市实时天气应用，同时支持 <strong>Windows 超轻量桌面小窗（Tauri 2）</strong> 与 <strong>浏览器网页版</strong>。
</p>

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Tauri 2](https://img.shields.io/badge/Desktop-Tauri%202-24C8D8.svg)](https://v2.tauri.app/)
[![React 19](https://img.shields.io/badge/Web-React%2019-61DAFB.svg)](https://react.dev/)

## ✨ 功能特性

- **4-Ink 像素实景渲染**：根据真实太阳高度角、月相与天气状况，动态渲染晴、多云、阴、雾、雨、雷暴、雪、大风与昼夜光影波动。
- **内置城市地标场景**：
  - **桌面端**：精选 20 座中国核心城市（北京、上海、深圳、广州、香港及 15 座新一线），支持中国城市在线搜索与系统定位。
  - **网页端**：额外开放 7 座国际经典场景（东京、京都、纽约、巴黎、悉尼、雷克雅未克、苏格兰高地），共 **27 城**并支持全球城市搜索。
- **同源像素 UI 体系**：内置开源简体中文像素字体 [Fusion Pixel 12px Proportional SC](https://github.com/TakWolf/fusion-pixel-font)（OFL-1.1，无外网字体依赖），右键菜单、切城弹窗与提示气泡均动态跟随当前卡片 4 色墨水切换。
- **超轻量 Windows 桌面体验**：
  - 无边框透明小窗，首次启动自动贴合主屏右下角，自动记忆位置、尺寸与层级（标准 / 置顶 / **贴桌面底层 `Win+D` 保留**）。
  - Win32 原生 `WM_SIZING` 实时锁定 `276:284` 等比缩放，跨异构 DPI 双屏无缝适配、拔屏自动拉回主屏。
  - 系统托盘动态显示实时天气提示、支持开机自启、3 秒无操作时间轴自动复位、后台隐藏真 `0Hz` 停帧节能。
- **双源可插拔天气架构**：
  - **开源默认**：[Open-Meteo](https://open-meteo.com/)（免费、免 Key、自带 15 分钟 `current` 实况校准）。
  - **可选升级**：[和风天气 QWeather](https://dev.qweather.com/)（支持直连或自建 Nginx 缓存反向代理隐藏 Key，失败时自动静默降级回 Open-Meteo）。
  - 内置 `localStorage` 离线缓存、校园网认证劫持识别、休眠唤醒与断网指数退避重连。

## 🚀 快速开始

### 环境要求
- Node.js 18+
- （仅桌面端构建）Rust & Cargo、Windows WebView2

### 1. 安装依赖并启动网页版
```bash
npm install
npm run dev
```
生产构建网页版：
```bash
npm run build
```

### 2. 启动或打包 Windows 桌面版
```bash
# 开发调试
npm run desktop:dev

# 打包发布版 (.exe 与 NSIS 安装包)
npm run desktop:build
```

## 🔧 可选：配置和风天气数据源

默认无需任何配置，开箱即用 Open-Meteo。如需接入和风天气实况源，请复制 [.env.example](./.env.example) 为 `.env.local` 并按注释填写：

```env
VITE_WEATHER_PROVIDER=qweather
VITE_QWEATHER_HOST=https://your-host.re.qweatherapi.com
VITE_QWEATHER_KEY=your_qweather_api_key
```

> 推荐在公开部署时使用自己的 Nginx 反向代理注入 `X-QW-Api-Key` 并开启缓存（参考 [deploy/nginx.conf](./deploy/nginx.conf)），避免在前端产物中暴露密钥。

## 📁 项目结构

```text
src/
  components/   # 天气卡片、像素右键菜单、城市搜索弹窗、画廊、像素图标集
  data/         # 20 座中国城市 + 7 座国际城市（网页端）与天气演示数据
  engine/       # 4-Ink 像素渲染引擎、天文轨迹、微交互帧循环、27 城地标场景
  lib/          # 桌面端无边框窗口拖拽桥接
  services/     # 双源天气请求、离线缓存、定位与城市搜索
src-tauri/      # Tauri 2 Rust 后端（Win32 子类化、多屏碰撞、托盘、开机自启、状态持久化）
deploy/         # Nginx 静态托管与可选缓存代理配置模板
```

## 📄 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
中文字体使用开源的 [Fusion Pixel 12px Proportional SC](https://github.com/TakWolf/fusion-pixel-font)（SIL OFL 1.1），英文字体使用 [Hedvig Letters Sans](https://fonts.google.com/specimen/Hedvig+Letters+Sans)（SIL OFL 1.1）。
