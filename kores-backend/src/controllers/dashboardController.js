import { prisma } from '../config/prisma.js';
import { filterShipmentsForUser, getUserVisibility } from '../utils/visibility.js';

export async function kpis(req, res) {
  const where = { isExcluded: false, ...(req.query.datasetId ? { datasetId: req.query.datasetId } : {}) };
  const [allRows, visibility] = await Promise.all([
    prisma.shipment.findMany({
      where,
      select: { id: true, datasetId: true, status: true, isOver65Days: true, legBtoB1Days: true, destination: true, data: true },
    }),
    getUserVisibility(req.user.id, req.user.role),
  ]);
  const rows = filterShipmentsForUser(allRows, req.user, visibility);

  const avg = (key) => {
    const vals = rows.map((r) => r.data?.[key]).filter((v) => typeof v === 'number' && v > 0);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const byDestination = {};
  for (const r of rows) {
    if (r.destination) byDestination[r.destination] = (byDestination[r.destination] || 0) + 1;
  }
  res.json({
    kpis: {
      total: rows.length,
      delivered: rows.filter((r) => r.status === 'delivered').length,
      inTransit: rows.filter((r) => r.status === 'inTransit').length,
      preShipment: rows.filter((r) => r.status === 'preShipment').length,
      over65DaysCount: rows.filter((r) => r.isOver65Days).length,
      avgTransitTime: avg('legBtoB1Days'),
      avgLegAtoB: avg('legAtoBDays'),
      avgLegBtoB1: avg('legBtoB1Days'),
      avgLegB1toC: avg('legB1toCDays'),
      avgLegAtoC: avg('legAtoCDays'),
      byDestination,
      destinations: Object.keys(byDestination),
    },
  });
}

export async function analytics(req, res) {
  const where = { isExcluded: false, ...(req.query.datasetId ? { datasetId: req.query.datasetId } : {}) };
  const [allRows, visibility] = await Promise.all([
    prisma.shipment.findMany({
      where,
      select: { id: true, datasetId: true, carrier: true, status: true, destination: true, isOver65Days: true, legBtoB1Days: true, data: true },
    }),
    getUserVisibility(req.user.id, req.user.role),
  ]);
  const rows = filterShipmentsForUser(allRows, req.user, visibility);

  const countBy = (key) =>
    Object.entries(
      rows.reduce((a, r) => {
        const v = r[key] || 'Unknown';
        a[v] = (a[v] || 0) + 1;
        return a;
      }, {})
    )
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

  res.json({
    carrierData: countBy('carrier'),
    statusData: [
      { name: 'Delivered', value: rows.filter((r) => r.status === 'delivered').length },
      { name: 'In Transit', value: rows.filter((r) => r.status === 'inTransit').length },
      { name: 'Pre-shipment', value: rows.filter((r) => r.status === 'preShipment').length },
    ].filter((x) => x.value),
    over65: rows.filter((r) => r.isOver65Days).length,
    transitByDestination: Object.entries(
      rows.reduce((a, r) => {
        if (r.destination && r.legBtoB1Days > 0) {
          (a[r.destination] ??= []).push(r.legBtoB1Days);
        }
        return a;
      }, {})
    ).map(([destination, vals]) => ({
      destination,
      avgDays: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
    })),
  });
}
