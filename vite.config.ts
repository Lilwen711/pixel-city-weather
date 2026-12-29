import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"

const RAW_IP_HOST_RE = /^https?:\/\/(\d{1,3}\.){3}\d{1,3}(:\d+)?(\/|$)/i

export default defineConfig(({ command, mode }) => {
  const isOssBuild = mode === "oss" || process.env.PIXEL_WEATHER_OSS === "1"
  const env = loadEnv(mode, process.cwd(), "")
  const base = (process.env.VITE_BASE_PATH ?? "/").trim() || "/"

  if (command === "build" && !isOssBuild) {
    const qweatherKey = (env.VITE_QWEATHER_KEY ?? "").trim()
    const qweatherHost = (env.VITE_QWEATHER_HOST ?? "").trim()
    if (qweatherKey) {
      console.warn(
        "\n[PixelWeather Security Warning] 检测到构建环境设置了 VITE_QWEATHER_KEY。" +
          "该密钥会被明文内联进前端 JS 产物，请勿将其用于公开网页或对外分发的安装包；" +
          "公开部署请改用 Nginx 反向代理注入 X-QW-Api-Key（见 deploy/qweather.proxy.conf.example）。\n",
      )
    }
    if (qweatherHost && RAW_IP_HOST_RE.test(qweatherHost)) {
      console.warn(
        `\n[PixelWeather Security Warning] 检测到 VITE_QWEATHER_HOST 指向公网 IP (${qweatherHost})。` +
          "该地址会被内联进本次产物；如需构建开源/对外发布包，请改用 `npm run build:oss` 或 `npm run desktop:build:oss`。\n",
      )
    }
  }

  return {
    base,
    plugins: [react(), tailwindcss()],
    define: isOssBuild
      ? {
          "import.meta.env.VITE_WEATHER_PROVIDER": JSON.stringify("open-meteo"),
          "import.meta.env.VITE_QWEATHER_HOST": JSON.stringify(""),
          "import.meta.env.VITE_QWEATHER_KEY": JSON.stringify(""),
        }
      : undefined,
    server: {
      port: 5173,
      strictPort: true,
      host: true,
    },
  }
})
