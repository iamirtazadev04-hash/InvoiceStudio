"use client"

import * as React from "react"
import Link from "next/link"

/**
 * Template Wall
 * Invoice sheets stand on the inside of a cylinder seen from near its front: the far middle is small, the
 * edges sweep up close and tall. Cards dissolve by angle (not by a clip), so nothing is ever sliced at the
 * edge. The wall drifts slowly, spins on drag/swipe with momentum, and a hovered card is pulled forward.
 */

export type WallSlide = {
  title: string
  image?: string
  /** Rendered in place of the image (e.g. a live invoice sheet). */
  content?: React.ReactNode
  alt?: string
  href?: string
  ctaLabel?: string
}

export type TemplateWallProps = {
  slides: WallSlide[]
  label?: string
  background?: string
  /** Degrees per second the wall drifts on its own (positive moves cards left). */
  drift?: number
  /** Stage height. Keep it a definite length. */
  height?: string
  className?: string
}

const A4_RATIO = 297 / 210
/** The wall is laid out for at most this width, so on very wide or zoomed-out screens it stays in the page column. */
const MAX_W = 1520
/** Angle (radians) past which a card is fully dissolved. */
const LIM = 2.0
/** Angle span over which a card dissolves before LIM. */
const FADE = 0.35

// #region wall
/** Lay cards of the given widths along a cylinder (radius R); returns each card's angle, wrapped to ±total/2R. */
export function layout(widths: number[], R: number, gap: number, offset: number): number[] {
  const arcs: number[] = []
  let s = 0
  for (const w of widths) {
    arcs.push(s + w / 2)
    s += w + gap
  }
  const total = s
  return arcs.map((a) => {
    let t = (((a + offset * R) % total) + total) % total
    t -= total / 2
    return t / R
  })
}
// #endregion

const CSS =
  ".twc-root{position:relative;width:100%;overflow-x:clip;overflow-y:visible;isolation:isolate;touch-action:pan-y;user-select:none;-webkit-user-select:none;outline:none}" +
  ".twc-stage{position:relative;width:100%;height:var(--twc-h);cursor:grab}" +
  ".twc-stage[data-dragging='true']{cursor:grabbing}" +
  ".twc-world{position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d}" +
  ".twc-card{position:absolute;left:0;top:0;transform-style:preserve-3d;backface-visibility:hidden;will-change:transform,opacity}" +
  ".twc-face{position:absolute;inset:0;display:block;border-radius:12px;overflow:hidden;background:#ffffff;box-shadow:0 0 0 1px rgba(28,25,22,.12),0 18px 40px -26px rgba(28,25,22,.22);transition:transform .45s cubic-bezier(.2,.7,.2,1),box-shadow .45s cubic-bezier(.2,.7,.2,1);text-decoration:none;color:inherit;-webkit-user-drag:none}" +
  ".twc-face>:not(.twc-over){pointer-events:none}" +
  ".twc-face img{display:block;width:100%;height:100%;object-fit:cover;max-width:none;pointer-events:none;-webkit-user-drag:none}" +
  ".twc-card:hover .twc-face,.twc-face:focus-visible{transform:translateZ(60px);box-shadow:0 0 0 3px #a8906b,0 28px 54px -26px rgba(28,25,22,.28);outline:none}" +
  ".twc-over{position:absolute;inset:auto 0 0 0;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:14px 14px 12px;background:linear-gradient(180deg,transparent,rgba(28,25,22,.82));opacity:0;transition:opacity .35s ease;pointer-events:none}" +
  ".twc-card:hover .twc-over,.twc-face:focus-visible .twc-over{opacity:1}" +
  ".twc-name{color:#f2ede4;font-size:15px;font-weight:500;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}" +
  ".twc-cta{flex:none;background:#d3c2a4;color:#1c1916;border-radius:6px;padding:6px 10px;font-size:13px;font-weight:600;line-height:1.2}" +
  "@media (prefers-reduced-motion:reduce){.twc-face,.twc-over{transition:none}}"

