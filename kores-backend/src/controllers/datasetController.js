import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { filterShipmentsForUser, getUserVisibility } from '../utils/visibility.js';

const shipmentSchema = z
  .object({
    id: z.string().optional(),
    containerNumber: z.string().nullable().optional(),
    billOfLading: z.string().nullable().optional(),
    invoiceNumber: z.string().nullable().optional(),
    carrier: z.string().nullable().optional(),
    destination: z.string().nullable().optional(),
    status: z.enum(['delivered', 'inTransit', 'preShipment']),
    isExcluded: z.boolean().optional(),
    isOver65Days: z.boolean().optional(),
    legBtoB1Days: z.number().int().nullable().optional(),
  })
  .passthrough();

const uploadSchema = z.object({
  fileName: z.string().min(1).max(255),
  shipments: z.array(shipmentSchema).min(1).max(20000),
  destinations: z.array(z.string()).default([]),
  importStats: z
    .object({
      total: z.number().int().nonnegative(),
      valid: z.number().int().nonnegative(),
      missingContainer: z.number().int().nonnegative(),
      duplicates: z.number().int().nonnegative(),
      invalidDates: z.number().int().nonnegative(),
      incomplete: z.number().int().nonnegative(),
    })
    .optional(),
  warnings: z.array(z.string()).default([]),
});

export async function createDataset(req, res) {
  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid import payload.', errors: parsed.error.flatten() });
  }
  const { fileName, shipments, destinations, importStats, warnings } = parsed.data;
  const result = await prisma.$transaction(async (tx) => {
    const dataset = await tx.dataset.create({
      data: { fileName, recordCount: shipments.length, destinations, uploadedById: req.user.id },
    });
    const shipmentRows = shipments.map((s) => ({
      datasetId: dataset.id,
      sourceRecordId: s.id || null,
      containerNumber: s.containerNumber || null,
      billOfLading: s.billOfLading || null,
      invoiceNumber: s.invoiceNumber || null,
      carrier: s.carrier || null,
      destination: s.destination || null,
      status: s.status,
      isExcluded: Boolean(s.isExcluded),
      isOver65Days: Boolean(s.isOver65Days),
      legBtoB1Days: s.legBtoB1Days ?? null,
      data: JSON.parse(JSON.stringify(s)),
    }));
    for (let i = 0; i < shipmentRows.length; i += 500) {
      await tx.shipment.createMany({ data: shipmentRows.slice(i, i + 500) });
    }
    const st = importStats || {
      total: shipments.length,
      valid: 0,
      missingContainer: 0,
      duplicates: 0,
      invalidDates: 0,
      incomplete: 0,
    };
    await tx.importLog.create({
      data: {
        datasetId: dataset.id,
        totalRecords: st.total,
        validRecords: st.valid,
        missingContainer: st.missingContainer,
        duplicates: st.duplicates,
        invalidDates: st.invalidDates,
        incomplete: st.incomplete,
        warnings,
      },
    });
    return dataset;
  });
  const saved = await prisma.shipment.findMany({ where: { datasetId: result.id }, orderBy: { createdAt: 'asc' } });
  res.status(201).json({
    dataset: {
      id: result.id,
      fileName: result.fileName,
      recordCount: result.recordCount,
      destinations: result.destinations,
      timestamp: result.createdAt,
    },
    shipments: saved.map((s) => ({ ...s.data, id: s.id, isExcluded: s.isExcluded })),
  });
}

export async function listDatasets(req, res) {
  const [datasets, visibility] = await Promise.all([
    prisma.dataset.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fileName: true,
        recordCount: true,
        destinations: true,
        createdAt: true,
        uploadedBy: { select: { name: true, email: true } },
      },
    }),
    getUserVisibility(req.user.id, req.user.role),
  ]);

  if (req.user.role === 'ADMIN' && visibility.mode === 'ALL' && visibility.hiddenShipmentIds.length === 0) {
    return res.json({ datasets: datasets.map((d) => ({ ...d, timestamp: d.createdAt })) });
  }

  // Filter datasets to those that contain at least 1 visible shipment for this user
  const allShipments = await prisma.shipment.findMany({
    where: { isExcluded: false },
    select: { id: true, datasetId: true, destination: true, data: true },
  });
  const visibleShipments = filterShipmentsForUser(allShipments, req.user, visibility);
  const countByDataset = new Map();
  const destsByDataset = new Map();
  for (const s of visibleShipments) {
    countByDataset.set(s.datasetId, (countByDataset.get(s.datasetId) || 0) + 1);
    if (s.destination) {
      if (!destsByDataset.has(s.datasetId)) destsByDataset.set(s.datasetId, new Set());
      destsByDataset.get(s.datasetId).add(s.destination);
    }
  }

  const filtered = datasets
    .filter((d) => (countByDataset.get(d.id) || 0) > 0)
    .map((d) => ({
      ...d,
      recordCount: countByDataset.get(d.id) || 0,
      destinations: Array.from(destsByDataset.get(d.id) || []),
      timestamp: d.createdAt,
    }));

  res.json({ datasets: filtered });
}

export async function getDataset(req, res) {
  const [d, visibility] = await Promise.all([
    prisma.dataset.findUnique({
      where: { id: req.params.id },
      include: { shipments: { orderBy: { createdAt: 'asc' } }, importLog: true },
    }),
    getUserVisibility(req.user.id, req.user.role),
  ]);
  if (!d) return res.status(404).json({ message: 'Dataset not found.' });

  const visibleRows = filterShipmentsForUser(d.shipments, req.user, visibility);
  const visibleDestinations = Array.from(new Set(visibleRows.map((s) => s.destination).filter(Boolean)));

  res.json({
    dataset: {
      id: d.id,
      fileName: d.fileName,
      recordCount: visibleRows.length,
      destinations: visibleDestinations.length > 0 ? visibleDestinations : d.destinations,
      timestamp: d.createdAt,
      shipments: visibleRows.map((s) => ({ ...s.data, id: s.id, isExcluded: s.isExcluded })),
    },
    importLog: d.importLog,
  });
}

export async function deleteDataset(req, res) {
  const d = await prisma.dataset.findUnique({ where: { id: req.params.id }, select: { id: true, uploadedById: true } });
  if (!d) return res.status(404).json({ message: 'Dataset not found.' });
  if (req.user.role !== 'ADMIN' && d.uploadedById !== req.user.id) {
    return res.status(403).json({ message: 'You can only delete datasets you uploaded.' });
  }
  await prisma.dataset.delete({ where: { id: d.id } });
  res.json({ message: 'Dataset deleted.' });
}
