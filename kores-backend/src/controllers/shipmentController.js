import crypto from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { computeShipmentFields } from '../utils/shipmentCompute.js';
import { filterShipmentsForUser, getUserVisibility } from '../utils/visibility.js';

const createShipmentSchema = z
  .object({
    datasetId: z.string().uuid().optional().nullable(),
    datasetName: z.string().trim().min(1).max(255).optional().nullable(),
    destination: z.string().trim().min(1, 'Destination is required.').max(120),
    srNo: z.string().max(100).optional().nullable(),
    party: z.string().max(200).optional().nullable(),
    consignee: z.string().max(200).optional().nullable(),
    portOfLoading: z.string().max(120).optional().nullable(),
    portOfDischarge: z.string().max(120).optional().nullable(),
    finalDestination: z.string().max(120).optional().nullable(),
    invoiceNumber: z.string().max(150).optional().nullable(),
    termsOfShipment: z.string().max(100).optional().nullable(),
    carrier: z.string().max(150).optional().nullable(),
    vehicleDetails: z.string().max(200).optional().nullable(),
    stuffingPlace: z.string().max(150).optional().nullable(),
    containerNumber: z.string().max(100).optional().nullable(),
    billOfLading: z.string().max(150).optional().nullable(),
    billOfLadingReleaseDate: z.string().optional().nullable(),
    pickupDate: z.string().optional().nullable(),
    clearanceDate: z.string().optional().nullable(),
    stuffingDate: z.string().optional().nullable(),
    etd: z.string().optional().nullable(),
    actualSailingDate: z.string().optional().nullable(),
    estimatedArrivalPortDate: z.string().optional().nullable(),
    dischargeDate: z.string().optional().nullable(),
    containerReleasedFromPort: z.string().optional().nullable(),
    estimatedArrivalDestinationDate: z.string().optional().nullable(),
    deliveryDate: z.string().optional().nullable(),
    emptyReturnDate: z.string().optional().nullable(),
    portToPortTransitDays: z.union([z.string(), z.number()]).optional().nullable(),
    pickupToDeliveryDays: z.union([z.string(), z.number()]).optional().nullable(),
    explicitStatus: z.string().max(50).optional().nullable(),
    remarks: z.string().max(2000).optional().nullable(),
  })
  .refine(
    (d) => Boolean(d.containerNumber?.trim() || d.billOfLading?.trim() || d.invoiceNumber?.trim()),
    { message: 'Provide at least one identifier: Container No, BL No, or Invoice No.' }
  );

export async function createShipment(req, res) {
  const parsed = createShipmentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Invalid shipment payload.',
      errors: parsed.error.flatten(),
    });
  }

  const input = parsed.data;
  const computed = computeShipmentFields(input);

  const result = await prisma.$transaction(async (tx) => {
    let dataset = null;
    if (input.datasetId) {
      dataset = await tx.dataset.findUnique({ where: { id: input.datasetId } });
      if (!dataset) {
        const err = new Error('Selected dataset not found.');
        err.status = 404;
        throw err;
      }
    } else {
      const targetName = input.datasetName?.trim() || 'Manual Entries';
      dataset = await tx.dataset.findFirst({
        where: { fileName: targetName },
        orderBy: { createdAt: 'desc' },
      });
      if (!dataset) {
        dataset = await tx.dataset.create({
          data: {
            fileName: targetName,
            recordCount: 0,
            destinations: [],
            uploadedById: req.user.id,
          },
        });
      }
    }

    const shipmentId = crypto.randomUUID();
    const sourceRecordId = `manual_${Date.now()}`;
    const insertedRows = await tx.$queryRaw`
      INSERT INTO "shipments" (
        "id", "datasetId", "sourceRecordId", "containerNumber", "billOfLading",
        "invoiceNumber", "carrier", "destination", "status", "isExcluded",
        "isOver65Days", "legBtoB1Days", "data", "createdAt", "updatedAt"
      )
      VALUES (
        ${shipmentId}::uuid,
        ${dataset.id}::uuid,
        ${sourceRecordId},
        ${computed.containerNumber},
        ${computed.billOfLading},
        ${computed.invoiceNumber},
        ${computed.carrier},
        ${computed.destination},
        ${computed.status},
        false,
        ${computed.isOver65Days},
        ${computed.legBtoB1Days},
        ${JSON.stringify(computed.data)}::jsonb,
        NOW(),
        NOW()
      )
      RETURNING "id", "isExcluded", "data"
    `;
    const created = insertedRows[0];

    const existingDests = Array.isArray(dataset.destinations) ? dataset.destinations : [];
    const nextDests =
      computed.destination && !existingDests.includes(computed.destination)
        ? [...existingDests, computed.destination]
        : existingDests;

    const updatedDataset = await tx.dataset.update({
      where: { id: dataset.id },
      data: {
        recordCount: { increment: 1 },
        destinations: nextDests,
      },
    });

    return { created, updatedDataset };
  });

  const { created, updatedDataset } = result;
  res.status(201).json({
    shipment: { ...created.data, id: created.id, isExcluded: created.isExcluded },
    dataset: {
      id: updatedDataset.id,
      fileName: updatedDataset.fileName,
      recordCount: updatedDataset.recordCount,
      destinations: updatedDataset.destinations,
      timestamp: updatedDataset.createdAt,
    },
  });
}

export async function listShipments(req, res) {
  const { datasetId, destination, status, search } = req.query;
  const where = {
    ...(datasetId ? { datasetId } : {}),
    ...(destination ? { destination } : {}),
    ...(status ? { status } : {}),
    ...(req.query.includeExcluded === 'true' ? {} : { isExcluded: false }),
    ...(search
      ? {
          OR: [
            { containerNumber: { contains: search, mode: 'insensitive' } },
            { billOfLading: { contains: search, mode: 'insensitive' } },
            { invoiceNumber: { contains: search, mode: 'insensitive' } },
            { destination: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [rows, visibility] = await Promise.all([
    prisma.shipment.findMany({ where, orderBy: { createdAt: 'asc' }, take: 20000 }),
    getUserVisibility(req.user.id, req.user.role),
  ]);

  const visibleRows = filterShipmentsForUser(rows, req.user, visibility);
  res.json({
    shipments: visibleRows.map((s) => ({ ...s.data, id: s.id, isExcluded: s.isExcluded })),
  });
}

export async function toggleExclusion(req, res) {
  const { excluded, reason } = req.body;
  if (typeof excluded !== 'boolean') {
    return res.status(400).json({ message: 'excluded must be true or false.' });
  }
  const shipment = await prisma.shipment.findUnique({ where: { id: req.params.id } });
  if (!shipment) return res.status(404).json({ message: 'Shipment not found.' });

  await prisma.$transaction(async (tx) => {
    await tx.shipment.update({ where: { id: shipment.id }, data: { isExcluded: excluded } });
    if (excluded) {
      await tx.shipmentExclusion.upsert({
        where: { shipmentId: shipment.id },
        create: { shipmentId: shipment.id, userId: req.user.id, reason: reason || null },
        update: { userId: req.user.id, reason: reason || null },
      });
    } else {
      await tx.shipmentExclusion.deleteMany({ where: { shipmentId: shipment.id } });
    }
  });
  res.json({ id: shipment.id, isExcluded: excluded });
}