export default function TemplateWall({
  slides,
  label = "Template wall",
  background = "#f1ece6",
  drift = 4,
  height = "clamp(480px, 58svh, 600px)",
  className,
}: TemplateWallProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const stageRef = React.useRef<HTMLDivElement | null>(null)
  const cardRefs = React.useRef<(HTMLDivElement | null)[]>([])
  const [dragging, setDragging] = React.useState(false)
  const didDragRef = React.useRef(false)
  const hoverRef = React.useRef(0)
  const n = slides.length

  React.useEffect(() => {
    const root = rootRef.current
    const stage = stageRef.current
    if (!root || !stage || n === 0) return

    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)")
    let reduced = reducedMq.matches
    let W = stage.clientWidth || 1280
    let H = stage.clientHeight || 520
    let spin = 0
    let vel = 0
    let down = false
    let moved = false
    let startX = 0
    let lastX = 0
    let raf = 0
    let last = 0
    let visible = true
    let introStart = -1

    const measure = () => {
      W = Math.max(1, stage.clientWidth)
      H = Math.max(1, stage.clientHeight)
    }
    const radius = () => Math.max(Math.min(W, MAX_W) * 0.4, 420)

    const frame = (now: number) => {
      raf = 0
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      if (introStart < 0) introStart = now

      if (!down) {
        if (!reduced && hoverRef.current === 0) spin += ((drift * Math.PI) / 180) * dt
        spin += vel * dt
        vel *= Math.pow(0.04, dt)
        if (Math.abs(vel) < 0.0005) vel = 0
      }

      const R = radius()
      const cardH = H * 0.86 * Math.max(0.78, Math.min(1, Math.min(W, MAX_W) / 1500))
      const cardW = cardH / A4_RATIO
      const gap = cardH * 0.08
      const widths = slides.map(() => cardW)
      const angles = layout(widths, R, gap, spin)
      const back = R * 0.12
      stage.style.perspective = `${Math.max(520, Math.min(W, MAX_W) * 0.62).toFixed(0)}px`
      const unfold = reduced ? 1 : Math.min(1, Math.max(0, (now - introStart - 150) / 1500))

      for (let i = 0; i < n; i++) {
        const el = cardRefs.current[i]
        if (!el) continue
        const a = angles[i]
        const reach = Math.abs(a) / LIM
        const fadeEdge = Math.max(0, Math.min(1, (LIM - Math.abs(a)) / FADE))
        const appear = Math.max(0, Math.min(1, (unfold * 1.1 - reach) / 0.12))
        const o = fadeEdge * fadeEdge * (3 - 2 * fadeEdge) * appear
        el.style.width = `${cardW.toFixed(1)}px`
        el.style.height = `${cardH.toFixed(1)}px`
        el.style.opacity = o.toFixed(3)
        el.style.visibility = o < 0.01 ? "hidden" : "visible"
        el.style.pointerEvents = o < 0.5 ? "none" : ""
        el.style.transform =
          `translate3d(${(-cardW / 2).toFixed(1)}px,${(-cardH / 2).toFixed(1)}px,0) translateZ(${(-back).toFixed(1)}px) ` +
          `rotateY(${a.toFixed(4)}rad) translateZ(${(-R * (1 + 0.25 * (1 - appear))).toFixed(1)}px)`
      }

      const settling = Math.abs(vel) > 0.0005 || unfold < 1
      if (visible && !document.hidden && (!reduced || settling || down)) raf = requestAnimationFrame(frame)
      else last = 0
    }
    const kick = () => {
      if (!raf && visible && !document.hidden) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    }

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      down = true
      moved = false
      didDragRef.current = false
      startX = lastX = e.clientX
      vel = 0
      kick()
    }
    const onMove = (e: PointerEvent) => {
      if (!down) return
      if (!moved && Math.abs(e.clientX - startX) > 5) {
        moved = true
        didDragRef.current = true
        setDragging(true)
        try {
          stage.setPointerCapture(e.pointerId)
        } catch {
          /* pointer already released */
        }
      }
      if (!moved) return
      const dx = e.clientX - lastX
      lastX = e.clientX
      const R = radius()
      spin -= dx / R
      vel = (-dx / R) * 60
      kick()
    }
    const onUp = () => {
      if (!down) return
      down = false
      setDragging(false)
      kick()
      window.setTimeout(() => {
        didDragRef.current = false
      }, 0)
    }
    const onVis = () => {
      last = 0
      kick()
    }
    const onMotion = () => {
      reduced = reducedMq.matches
      kick()
    }

    const ro = new ResizeObserver(() => {
      measure()
      kick()
    })
    ro.observe(stage)
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting
      if (visible) kick()
    })
    io.observe(root)

    stage.addEventListener("pointerdown", onDown)
    stage.addEventListener("pointermove", onMove)
    stage.addEventListener("pointerup", onUp)
    stage.addEventListener("pointercancel", onUp)
    document.addEventListener("visibilitychange", onVis)
    reducedMq.addEventListener("change", onMotion)

    measure()
    kick()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      stage.removeEventListener("pointerdown", onDown)
      stage.removeEventListener("pointermove", onMove)
      stage.removeEventListener("pointerup", onUp)
      stage.removeEventListener("pointercancel", onUp)
      document.removeEventListener("visibilitychange", onVis)
      reducedMq.removeEventListener("change", onMotion)
    }
  }, [n, slides, drift])

  return (
    <div
      ref={rootRef}
      className={"twc-root" + (className ? " " + className : "")}
      style={{ background, ["--twc-h" as string]: height } as React.CSSProperties}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
    >
      <style>{CSS}</style>
      <div ref={stageRef} className="twc-stage" data-dragging={dragging ? "true" : undefined}>
        <div className="twc-world">
          {slides.map((s, i) => {
            const face = (
              <>
                {s.content ?? <img src={s.image} alt={s.alt ?? s.title} draggable={false} loading="eager" decoding="async" />}
                <span className="twc-over">
                  <span className="twc-name">{s.title}</span>
                  {s.href ? <span className="twc-cta">{s.ctaLabel ?? "Use template"} ↗</span> : null}
                </span>
              </>
            )
            return (
              <div
                key={`${s.title}-${i}`}
                ref={(el) => {
                  cardRefs.current[i] = el
                }}
                className="twc-card"
                style={{ opacity: 0, visibility: "hidden" }}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") hoverRef.current += 1
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse") hoverRef.current = Math.max(0, hoverRef.current - 1)
                }}
              >
                {s.href ? (
                  <Link
                    href={s.href}
                    className="twc-face"
                    draggable={false}
                    onClick={(e) => {
                      if (didDragRef.current) e.preventDefault()
                    }}
                  >
                    {face}
                  </Link>
                ) : (
                  <div className="twc-face">{face}</div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
