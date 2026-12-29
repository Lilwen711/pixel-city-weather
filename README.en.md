<p align="center">
  <img src="./docs/assets/app-icon.png" width="84" alt="Pixel City Weather Logo" />
</p>

<h1 align="center">Pixel City Weather</h1>

<p align="center">
  A pixel-art multi-city live weather app inspired by <strong>4-Ink Risograph</strong> printing.<br/>
  Available as a <strong>Web App</strong> and a <strong>Cross-Platform Lightweight Desktop Widget (Tauri 2 · Windows / macOS / Linux)</strong> — zero API key required.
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
  <a href="https://lilwen711.github.io/pixel-city-weather/">🌐 Live Demo</a> ·
  <a href="https://github.com/Lilwen711/pixel-city-weather/releases">⬇️ Releases</a> ·
  <a href="./docs/DEPLOY.md">🛠️ Self-Hosting & Proxy Guide</a> ·
  <a href="./README.md">📖 简体中文</a>
</p>

<p align="center">
  <img src="./docs/assets/hero-demo.gif" width="740" alt="Pixel City Weather live demo: Beijing dawn-to-night sun/moon cycle, plus Tokyo thunderstorm, Reykjavik snow, Hangzhou mist, and Hong Kong wind" />
</p>

## 🖼️ Screenshots

| Translucent Desktop Widget & 4-Ink Context Menu | Multi-City Gallery |
| :---: | :---: |
| ![Desktop Widget](./docs/assets/desktop-widget.png) | ![Multi-City Gallery](./docs/assets/city-gallery.png) |

## ✨ Highlights

- **4-Ink Risograph Live Weather Engine**: Dynamically renders clear skies, clouds, fog, rain, thunderstorms, snow, and wind driven by real solar altitude and lunar phases. Scrub the 24-hour timeline to preview day-to-night color transitions.
- **27 Hand-Crafted Pixel City Landmarks**:
  - **Desktop Widget** focuses on 20 major Chinese cities by default for daily desktop glancing;
  - **Web Edition** unlocks 7 iconic international landmarks (Tokyo, Kyoto, New York, Paris, Sydney, Reykjavik, Scottish Highlands) with a multi-city comparison gallery and global city search.
- **Unified Pixel UI & Bundled Fonts**: Ships offline with [Fusion Pixel 12px Proportional SC](https://github.com/TakWolf/fusion-pixel-font) and [Hedvig Letters Sans](https://fonts.google.com/specimen/Hedvig+Letters+Sans) (zero external font CDN requests). Menus, modals, and toasts dynamically adapt to the active card's 4-ink palette.
- **Zero-Config Startup**: Uses the free, keyless [Open-Meteo](https://open-meteo.com/) API by default, with one-click **Offline Demo** fallback when disconnected and optional QWeather proxy integration ([Self-Hosting Guide](./docs/DEPLOY.md)).

### Desktop Platform Support

| OS | Frameless Transparent Widget & Tray | Always-on-Top | Launch at Login | Desktop Bottom Layer |
| :--- | :---: | :---: | :---: | :---: |
| **Windows** | ✅ | ✅ | ✅ (Registry) | ✅ (`Win+D` persist) |
| **macOS** | ✅ | ✅ | 🧪 Experimental (pending device QA) | 🧪 Experimental (pending device QA) |
| **Linux** | ✅ | ✅ | 🧪 Experimental (pending device QA) | — (hidden automatically) |

## 🚀 Quick Start

### 1. Web App (Zero API Key)

Prerequisites: **Node.js 20.19+** (`.nvmrc` included)

```bash
git clone https://github.com/Lilwen711/pixel-city-weather.git
cd pixel-city-weather
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.  
To preview completely offline without network requests, click **Offline Demo** on the error card or set `VITE_WEATHER_PROVIDER=demo` in `.env.local`.

### 2. Desktop App (Tauri 2)

Install platform prerequisites alongside **Node.js 20.19+** and **[Rust 1.77+ & Cargo](https://rustup.rs/)**:

- **Windows**: Install [Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (*Desktop development with C++* workload) to provide `link.exe`. WebView2 is pre-installed on Windows 10/11.
- **macOS**: Run `xcode-select --install`.
- **Linux (Ubuntu / Debian)**:
  ```bash
  sudo apt update && sudo apt install -y \
    build-essential pkg-config libssl-dev \
    libwebkit2gtk-4.1-dev libayatana-appindicator3-dev \
    libgtk-3-dev librsvg2-dev
  ```

Run or build the clean open-source desktop package:

```bash
# Development mode
npm run desktop:dev

# Production installer (clean OSS mode, strips any local private env)
npm run desktop:build:oss
```

## 🛠️ Self-Hosting & Optional QWeather Proxy

For Nginx static hosting, HTTPS / PWA setup, server-side cached QWeather reverse proxy templates, and release build workflows, see **[docs/DEPLOY.md](./docs/DEPLOY.md)**.

## 📄 License

Released under the [MIT License](./LICENSE).  
Fonts: [Fusion Pixel 12px Proportional SC](https://github.com/TakWolf/fusion-pixel-font) (SIL OFL 1.1) and [Hedvig Letters Sans](https://fonts.google.com/specimen/Hedvig+Letters+Sans) (SIL OFL 1.1).
