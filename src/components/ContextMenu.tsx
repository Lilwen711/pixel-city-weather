import * as React from "react"
import type { PixelWeatherTheme } from "./PixelWeather"
import {
  PixelCloseIcon,
  PixelExpandIcon,
  PixelLocateIcon,
  PixelMinimizeIcon,
  PixelPinIcon,
  PixelPowerIcon,
  PixelQuitIcon,
  PixelRefreshIcon,
  PixelTempIcon,
  PixelZapIcon,
} from "./PixelIcons"

export type CompactPresetKey = "xs" | "sm" | "md" | "lg"
export type WindowLayerKey = "normal" | "top" | "desktop"

interface ContextMenuProps {
  x: number
  y: number
  palette: PixelWeatherTheme
  cityName: string
  statusText?: string
  unit: "C" | "F"
  isLive: boolean
  activePreset: CompactPresetKey | null
  cardOpacity: number
  windowLayer: WindowLayerKey
  powerSaver: boolean
  autostart: boolean
  supportsDesktopLayer?: boolean
  supportsAutostart?: boolean
  onClose: () => void
  onOpenSearch: () => void
  onLocate: () => void
  onRefresh: () => void
  onToggleDemo?: () => void
  onToggleUnit: () => void
  onSelectPreset: (preset: CompactPresetKey) => void
  onSelectOpacity: (opacity: number) => void
  onSelectLayer: (layer: WindowLayerKey) => void
  onTogglePowerSaver: () => void
  onToggleAutostart: () => void
  onExpand: () => void
  onHide: () => void
  onQuit: () => void
}

function PixelSwitch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-[13px] w-[24px] shrink-0 items-center border transition-colors"
      style={{
        borderColor: on ? "var(--pm-ink)" : "color-mix(in srgb, var(--pm-ink) 35%, transparent)",
        backgroundColor: on
          ? "color-mix(in srgb, var(--pm-ink) 22%, var(--pm-mid))"
          : "rgba(0,0,0,0.28)",
        borderRadius: 2,
      }}
    >
      <span
        className="block h-[7px] w-[7px] transition-transform duration-100"
        style={{
          backgroundColor: on ? "var(--pm-ink)" : "color-mix(in srgb, var(--pm-ink) 45%, transparent)",
          transform: on ? "translateX(13px)" : "translateX(2px)",
          borderRadius: 1,
        }}
      />
    </span>
  )
}

interface QuickTileProps {
  icon: React.ReactNode
  label: string
  onClick: () => void
  title?: string
}

function QuickTile({ icon, label, onClick, title }: QuickTileProps) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="pixel-btn-row flex cursor-pointer items-center justify-center gap-1.5 border px-1.5 py-[5px] text-[11px] leading-none whitespace-nowrap"
      style={{
        backgroundColor: "rgba(0,0,0,0.22)",
        borderColor: "color-mix(in srgb, var(--pm-ink) 22%, transparent)",
        borderRadius: 3,
      }}
    >
      <span className="shrink-0 opacity-90">{icon}</span>
      <span className="tracking-[0.02em]">{label}</span>
    </button>
  )
}

interface ToggleRowProps {
  icon: React.ReactNode
  label: string
  on: boolean
  title?: string
  onClick: () => void
}

function ToggleRow({ icon, label, on, title, onClick }: ToggleRowProps) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="pixel-btn-row flex w-full cursor-pointer items-center justify-between gap-2 px-1.5 py-[4px] text-left text-[11px] leading-none"
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="shrink-0 opacity-85">{icon}</span>
        <span className="truncate tracking-[0.02em]">{label}</span>
      </span>
      <PixelSwitch on={on} />
    </button>
  )
}

