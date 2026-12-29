# 自托管部署、和风天气接入与发布指南

本文档面向需要**公开部署网页版**、**接入和风天气（QWeather）** 或 **构建对外 Release 安装包** 的运维与维护者。普通开发者本地试用请直接查看 [README.md](../README.md)。

---

## 1. 环境变量与数据源模式

复制根目录 [.env.example](../.env.example) 为 `.env.local`（`.env` 与 `.env.*` 均已被 `.gitignore` 忽略，绝不会提交至 Git）：

| `VITE_WEATHER_PROVIDER` | 说明 | 是否需要 Key |
| :--- | :--- | :---: |
| `open-meteo`（默认） | 开源免费，自带 15 分钟 `current` 实况校准 | 否 |
| `demo` | 纯离线演示模式，完全不发任何外部天气与 IP 定位请求 | 否 |
| `qweather` | 和风天气（中国气象局实况源），超时或超额时自动静默降级回 Open-Meteo | 需服务端反代注入 |

---

## 2. 和风天气 Nginx 服务端缓存反代（强烈推荐）

> [!CAUTION]
> **切勿在公开部署的网页或对外分发的桌面安装包中配置 `VITE_QWEATHER_KEY`！**  
> Vite 会在打包阶段将所有 `VITE_*` 环境变量明文内联进 `dist/assets/index-*.js`，任何访客打开浏览器开发者工具即可提取并盗刷密钥。

公开部署应将 Key 保存在服务器 Nginx 配置中，由服务端注入 `X-QW-Api-Key` 请求头：

1. 将 [deploy/nginx.conf](../deploy/nginx.conf) 放入 `/etc/nginx/conf.d/pixel-weather.conf`（由主配置 `http {}` include，切勿直接覆盖主 `/etc/nginx/nginx.conf`）。
2. 复制 [deploy/qweather.proxy.conf.example](../deploy/qweather.proxy.conf.example) 至服务器 `/srv/pixel-weather/qweather.proxy.conf`，替换 `YOUR_QWEATHER_HOST`、`YOUR_QWEATHER_API_KEY` 与白名单域名 `https://weather.example.com`。该模板已内置：
   - **3 路径正则白名单**（仅放行 `current`、`hourly`、`astronomy/sun`，其余 `/api/qweather/*` 一律 404）；
   - **10 分钟共享缓存 + 回源锁**（`proxy_cache_lock on` 防止缓存击穿）；
   - **单 IP 限流**（`rate=1r/s burst=5 nodelay`，防扫描器刷爆每日免费额度）；
   - **Origin 校验与精准 CORS 回填**（拒绝任意第三方站点跨站盗刷）。
3. 前端 `.env.local` 仅配置同源代理路径，**不填 `VITE_QWEATHER_KEY`**：
   ```env
   VITE_WEATHER_PROVIDER=qweather
   VITE_QWEATHER_HOST=/api/qweather
   ```
4. 运行 `nginx -t && nginx -s reload` 生效。

---

## 3. HTTPS、域名与单公网 IP 部署注意事项

- **国内云服务器 80 端口限制**：内地云主机使用未备案域名或纯公网 IP 开放 80 端口 HTTP 常触发云厂商或运营商合规拦截。
- **浏览器安全上下文限制**：通过纯 `http://<公网IP>` 访问时，浏览器会强制禁用 **Service Worker / PWA 安装** 与 **浏览器地理定位（`navigator.geolocation`）**。
- **推荐方案**：绑定已备案域名并配置 Let's Encrypt HTTPS（可参考 [deploy/nginx.conf](../deploy/nginx.conf) 末尾自带 HSTS 与 `http2 on;` 的 443 模板）。

---

## 4. 构建命令区别与发版安全

为防止本机 `.env.local` 中的个人代理地址或测试配置意外混入开源发布包，项目区分了本地自定义构建与纯净开源构建：

| 命令 | 是否读取本地 `.env.local` | 适用场景 |
| :--- | :---: | :--- |
| `npm run build` | ✅ 读取（若检测到明文 Key 或裸公网 IP 会输出安全警告） | 自托管私有部署 |
| `npm run build:oss` | ❌ 强制屏蔽（锁定 `open-meteo` 且清空 Host/Key） | GitHub Pages / 公开静态分发 |
| `npm run desktop:build` | ✅ 读取 | 个人自用桌面版打包 |
| `npm run desktop:build:oss` | ❌ 强制屏蔽（通过 `src-tauri/tauri.oss.conf.json` 调用 `build:oss`） | **GitHub Releases 对外发版** |

---

## 5. 启用 GitHub Pages 自动在线 Demo

仓库已内置 [.github/workflows/pages.yml](../.github/workflows/pages.yml)，推送至 `main` 分支时自动以 `VITE_BASE_PATH=/pixel-city-weather/` 执行 `npm run build:oss` 并发布静态演示站：

1. 将代码推送至 GitHub `main` 分支；
2. 打开仓库 **Settings → Pages**，将 **Build and deployment → Source** 设为 **GitHub Actions**；
3. 等待工作流运行完成后，即可通过 `https://<你的用户名>.github.io/pixel-city-weather/` 访问在线演示。
