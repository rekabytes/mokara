/** Example year: two busy seasons (March and September) over steady noise, quiet weekends. */
const LEVELS = Array.from({ length: 52 * 7 }, (_, index) => {
  const week = Math.floor(index / 7);
  const day = index % 7;
  const season = Math.exp(-((week - 10) ** 2) / 18) + Math.exp(-((week - 37) ** 2) / 26);
  const noise = Math.abs((Math.sin(week * 12.9 + day * 78.2) * 43758.5) % 1);
  const load = day > 4 ? noise * 0.35 : noise * 0.75 + season * 0.75;
  return [0.3, 0.55, 0.85, 1.15].filter((limit) => load >= limit).length;
});

export function ProductHeatmap() {
  return (
    <div className="site-heat">
      <div className="site-heat-h">
        <h3>Deadlines across the year</h3>
        <div className="site-scale">
          <span>Quiet</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <i key={level} className={`site-h${level}`} />
          ))}
          <span>Busy</span>
        </div>
      </div>
      <div
        className="site-heat-s"
        tabIndex={0}
        role="img"
        aria-label="Example heatmap of deadlines over 52 weeks, with the busiest weeks in March and September"
      >
        <div className="site-heat-grid">
          {LEVELS.map((level, index) => (
            <i key={index} className={`site-h${level}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
