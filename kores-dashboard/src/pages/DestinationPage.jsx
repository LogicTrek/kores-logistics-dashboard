import React, { useState } from 'react';
import { Package, CheckCircle, Ship, Truck, Timer, AlertTriangle } from 'lucide-react';
import KPICard from '../components/KPICard.jsx';
import ShipmentTable from '../components/ShipmentTable.jsx';
import ShipmentDetails from '../components/ShipmentDetails.jsx';
import { CarrierBarChart, StatusPieChart, MonthlyTrendChart, MonthlyDeliveryChart } from '../components/ShipmentCharts.jsx';
import { calculateKPIs, buildChartData } from '../utils/shipmentCalculations.js';

export default function DestinationPage({ shipments, destination, globalSearch, userRole }) {
  const [selected, setSelected] = useState(null);
  const showCarrierChart = userRole !== 'CLIENT';

  const destShipments = shipments.filter(s => s.destination === destination && !s.isExcluded);
  const kpis = calculateKPIs(destShipments);
  const charts = buildChartData(destShipments);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        <KPICard title="Total Shipments" value={kpis.total} subtitle={destination} icon={Package} iconColor="#3478F6" />
        <KPICard title="Pre-shipment" value={kpis.preShipment} subtitle="Awaiting sailing" icon={Truck} iconColor="#718096" />
        <KPICard title="In Transit" value={kpis.inTransit} subtitle="Vessel sailed" icon={Ship} iconColor="#3478F6" />
        <KPICard title="Delivered" value={kpis.delivered} subtitle="Completed" icon={CheckCircle} iconColor="#16A36A" />
        <KPICard title="Over 65d Transit" value={kpis.over65DaysCount} subtitle="Target exceeded" icon={AlertTriangle} iconColor="#DC5252" />
        <KPICard
          title="Avg Sailing (B→B1)"
          value={kpis.avgLegBtoB1 != null ? `${kpis.avgLegBtoB1}d` : '—'}
          subtitle="Target: ≤ 65d"
          icon={Timer}
          iconColor="#14243A"
        />
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-2 ${showCarrierChart ? 'xl:grid-cols-3' : ''} gap-4`}>
        <StatusPieChart data={charts.statusData} />
        {showCarrierChart && <CarrierBarChart data={charts.carrierData} />}
        <MonthlyTrendChart data={charts.monthlyData} />
        <MonthlyDeliveryChart data={charts.monthlyDeliveryData} />
      </div>

      <ShipmentTable
        shipments={destShipments}
        onSelectShipment={setSelected}
        globalSearch={globalSearch}
      />

      {selected && <ShipmentDetails shipment={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
