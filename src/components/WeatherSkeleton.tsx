export function WeatherSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading weather forecast" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      <div className="glass-card hero-card">
        <div>
          <div className="skeleton" style={{ width: 210, height: 38, marginBottom: 12 }} />
          <div className="skeleton" style={{ width: 150, height: 18, marginBottom: 24 }} />
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div className="skeleton" style={{ width: 72, height: 72, borderRadius: "50%" }} />
            <div className="skeleton" style={{ width: 130, height: 68 }} />
          </div>
        </div>
        <div className="hero-pills">
          <div className="skeleton" style={{ height: 76, borderRadius: 18 }} />
          <div className="skeleton" style={{ height: 76, borderRadius: 18 }} />
          <div className="skeleton" style={{ height: 76, borderRadius: 18 }} />
          <div className="skeleton" style={{ height: 76, borderRadius: 18 }} />
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-main">
          <div className="glass-card">
            <div className="skeleton" style={{ width: 180, height: 18, marginBottom: 18 }} />
            <div className="skeleton" style={{ width: "100%", height: 140, marginBottom: 14 }} />
            <div style={{ display: "flex", gap: 10 }}>
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="skeleton" style={{ flex: 1, height: 84, borderRadius: 16 }} />
              ))}
            </div>
          </div>

          <div className="bento-grid">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="glass-card">
                <div className="skeleton" style={{ width: 90, height: 14, marginBottom: 18 }} />
                <div className="skeleton" style={{ width: 110, height: 34, marginBottom: 12 }} />
                <div className="skeleton" style={{ width: "100%", height: 60 }} />
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card">
          <div className="skeleton" style={{ width: 140, height: 18, marginBottom: 18 }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="skeleton" style={{ width: "100%", height: 34 }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
