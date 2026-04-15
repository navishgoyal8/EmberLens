export default function LoadingSkeleton({ width = '100%', height = 20, className = '' }) {
  return (
    <div
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: 6 }}
    />
  )
}

export function SkeletonBlock({ rows = 3, gap = 10 }) {
  const widths = ['100%', '85%', '70%', '90%', '60%', '80%']
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap }}>
      {Array.from({ length: rows }).map((_, i) => (
        <LoadingSkeleton
          key={i}
          height={14}
          width={widths[i % widths.length]}
        />
      ))}
    </div>
  )
}

export function SkeletonCard({ height = 200 }) {
  return (
    <div className="bento-card" style={{ height, padding: 24 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, height: '100%' }}>
        <LoadingSkeleton height={12} width="40%" />
        <LoadingSkeleton height={32} width="55%" />
        <div style={{ flex: 1 }}>
          <LoadingSkeleton height="100%" />
        </div>
      </div>
    </div>
  )
}
