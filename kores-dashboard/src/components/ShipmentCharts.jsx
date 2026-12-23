import React from 'react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
  LineChart, Line, AreaChart, Area
} from 'recharts';

const CUSTOM_TOOLTIP = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-gray-100 rounded-lg shadow-lg p-3 text-xs">
      {label && <p className="font-semibold text-text-primary mb-1">{label}</p>}
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color || entry.fill }} />
          <span className="text-text-secondary">{entry.name || entry.dataKey}:</span>
          <span className="font-medium text-text-primary">{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

function ChartCard({ title, children, className = '' }) {
  return (
    <div className={`card p-5 ${className}`}>
      <h3 className="text-sm font-semibold text-text-primary mb-4">{title}</h3>
      {children}
    </div>
  );
}

export function DestinationPieChart({ data }) {
  if (!data || data.length === 0) return null;
  return (
    <ChartCard title="Shipment Distribution by Destination">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<CUSTOM_TOOLTIP />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function StatusPieChart({ data }) {
  if (!data || data.length === 0) return null;
  return (
    <ChartCard title="Shipment Status Distribution">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<CUSTOM_TOOLTIP />} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function CarrierBarChart({ data }) {
  if (!data || data.length === 0) return null;
  return (
    <ChartCard title="Shipments by Carrier">
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} layout="vertical" margin={{ left: 10, right: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11 }} />
          <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 11 }} />
          <Tooltip content={<CUSTOM_TOOLTIP />} />
          <Bar dataKey="count" fill="#3478F6" radius={[0, 4, 4, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function MonthlyTrendChart({ data }) {
  if (!data || data.length === 0) return null;
  return (
    <ChartCard title="Monthly Shipment Volumes">
      <ResponsiveContainer width="100%" height={200}>
        <AreaChart data={data} margin={{ left: 0, right: 10 }}>
          <defs>
            <linearGradient id="shipGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3478F6" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#3478F6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip content={<CUSTOM_TOOLTIP />} />
          <Area type="monotone" dataKey="count" stroke="#3478F6" strokeWidth={2} fill="url(#shipGrad)" name="Shipments" />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function MonthlyDeliveryChart({ data }) {
  if (!data || data.length === 0) return null;
  return (
    <ChartCard title="Monthly Delivery Volumes">
      <ResponsiveContainer width="100%" height={200}>
        <AreaChart data={data} margin={{ left: 0, right: 10 }}>
          <defs>
            <linearGradient id="delivGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#16A36A" stopOpacity={0.18} />
              <stop offset="95%" stopColor="#16A36A" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
          <Tooltip content={<CUSTOM_TOOLTIP />} />
          <Area type="monotone" dataKey="count" stroke="#16A36A" strokeWidth={2} fill="url(#delivGrad)" name="Deliveries" />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function TransitTimeChart({ data }) {
  if (!data || data.length === 0) return null;
  return (
    <ChartCard title="Avg. Transit Time by Destination (days)">
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ left: 0, right: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="destination" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip content={<CUSTOM_TOOLTIP />} />
          <Bar dataKey="avgDays" fill="#14243A" radius={[4, 4, 0, 0]} maxBarSize={60} name="Avg Days" />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export default function ShipmentCharts({ chartData, showCarrierChart = true }) {
  if (!chartData) return null;
  const { carrierData, monthlyData, monthlyDeliveryData, statusData, destinationData, transitByDestination } = chartData;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      <DestinationPieChart data={destinationData} />
      <StatusPieChart data={statusData} />
      {showCarrierChart && <CarrierBarChart data={carrierData} />}
      <MonthlyTrendChart data={monthlyData} />
      <MonthlyDeliveryChart data={monthlyDeliveryData} />
      <TransitTimeChart data={transitByDestination} />
    </div>
  );
}