export function ContextMenu({
  x,
  y,
  palette,
  cityName,
  statusText,
  unit,
  isLive,
  activePreset,
  cardOpacity,
  windowLayer,
  powerSaver,
  autostart,
  supportsDesktopLayer = true,
  supportsAutostart = true,
  onClose,
  onOpenSearch,
  onLocate,
  onRefresh,
  onToggleDemo,
  onToggleUnit,
  onSelectPreset,
  onSelectOpacity,
  onSelectLayer,
  onTogglePowerSaver,
  onToggleAutostart,
  onExpand,
  onHide,
  onQuit,
}: ContextMenuProps) {
  const vars = {
    "--pm-bg": palette.inkDark,
    "--pm-mid": palette.inkMid,
    "--pm-ink": palette.inkLight,
    left: x,
    top: y,
    width: "min(220px, calc(100vw - 8px))",
  } as React.CSSProperties

  return (
    <div
      role="menu"
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={vars}
      className="pixel-font pixel-panel pixel-scrollbar fixed z-40 max-h-[calc(100vh-8px)] overflow-y-auto p-1.5 select-none"
    >
      {/* Header stamp */}
      <div className="mb-1 flex items-center justify-between gap-1.5 px-1 pt-0.5 pb-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="inline-block h-[7px] w-[7px] shrink-0"
            style={{ backgroundColor: "var(--pm-ink)", boxShadow: "1px 1px 0 var(--pm-mid)" }}
          />
          <span className="truncate text-[12px] tracking-[0.03em]" style={{ color: "var(--pm-ink)" }}>
            {cityName}
          </span>
          {statusText && (
            <span
              className="shrink-0 truncate text-[11px] tabular-nums opacity-72"
              style={{ color: "var(--pm-ink)" }}
            >
              {statusText}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭菜单"
          className="cursor-pointer p-0.5 opacity-60 transition-opacity hover:opacity-100"
          style={{ color: "var(--pm-ink)" }}
        >
          <PixelCloseIcon size={10} />
        </button>
      </div>

      <div className="pixel-divider mb-1.5" />

      {/* 2x2 Quick actions console */}
      <div className="grid grid-cols-2 gap-1 px-0.5">
        <QuickTile
          icon={<PixelPinIcon size={11} />}
          label="切换城市"
          onClick={() => {
            onClose()
            onOpenSearch()
          }}
        />
        <QuickTile
          icon={<PixelLocateIcon size={11} />}
          label="定位位置"
          onClick={() => {
            onClose()
            onLocate()
          }}
        />
        {isLive ? (
          <QuickTile
            icon={<PixelRefreshIcon size={11} />}
            label="刷新天气"
            onClick={() => {
              onClose()
              onRefresh()
            }}
          />
        ) : onToggleDemo ? (
          <QuickTile
            icon={<PixelRefreshIcon size={11} />}
            label="切回实时"
            onClick={() => {
              onClose()
              onToggleDemo()
            }}
          />
        ) : null}
        <QuickTile
          icon={<PixelTempIcon size={11} />}
          label={`单位 °${unit}→°${unit === "C" ? "F" : "C"}`}
          onClick={() => {
            onClose()
            onToggleUnit()
          }}
        />
      </div>

      <div className="pixel-divider my-1.5" />

      {/* Appearance & Window segmented controls */}
      <div className="flex flex-col gap-1 px-1">
        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 text-[11px] opacity-72">尺寸</span>
          <div className="pixel-slot grid w-[152px] grid-cols-4 gap-[2px] p-[2px]">
            {(
              [
                ["xs", "迷"],
                ["sm", "小"],
                ["md", "中"],
                ["lg", "大"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  onClose()
                  onSelectPreset(k)
                }}
                className={`pixel-chip cursor-pointer py-[2px] text-center text-[11px] leading-none whitespace-nowrap ${
                  activePreset === k ? "pixel-chip-active" : ""
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 text-[11px] opacity-72">透明</span>
          <div className="pixel-slot grid w-[152px] grid-cols-3 gap-[2px] p-[2px]">
            {(
              [
                [1, "实"],
                [0.88, "轻透"],
                [0.76, "融合"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  onClose()
                  onSelectOpacity(val)
                }}
                className={`pixel-chip cursor-pointer py-[2px] text-center text-[11px] leading-none whitespace-nowrap ${
                  cardOpacity === val ? "pixel-chip-active" : ""
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 text-[11px] opacity-72">层级</span>
          <div
            className={`pixel-slot grid w-[152px] gap-[2px] p-[2px] ${
              supportsDesktopLayer ? "grid-cols-3" : "grid-cols-2"
            }`}
          >
            {(
              supportsDesktopLayer
                ? ([
                    ["normal", "标准"],
                    ["top", "置顶"],
                    ["desktop", "贴桌面"],
                  ] as const)
                : ([
                    ["normal", "标准"],
                    ["top", "置顶"],
                  ] as const)
            ).map(([lv, label]) => (
              <button
                key={lv}
                type="button"
                onClick={() => {
                  onClose()
                  onSelectLayer(lv)
                }}
                className={`pixel-chip cursor-pointer py-[2px] text-center text-[11px] leading-none whitespace-nowrap ${
                  windowLayer === lv ? "pixel-chip-active" : ""
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pixel-divider my-1.5" />

      {/* Switches */}
      <div className="flex flex-col gap-[2px] px-0.5">
        {onToggleDemo && (
          <ToggleRow
            icon={<PixelRefreshIcon size={11} />}
            label="离线演示模式"
            title="使用内置离线天气数据展示，无需外网连接"
            on={!isLive}
            onClick={() => {
              onClose()
              onToggleDemo()
            }}
          />
        )}
        <ToggleRow
          icon={<PixelZapIcon size={11} />}
          label="省电静默模式"
          title="开启后，鼠标未悬停在卡片上时暂停云雨光影动画（0% 后台渲染耗电）"
          on={powerSaver}
          onClick={() => {
            onClose()
            onTogglePowerSaver()
          }}
        />
        {supportsAutostart && (
          <ToggleRow
            icon={<PixelPowerIcon size={11} />}
            label="开机自动启动"
            on={autostart}
            onClick={() => {
              onClose()
              onToggleAutostart()
            }}
          />
        )}
      </div>

      <div className="pixel-divider my-1.5" />

      {/* Window actions + Quit compact footer */}
      <div className="grid grid-cols-2 gap-1 px-0.5">
        <QuickTile
          icon={<PixelExpandIcon size={11} />}
          label="展开窗口"
          onClick={() => {
            onClose()
            onExpand()
          }}
        />
        <QuickTile
          icon={<PixelMinimizeIcon size={11} />}
          label="隐藏托盘"
          onClick={() => {
            onClose()
            onHide()
          }}
        />
      </div>

      <button
        type="button"
        onClick={() => {
          onClose()
          onQuit()
        }}
        className="pixel-btn-row pixel-btn-danger mt-1 flex w-full cursor-pointer items-center justify-center gap-1.5 px-2 py-[4px] text-[11px] leading-none"
      >
        <PixelQuitIcon size={11} />
        <span className="tracking-[0.02em]">退出程序</span>
      </button>
    </div>
  )
}
