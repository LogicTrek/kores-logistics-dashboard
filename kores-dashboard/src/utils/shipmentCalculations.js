import { classifyStatus } from './statusClassifier.js';

/**
 * Enrich raw shipments with computed status and validation flags.
 * Also detect duplicates by container number.
 */
export function normalizeShipments(rawShipments) {
  if (!rawShipments || rawShipments.length === 0) return [];

  // Detect duplicates by container number
  const containerCount = {};
  rawShipments.forEach(s => {
    if (s.containerNumber) {
      containerCount[s.containerNumber] = (containerCount[s.containerNumber] || 0) + 1;
    }
  });

  return rawShipments.map(s => ({
    ...s,
    status: classifyStatus(s),
    isPotentialDuplicate: s.containerNumber ? containerCount[s.containerNumber] > 1 : false,
    isExcluded: false, // user can exclude duplicates
  }));
}

/**
 * Calculate summary validation statistics for an import.
 */
export function calculateImportStats(shipments) {
  const total = shipments.length;
  const missingContainer = shipments.filter(s => !s.containerNumber).length;
  const duplicates = shipments.filter(s => s.isPotentialDuplicate).length;
  const invalidDates = shipments.filter(s => s._hasInvalidDates).length;
  const incomplete = shipments.filter(s => s._missingFields.length > 0).length;
  const valid = shipments.filter(s =>
    s.containerNumber &&
    !s._hasInvalidDates &&
    s._missingFields.length === 0
  ).length;

  return { total, valid, missingContainer, duplicates, invalidDates, incomplete };
}

/**
 * Calculate dashboard KPIs from active (non-excluded) shipments.
 */
export function calculateKPIs(shipments) {
  const active = shipments.filter(s => !s.isExcluded);

  const byStatus = {
    delivered: active.filter(s => s.status === 'delivered').length,
    inTransit: active.filter(s => s.status === 'inTransit').length,
    preShipment: active.filter(s => s.status === 'preShipment').length,
  };

  // Shipments exceeding 65 days in transit (B to B1)
  const over65DaysCount = active.filter(s => s.isOver65Days).length;

  // Average transit times for each stage
  const calcAvg = (getter, max = 200) => {
    const vals = active.map(getter).filter(v => v != null && v > 0 && v < max);
    return vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };

  const avgLegAtoB = calcAvg(s => s.legAtoBDays, 90);
  const avgLegBtoB1 = calcAvg(s => s.legBtoB1Days, 180);
  const avgLegB1toC = calcAvg(s => s.legB1toCDays, 90);
  const avgLegAtoC = calcAvg(s => s.legAtoCDays, 365);

  // Build dynamic destination breakdown
  const destNames = [...new Set(active.map(s => s.destination).filter(Boolean))];
  const byDestination = {};
  destNames.forEach(d => { byDestination[d] = active.filter(s => s.destination === d).length; });

  return {
    total: active.length,
    ...byStatus,
    over65DaysCount,
    avgTransitTime: avgLegBtoB1, // Port-to-Port (B to B1 benchmark 65d)
    avgLegAtoB,
    avgLegBtoB1,
    avgLegB1toC,
    avgLegAtoC,
    byDestination,
    destinations: destNames,
  };
}

/**
 * Build chart-ready data from shipments.
 */
export function buildChartData(shipments) {
  const active = shipments.filter(s => !s.isExcluded);

  // Carrier distribution
  const carrierMap = {};
  active.forEach(s => {
    const carrier = s.carrier || 'Unknown';
    carrierMap[carrier] = (carrierMap[carrier] || 0) + 1;
  });
  const carrierData = Object.entries(carrierMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const buildMonthlyCounts = (rows, getDate) => {
    const map = {};
    rows.forEach(s => {
      const dateRef = getDate(s);
      if (!(dateRef instanceof Date) || Number.isNaN(dateRef.getTime())) return;
      const key = dateRef.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
      map[key] = (map[key] || 0) + 1;
    });
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const parse = str => {
      const [m, y] = str.split(' ');
      return parseInt('20' + y, 10) * 12 + months.indexOf(m);
    };
    return Object.entries(map)
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => parse(a.month) - parse(b.month));
  };

  // Monthly shipment volumes (by actual sailing date or ETD)
  const monthlyData = buildMonthlyCounts(active, s => s.actualSailingDate || s.etd || s.stuffingDate);

  // Monthly delivery volumes (by final delivery date)
  const monthlyDeliveryData = buildMonthlyCounts(active, s => s.deliveryDate);

  // Status distribution (3 core statuses)
  const statusData = [
    { name: 'Delivered', value: active.filter(s => s.status === 'delivered').length, color: '#16A36A' },
    { name: 'In Transit', value: active.filter(s => s.status === 'inTransit').length, color: '#3478F6' },
    { name: 'Pre-shipment', value: active.filter(s => s.status === 'preShipment').length, color: '#718096' },
  ].filter(d => d.value > 0);

  // Destination distribution — built dynamically from actual data
  const DEST_COLORS = ['#3478F6','#14243A','#16A36A','#E5A000','#DC5252','#8B5CF6','#EC4899','#06B6D4'];
  const destNames = [...new Set(active.map(s => s.destination).filter(Boolean))];
  const destinationData = destNames.map((name, i) => ({
    name,
    value: active.filter(s => s.destination === name).length,
    color: DEST_COLORS[i % DEST_COLORS.length],
  })).filter(d => d.value > 0);

  // Avg transit time by destination — dynamic
  const transitByDestination = destNames.map(dest => {
    const vals = active
      .filter(s => s.destination === dest && s.portToPortTransitDays != null && s.portToPortTransitDays > 0 && s.portToPortTransitDays < 180)
      .map(s => s.portToPortTransitDays);
    return {
      destination: dest,
      avgDays: vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0,
    };
  }).filter(d => d.avgDays > 0);

  // ETD vs Actual Sailing comparison (for analytics)
  const etdVsActual = active
    .filter(s => s.etd && s.actualSailingDate)
    .map(s => {
      const diff = Math.round((s.actualSailingDate - s.etd) / 86400000);
      return {
        id: s.id,
        container: s.containerNumber || s.id,
        diff,
        label: diff === 0 ? 'On time' : diff > 0 ? `${diff}d late` : `${Math.abs(diff)}d early`,
      };
    });

  return { carrierData, monthlyData, monthlyDeliveryData, statusData, destinationData, transitByDestination, etdVsActual };
}
