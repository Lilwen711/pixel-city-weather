import * as React from "react"

interface PixelIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number
}

const Base: React.FC<PixelIconProps> = ({ size = 14, className, children, ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 10 10"
    fill="currentColor"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className={className}
    {...props}
  >
    {children}
  </svg>
)

export const PixelPinIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="3" y="1" width="4" height="1" />
    <rect x="2" y="2" width="1" height="3" />
    <rect x="7" y="2" width="1" height="3" />
    <rect x="4" y="3" width="2" height="2" />
    <rect x="3" y="5" width="4" height="1" />
    <rect x="3" y="6" width="1" height="1" />
    <rect x="6" y="6" width="1" height="1" />
    <rect x="4" y="7" width="2" height="1" />
    <rect x="4" y="8" width="2" height="1" />
  </Base>
)

export const PixelLocateIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="0" width="2" height="2" />
    <rect x="4" y="8" width="2" height="2" />
    <rect x="0" y="4" width="2" height="2" />
    <rect x="8" y="4" width="2" height="2" />
    <rect x="3" y="2" width="4" height="1" />
    <rect x="3" y="7" width="4" height="1" />
    <rect x="2" y="3" width="1" height="4" />
    <rect x="7" y="3" width="1" height="4" />
    <rect x="4" y="4" width="2" height="2" />
  </Base>
)

export const PixelRefreshIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="3" y="1" width="4" height="1" />
    <rect x="2" y="2" width="1" height="2" />
    <rect x="7" y="1" width="1" height="3" />
    <rect x="6" y="3" width="3" height="1" />
    <rect x="1" y="6" width="3" height="1" />
    <rect x="2" y="6" width="1" height="3" />
    <rect x="7" y="6" width="1" height="2" />
    <rect x="3" y="8" width="4" height="1" />
  </Base>
)

export const PixelTempIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="1" width="2" height="1" />
    <rect x="3" y="2" width="1" height="4" />
    <rect x="6" y="2" width="1" height="4" />
    <rect x="4" y="3" width="2" height="4" />
    <rect x="2" y="6" width="1" height="2" />
    <rect x="7" y="6" width="1" height="2" />
    <rect x="3" y="6" width="4" height="3" />
  </Base>
)

export const PixelZapIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="5" y="1" width="2" height="2" />
    <rect x="4" y="2" width="2" height="2" />
    <rect x="2" y="4" width="6" height="1" />
    <rect x="3" y="5" width="4" height="1" />
    <rect x="4" y="6" width="2" height="2" />
    <rect x="3" y="7" width="2" height="2" />
  </Base>
)

export const PixelPowerIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="1" width="2" height="4" />
    <rect x="2" y="2" width="1" height="2" />
    <rect x="7" y="2" width="1" height="2" />
    <rect x="1" y="4" width="1" height="3" />
    <rect x="8" y="4" width="1" height="3" />
    <rect x="2" y="7" width="1" height="1" />
    <rect x="7" y="7" width="1" height="1" />
    <rect x="3" y="8" width="4" height="1" />
  </Base>
)

export const PixelExpandIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="6" y="1" width="3" height="1" />
    <rect x="8" y="1" width="1" height="3" />
    <rect x="6" y="3" width="1" height="1" />
    <rect x="5" y="4" width="1" height="1" />
    <rect x="4" y="5" width="1" height="1" />
    <rect x="3" y="6" width="1" height="1" />
    <rect x="1" y="6" width="1" height="3" />
    <rect x="1" y="8" width="3" height="1" />
  </Base>
)

export const PixelMinimizeIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="1" width="2" height="4" />
    <rect x="3" y="4" width="4" height="1" />
    <rect x="1" y="6" width="1" height="3" />
    <rect x="8" y="6" width="1" height="3" />
    <rect x="1" y="8" width="8" height="1" />
  </Base>
)

export const PixelQuitIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="1" y="1" width="4" height="1" />
    <rect x="1" y="1" width="1" height="8" />
    <rect x="1" y="8" width="4" height="1" />
    <rect x="4" y="4" width="4" height="2" />
    <rect x="7" y="3" width="1" height="4" />
    <rect x="8" y="4" width="1" height="2" />
  </Base>
)

export const PixelSearchIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="2" y="1" width="4" height="1" />
    <rect x="1" y="2" width="1" height="4" />
    <rect x="6" y="2" width="1" height="4" />
    <rect x="2" y="6" width="4" height="1" />
    <rect x="6" y="6" width="1" height="1" />
    <rect x="7" y="7" width="1" height="1" />
    <rect x="8" y="8" width="1" height="1" />
  </Base>
)

export const PixelCloseIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="2" y="2" width="1" height="1" />
    <rect x="3" y="3" width="1" height="1" />
    <rect x="4" y="4" width="2" height="2" />
    <rect x="6" y="6" width="1" height="1" />
    <rect x="7" y="7" width="1" height="1" />
    <rect x="7" y="2" width="1" height="1" />
    <rect x="6" y="3" width="1" height="1" />
    <rect x="3" y="6" width="1" height="1" />
    <rect x="2" y="7" width="1" height="1" />
  </Base>
)

export const PixelPlusIcon: React.FC<PixelIconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="2" width="2" height="6" />
    <rect x="2" y="4" width="6" height="2" />
  </Base>
)

export const PixelCursorIcon: React.FC<PixelIconProps> = (p) => (
  <Base size={8} viewBox="0 0 6 8" {...p}>
    <rect x="1" y="1" width="1" height="6" />
    <rect x="2" y="2" width="1" height="4" />
    <rect x="3" y="3" width="1" height="2" />
  </Base>
)

export const PixelMoreIcon: React.FC<PixelIconProps> = (p) => (
  <Base size={12} viewBox="0 0 11 5" {...p}>
    <rect x="1" y="1" width="2" height="2" />
    <rect x="4.5" y="1" width="2" height="2" />
    <rect x="8" y="1" width="2" height="2" />
  </Base>
)

export const PixelSpinnerIcon: React.FC<PixelIconProps> = (p) => (
  <Base className={`animate-spin ${p.className ?? ""}`} {...p}>
    <rect x="4" y="1" width="2" height="2" />
    <rect x="7" y="2" width="2" height="2" opacity="0.7" />
    <rect x="7" y="6" width="2" height="2" opacity="0.45" />
    <rect x="4" y="7" width="2" height="2" opacity="0.25" />
    <rect x="1" y="4" width="2" height="2" opacity="0.15" />
  </Base>
)
