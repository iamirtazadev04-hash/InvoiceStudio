import type { CSSProperties } from "react";
import styles from "./Skeleton.module.css";

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({
  width = "100%",
  height = 14,
  radius = 8,
  className,
  style,
}: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={className ? `${styles.bone} ${className}` : styles.bone}
      style={{ width, height, borderRadius: radius, ...style }}
    />
  );
}

export function DashboardRouteSkeleton() {
  return (
    <div className={`${styles.shell} skeleton-shell`} role="status" aria-label="Loading workspace">
      <aside className={`${styles.sidebar} skeleton-sidebar`} aria-hidden="true">
        <Skeleton width="82%" height={40} radius={10} />
        <div className={styles.navList}>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} width={i === 0 ? "92%" : "78%"} height={36} radius={10} />
          ))}
        </div>
      </aside>
      <div className={styles.main}>
        <header className={styles.topbar} aria-hidden="true">
          <Skeleton width={260} height={38} radius={10} />
          <div className={styles.topbarRight}>
            <Skeleton width={36} height={36} radius={10} />
            <Skeleton width={150} height={40} radius={999} />
          </div>
        </header>
        <div className={styles.content} aria-hidden="true">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Skeleton width={240} height={30} radius={10} />
            <Skeleton width={380} height={14} />
          </div>
          <div className={styles.cardGrid3}>
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className={styles.panel}>
                <Skeleton width="45%" height={12} />
                <Skeleton width="62%" height={26} />
                <Skeleton width="72%" height={12} />
              </div>
            ))}
          </div>
          <div className={styles.panel} style={{ padding: 0, gap: 0, overflow: "hidden" }}>
            <div style={{ padding: "18px 20px", display: "flex", justifyContent: "space-between", gap: 12 }}>
              <Skeleton width={140} height={20} />
              <Skeleton width={220} height={34} radius={10} />
            </div>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className={styles.row}>
                <div className={styles.rowLeft}>
                  <Skeleton width={32} height={32} radius={8} />
                  <Skeleton width={140} height={14} />
                </div>
                <Skeleton width={88} height={14} />
                <Skeleton width={76} height={14} />
                <Skeleton width={70} height={24} radius={999} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CreateInvoiceSkeleton() {
  return (
    <div className={`${styles.shell} skeleton-shell`} role="status" aria-label="Loading invoice editor">
      <aside className={`${styles.sidebar} skeleton-sidebar`} aria-hidden="true">
        <Skeleton width="82%" height={40} radius={10} />
        <div className={styles.navList}>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} width="80%" height={36} radius={10} />
          ))}
        </div>
      </aside>
      <div className={styles.main}>
        <header className={styles.topbar} aria-hidden="true">
          <Skeleton width={190} height={26} />
          <div className={styles.topbarRight}>
            <Skeleton width={110} height={36} radius={999} />
            <Skeleton width={120} height={36} radius={999} />
          </div>
        </header>
        <div className={styles.createGrid} aria-hidden="true">
          <div className={styles.panel}>
            <Skeleton width="42%" height={18} />
            <Skeleton width="100%" height={42} radius={10} />
            <Skeleton width="100%" height={42} radius={10} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Skeleton height={42} radius={10} />
              <Skeleton height={42} radius={10} />
            </div>
            <Skeleton width="36%" height={18} style={{ marginTop: 10 }} />
            <Skeleton width="100%" height={110} radius={12} />
            <Skeleton width="100%" height={76} radius={12} />
          </div>
          <div className={styles.paperWrap}>
            <div className={styles.paper}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Skeleton width={120} height={36} radius={8} />
                <Skeleton width={96} height={22} radius={8} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 12 }}>
                <Skeleton height={64} radius={10} />
                <Skeleton height={64} radius={10} />
              </div>
              <Skeleton width="100%" height={160} radius={10} style={{ marginTop: 8 }} />
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "auto" }}>
                <Skeleton width={170} height={68} radius={10} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PublicInvoiceSkeleton() {
  return (
    <main className={styles.publicPage} role="status" aria-label="Opening invoice">
      <div className={styles.publicCard} aria-hidden="true">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Skeleton width={110} height={11} />
          <Skeleton width={210} height={30} />
        </div>
        <Skeleton width={88} height={30} radius={999} />
      </div>
      <div className={styles.paper} style={{ width: "min(100%, 760px)" }} aria-hidden="true">
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <Skeleton width={150} height={42} />
          <Skeleton width={120} height={26} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 14 }}>
          <Skeleton height={76} radius={10} />
          <Skeleton height={76} radius={10} />
        </div>
        <Skeleton width="100%" height={220} radius={10} />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "auto" }}>
          <Skeleton width={210} height={80} radius={10} />
        </div>
      </div>
    </main>
  );
}

export function TemplatesRouteSkeleton() {
  return (
    <div className={styles.templatesPage} role="status" aria-label="Loading templates">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <Skeleton width={320} height={38} radius={10} />
        <Skeleton width={420} height={14} />
      </div>
      <div className={styles.templatesGrid} aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={styles.panel}>
            <Skeleton width="100%" height={280} radius={12} />
            <Skeleton width="58%" height={18} />
            <Skeleton width="86%" height={12} />
          </div>
        ))}
      </div>
    </div>
  );
}
