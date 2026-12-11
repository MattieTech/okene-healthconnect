import type { ChronicMonitoringResponse } from "@/lib/consultations/types";

function computePolylinePoints(
  values: number[],
  width: number,
  height: number,
  minVal: number,
  maxVal: number,
): string {
  if (values.length === 0) return "";
  const padX = 24;
  const padY = 18;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const span = Math.max(maxVal - minVal, 1);

  return values
    .map((val, idx) => {
      const x = values.length === 1 ? width / 2 : padX + (idx / (values.length - 1)) * usableW;
      const norm = Math.min(Math.max((val - minVal) / span, 0), 1);
      const y = height - padY - norm * usableH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function ChronicTrendCharts({ data }: { data: ChronicMonitoringResponse }) {
  const width = 560;
  const height = 190;

  const sysValues = data.bp_series.map((p) => p.systolic_bp);
  const diaValues = data.bp_series.map((p) => p.diastolic_bp);
  const bpMin = 50;
  const bpMax = Math.max(190, ...(sysValues.length ? sysValues : [160]));
  const sysPts = computePolylinePoints(sysValues, width, height, bpMin, bpMax);
  const diaPts = computePolylinePoints(diaValues, width, height, bpMin, bpMax);

  // 140 mmHg clinical review threshold line
  const threshNorm = (140 - bpMin) / Math.max(bpMax - bpMin, 1);
  const threshY = height - 18 - threshNorm * (height - 36);

  const gluValues = data.glucose_series.map((p) => p.glucose_mmol);
  const gluMin = 2;
  const gluMax = Math.max(16, ...(gluValues.length ? gluValues : [12]));
  const gluPts = computePolylinePoints(gluValues, width, height, gluMin, gluMax);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Blood Pressure Trend Chart */}
      <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">Longitudinal Blood Pressure Trend</h2>
            <p className="text-xs text-muted">
              Systolic (berry) &amp; Diastolic (rose) mmHg vs. 140 mmHg review threshold
            </p>
          </div>
          <span className="rounded-full bg-soft px-3 py-1 text-xs font-bold text-berry">
            {data.bp_series.length} reading(s)
          </span>
        </div>

        {data.bp_series.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-warm p-5 text-xs text-muted">No blood pressure measurements recorded yet.</p>
        ) : (
          <div className="mt-4">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible rounded-2xl bg-warm p-2">
              <line
                x1={20}
                x2={width - 20}
                y1={threshY}
                y2={threshY}
                stroke="#E83E78"
                strokeDasharray="5 4"
                strokeWidth="1.2"
              />
              <text x={24} y={Math.max(threshY - 4, 12)} fill="#A91F55" fontSize="10" fontWeight="600">
                140 mmHg Clinical Review Threshold
              </text>

              {sysPts && (
                <polyline fill="none" stroke="#A91F55" strokeWidth="2.6" strokeLinecap="round" points={sysPts} />
              )}
              {diaPts && (
                <polyline fill="none" stroke="#E83E78" strokeWidth="2.2" strokeLinecap="round" points={diaPts} />
              )}

              {data.bp_series.map((pt, idx) => {
                const x =
                  data.bp_series.length === 1
                    ? width / 2
                    : 24 + (idx / (data.bp_series.length - 1)) * (width - 48);
                const ySys =
                  height - 18 - ((pt.systolic_bp - bpMin) / Math.max(bpMax - bpMin, 1)) * (height - 36);
                return (
                  <g key={pt.recorded_at + idx}>
                    <circle cx={x} cy={ySys} r="4.5" fill={pt.is_abnormal ? "#A91F55" : "#292333"} />
                    <text x={x} y={Math.max(ySys - 8, 12)} textAnchor="middle" fontSize="9.5" fill="#292333">
                      {pt.systolic_bp}/{pt.diastolic_bp}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* Blood Glucose Trend Chart */}
      <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">Longitudinal Blood Glucose Trend</h2>
            <p className="text-xs text-muted">Blood glucose readings (mmol/L) over time</p>
          </div>
          <span className="rounded-full bg-soft px-3 py-1 text-xs font-bold text-berry">
            {data.glucose_series.length} reading(s)
          </span>
        </div>

        {data.glucose_series.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-warm p-5 text-xs text-muted">No blood glucose readings recorded yet.</p>
        ) : (
          <div className="mt-4">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible rounded-2xl bg-warm p-2">
              {gluPts && (
                <polyline fill="none" stroke="#A91F55" strokeWidth="2.6" strokeLinecap="round" points={gluPts} />
              )}
              {data.glucose_series.map((pt, idx) => {
                const x =
                  data.glucose_series.length === 1
                    ? width / 2
                    : 24 + (idx / (data.glucose_series.length - 1)) * (width - 48);
                const y =
                  height - 18 - ((pt.glucose_mmol - gluMin) / Math.max(gluMax - gluMin, 1)) * (height - 36);
                return (
                  <g key={pt.recorded_at + idx}>
                    <circle cx={x} cy={y} r="4.5" fill={pt.is_abnormal ? "#E83E78" : "#292333"} />
                    <text x={x} y={Math.max(y - 8, 12)} textAnchor="middle" fontSize="9.5" fill="#292333">
                      {pt.glucose_mmol} ({pt.context})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>
    </div>
  );
}
