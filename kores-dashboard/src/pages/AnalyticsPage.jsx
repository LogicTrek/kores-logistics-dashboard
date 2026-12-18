import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

function ChartCard({ title, children, note }) {
  return (
    <div className="card p-5">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        {note && <p className="text-xs text-text-secondary mt-0.5">{note}</p>}
      </div>
      {children}
    </div>
  );
}

const TIP = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg p-3 text-xs">
      {label && <p className="font-semibold text-text-primary mb-1">{label}</p>}
      {payload.map((e, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: e.color || e.fill }} />
          <span className="text-text-secondary">{e.name}:</span>
          <span className="font-medium text-text-primary">{e.value}</span>
        </div>
      ))}
    </div>
  );
};

function buildCarrierPerf(shipments) {
  const map = {};
  shipments.forEach(s => {
    const c = s.carrier || 'Unknown';
    if (!map[c]) map[c] = { carrier: c, total: 0, delivered: 0, inTransit: 0, over65: 0, totalTransit: 0, count: 0 };
    map[c].total++;
    if (s.status === 'delivered') map[c].delivered++;
    if (s.status === 'inTransit') map[c].inTransit++;
    if (s.isOver65Days) map[c].over65++;
    if (s.legBtoB1Days != null && s.legBtoB1Days > 0 && s.legBtoB1Days < 180) {
      map[c].totalTransit += s.legBtoB1Days;
      map[c].count++;
    }
  });
  return Object.values(map).map(d => ({
    ...d,
    avgTransit: d.count > 0 ? Math.round(d.totalTransit / d.count) : null,
  })).sort((a, b) => b.total - a.total);
}

function buildMonthlyByDest(shipments) {
  const map = {};
  shipments.forEach(s => {
    const dateRef = s.actualSailingDate || s.etd;
    if (!dateRef) return;
    const key = dateRef.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
    if (!map[key]) map[key] = { month: key };
    const dest = s.destination || 'Other';
    map[key][dest] = (map[key][dest] || 0) + 1;
  });
  return Object.values(map).sort((a, b) => {
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const parse = str => { const [m, y] = str.split(' '); return parseInt('20'+y)*12+months.indexOf(m); };
    return parse(a.month) - parse(b.month);
  });
}

export default function AnalyticsPage({ shipments }) {
  const active = shipments.filter(s => !s.isExcluded);
  const carrierPerf = buildCarrierPerf(active);
  const monthlyByDest = buildMonthlyByDest(active);

  // Transit time distribution for B to B1 with 65-day benchmark
  const transitBuckets = { '<45': 0, '45-55': 0, '55-65': 0, '>65 (Delayed)': 0 };
  active.forEach(s => {
    const d = s.legBtoB1Days;
    if (d == null || d <= 0 || d > 180) return;
    if (d < 45) transitBuckets['<45']++;
    else if (d <= 55) transitBuckets['45-55']++;
    else if (d <= 65) transitBuckets['55-65']++;
    else transitBuckets['>65 (Delayed)']++;
  });
  const transitDistData = Object.entries(transitBuckets).map(([range, count]) => ({
    range,
    count,
    isOver65: range.includes('>65'),
  }));

  // List of shipments exceeding 65 days
  const over65Shipments = active
    .filter(s => s.isOver65Days)
    .map(s => ({
      container: s.containerNumber || s.id,
      days: s.legBtoB1Days,
      carrier: s.carrier || '—',
      destination: s.destination,
    }))
    .slice(0, 20);

  const allDestinations = [...new Set(active.map(s => s.destination).filter(Boolean))];
  const DEST_COLORS = ['#3478F6','#14243A','#16A36A','#E5A000','#DC5252','#8B5CF6'];

  return (
    <div className="space-y-6">
      {/* 65-Day Benchmark Alert Banner if any delayed */}
      {over65Shipments.length > 0 && (
        <div className="card p-4 bg-red-50/50 border border-danger/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-danger/10 text-danger flex items-center justify-center font-bold text-sm">
              ⚠
            </span>
            <div>
              <p className="text-sm font-semibold text-danger">
                {over65Shipments.length} Shipment(s) Exceeding 65 Days Sailing Transit Target
              </p>
              <p className="text-xs text-text-secondary mt-0.5">
                Target benchmark from Nhava Sheva to Port of Discharge is 65 days (Leg B to B1).
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-danger px-2.5 py-1 bg-white rounded border border-danger/20">
            {over65Shipments.length} Critical
          </span>
        </div>
      )}

      {/* Carrier Performance */}
      <ChartCard title="Carrier Performance & 65-Day Target Compliance" note="Shipment volumes, avg sailing days, and overdue (>65d) counts by carrier">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={carrierPerf} margin={{ left: 0, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="carrier" tick={{ fontSize: 11 }} />
            <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} unit="d" />
            <Tooltip content={<TIP />} />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Bar yAxisId="left" dataKey="total" fill="#3478F6" name="Total Shipments" radius={[3,3,0,0]} maxBarSize={32} />
            <Bar yAxisId="left" dataKey="over65" fill="#DC5252" name="Over 65 Days" radius={[3,3,0,0]} maxBarSize={32} />
            <Bar yAxisId="right" dataKey="avgTransit" fill="#14243A" name="Avg Transit (B→B1 d)" radius={[3,3,0,0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Transit distribution against 65-day benchmark */}
        <ChartCard title="Nhava Sheva to Dest Port Transit Distribution (B → B1)" note="Red bucket highlights shipments exceeding the 65-day target benchmark">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={transitDistData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="range" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<TIP />} />
              <Bar
                dataKey="count"
                fill="#3478F6"
                name="Shipments"
                radius={[4,4,0,0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Monthly Shipments by Destination */}
        <ChartCard title="Monthly Shipments by Destination">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={monthlyByDest} margin={{ left: 0, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<TIP />} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              {allDestinations.map((dest, i) => (
                <Bar key={dest} dataKey={dest} fill={DEST_COLORS[i % DEST_COLORS.length]} radius={[3,3,0,0]} maxBarSize={28} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Critical Over-65 Days Table if available */}
      {over65Shipments.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-red-50/40 flex items-center justify-between">
            <h3 className="text-xs font-bold text-danger uppercase tracking-wider">
              Shipments Exceeding 65 Days in Transit (B to B1 Projection)
            </h3>
            <span className="text-xs text-text-secondary">{over65Shipments.length} record(s)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-text-secondary">
                  <th className="px-4 py-2.5 text-left font-semibold">Container</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Destination</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Carrier</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Sailing Days (B→B1)</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Over Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {over65Shipments.map((s, idx) => (
                  <tr key={idx} className="hover:bg-red-50/20">
                    <td className="px-4 py-2.5 font-mono font-medium text-text-primary">{s.container}</td>
                    <td className="px-4 py-2.5">{s.destination}</td>
                    <td className="px-4 py-2.5">{s.carrier}</td>
                    <td className="px-4 py-2.5 font-bold text-danger font-mono">{s.days} days</td>
                    <td className="px-4 py-2.5 text-danger font-semibold">+{s.days - 65} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
