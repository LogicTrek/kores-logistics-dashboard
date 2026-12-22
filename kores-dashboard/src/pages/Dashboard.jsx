import React, { useState } from 'react';
import { Package, Truck, Ship, CheckCircle, Timer, AlertTriangle } from 'lucide-react';
import KPICard from '../components/KPICard.jsx';
import ShipmentCharts from '../components/ShipmentCharts.jsx';
import ShipmentTable from '../components/ShipmentTable.jsx';
import ShipmentDetails from '../components/ShipmentDetails.jsx';
import { exportToExcel } from '../utils/exportUtils.js';

export default function Dashboard({ shipments, kpis, chartData, globalSearch, userRole }) {
  const [selected, setSelected] = useState(null);

  if (!kpis) return null;

  return (
    <div className="space-y-6">
      {/* KPIs aligned to additional.md */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        <KPICard
          title="Total Shipments"
          value={kpis.total}
          subtitle="All active records"
          icon={Package}
          iconColor="#3478F6"
        />
        <KPICard
          title="Pre-shipment"
          value={kpis.preShipment}
          subtitle="Awaiting sailing (A to B)"
          icon={Truck}
          iconColor="#718096"
        />
        <KPICard
          title="In Transit"
          value={kpis.inTransit}
          subtitle="Vessel sailed (B to B1)"
          icon={Ship}
          iconColor="#3478F6"
        />
        <KPICard
          title="Delivered"
          value={kpis.delivered}
          subtitle="Completed deliveries (C)"
          icon={CheckCircle}
          iconColor="#16A36A"
        />
        <KPICard
          title="Over 65d Transit"
          value={kpis.over65DaysCount}
          subtitle="Exceeds B → B1 target"
          icon={AlertTriangle}
          iconColor="#DC5252"
        />
        <KPICard
          title="Avg Transit (B→B1)"
          value={kpis.avgLegBtoB1 != null ? `${kpis.avgLegBtoB1}d` : '—'}
          subtitle="Target: ≤ 65 days"
          icon={Timer}
          iconColor="#14243A"
        />
      </div>

      {/* Stage Transit Summary Banner */}
      <div className="card p-4 bg-white border border-gray-100 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-accent" />
          <span className="text-xs font-semibold text-text-primary uppercase tracking-wide">
            Average Stage Durations:
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <span className="text-text-secondary">Pre-shipment (A → B): </span>
            <span className="font-semibold text-text-primary">
              {kpis.avgLegAtoB != null ? `${kpis.avgLegAtoB} days` : '—'}
            </span>
          </div>
          <div>
            <span className="text-text-secondary">Sailing Transit (B → B1): </span>
            <span className="font-semibold text-text-primary">
              {kpis.avgLegBtoB1 != null ? `${kpis.avgLegBtoB1} days` : '—'}
            </span>
            <span className="text-[10px] text-text-secondary ml-1">(Target: 65d)</span>
          </div>
          <div>
            <span className="text-text-secondary">Port to Delivery (B1 → C): </span>
            <span className="font-semibold text-text-primary">
              {kpis.avgLegB1toC != null ? `${kpis.avgLegB1toC} days` : '—'}
            </span>
          </div>
          <div>
            <span className="text-text-secondary">Overall Pickup to Delivery (A → C): </span>
            <span className="font-bold text-accent">
              {kpis.avgLegAtoC != null ? `${kpis.avgLegAtoC} days` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Charts */}
      <ShipmentCharts chartData={chartData} showCarrierChart={userRole !== 'CLIENT'} />

      {/* Shipments Table */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">Shipment Tracking Records</h2>
            <p className="text-xs text-text-secondary">Track stage transit times and 65-day benchmark compliance</p>
          </div>
          <button
            onClick={() => exportToExcel(shipments.filter(s => !s.isExcluded))}
            className="btn-secondary text-xs py-1.5 px-3"
          >
            Export All Records
          </button>
        </div>
        <ShipmentTable
          shipments={shipments}
          onSelectShipment={setSelected}
          globalSearch={globalSearch}
        />
      </div>

      {selected && <ShipmentDetails shipment={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
