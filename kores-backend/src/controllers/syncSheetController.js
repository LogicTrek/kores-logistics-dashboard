import crypto from 'node:crypto';
import { prisma } from '../config/prisma.js';
import { computeShipmentFields } from '../utils/shipmentCompute.js';

function normColName(col) {
  return String(col || '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function cleanDestinationLabel(raw) {
  if (!raw) return 'Other';
  return String(raw)
    .replace(/\s*(MX|MEXICO)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function asString(v) {
  if (v == null || v === '') return null;
  const s = String(v).trim();
  return s === '' ? null : s;
}

/**
 * Normalize a raw Google Sheet row (either raw sheet headers or camelCase keys)
 * into the canonical input shape expected by computeShipmentFields().
 */
function normalizeSheetRow(rawRow, fallbackDestination) {
  if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) return null;

  const byNorm = {};
  for (const [k, v] of Object.entries(rawRow)) {
    byNorm[normColName(k)] = v;
  }

  const pick = (camelKey, matchers = []) => {
    if (rawRow[camelKey] !== undefined && rawRow[camelKey] !== null && rawRow[camelKey] !== '') {
      return rawRow[camelKey];
    }
    for (const [norm, val] of Object.entries(byNorm)) {
      if (val == null || val === '') continue;
      if (matchers.some((fn) => fn(norm))) return val;
    }
    return null;
  };

  const containerNumber = asString(
    pick('containerNumber', [
      (n) => n.includes('container') && (/\bno\b/.test(n) || n.includes('number')) && !n.includes('release'),
    ])
  );
  const billOfLading = asString(
    pick('billOfLading', [
      (n) => /\bbl\b/.test(n) && (/\bno\b/.test(n) || n.includes('number') || n.includes('date')) && !n.includes('release'),
    ])
  );
  const invoiceNumber = asString(pick('invoiceNumber', [(n) => n.includes('invoice')]));

  // Skip empty rows or repeated header rows
  if (!containerNumber && !billOfLading && !invoiceNumber) return null;
  if (
    containerNumber?.toLowerCase() === 'container no' ||
    billOfLading?.toLowerCase().startsWith('bl no')
  ) {
    return null;
  }

  const rawDest =
    asString(rawRow.destination) ||
    asString(pick('sourceSheet', [(n) => n.includes('source') && (n.includes('sheet') || n.includes('dest'))])) ||
    asString(rawRow.sheetName) ||
    asString(pick('finalDestination', [(n) => n === 'fpod' || n.includes('final port') || n.includes('final destination')])) ||
    asString(pick('portOfDischarge', [(n) => n === 'pod' || n.includes('port of disch')])) ||
    fallbackDestination ||
    'Google Sheet';

  const destination = cleanDestinationLabel(rawDest);

  return {
    destination,
    srNo: asString(pick('srNo', [(n) => (/\bsr\b|\bsr\./.test(n)) && (n.includes('no') || n.includes('.'))])),
    party: asString(pick('party', [(n) => n.includes('party') && !n.includes('consignee')])),
    consignee: asString(pick('consignee', [(n) => n.includes('consignee')])),
    portOfLoading: asString(pick('portOfLoading', [(n) => n === 'pol' || n.includes('port of load')])),
    portOfDischarge: asString(pick('portOfDischarge', [(n) => n === 'pod' || n.includes('port of disch')])),
    finalDestination: asString(pick('finalDestination', [(n) => n === 'fpod' || n.includes('final port') || n.includes('final destination')])),
    invoiceNumber,
    termsOfShipment: asString(pick('termsOfShipment', [(n) => n.includes('terms') && n.includes('shipment')])),
    carrier: asString(pick('carrier', [(n) => n.includes('carrier') && !/\bno\b/.test(n)])),
    vehicleDetails: asString(pick('vehicleDetails', [(n) => n.includes('vehicle') || n.includes('vehcile') || n.includes('lr detail')])),
    stuffingPlace: asString(pick('stuffingPlace', [(n) => n.includes('stuffing') && n.includes('place')])),
    containerNumber,
    billOfLading,
    billOfLadingReleaseDate: pick('billOfLadingReleaseDate', [(n) => /\bbl\b/.test(n) && n.includes('release')]),
    pickupDate: pick('pickupDate', [(n) => n.includes('pickup') && n.includes('date')]),
    clearanceDate: pick('clearanceDate', [(n) => n.includes('clearance') && n.includes('date')]),
    stuffingDate: pick('stuffingDate', [(n) => n.includes('stuffing') && n.includes('date')]),
    etd: pick('etd', [(n) => n === 'etd' || /\betd\b/.test(n)]),
    actualSailingDate: pick('actualSailingDate', [(n) => n.includes('actual') && n.includes('sail')]),
    estimatedArrivalPortDate: pick('estimatedArrivalPortDate', [
      (n) => /\beta\b/.test(n) && !n.includes('san luis') && !n.includes('slp') && !n.includes('destination') && !n.includes('final'),
    ]),
    dischargeDate: pick('dischargeDate', [(n) => n.includes('discharge') && n.includes('date')]),
    containerReleasedFromPort: pick('containerReleasedFromPort', [
      (n) => (n.includes('container') && n.includes('release') && n.includes('port')) || (n.includes('port') && n.includes('release')),
    ]),
    estimatedArrivalDestinationDate: pick('estimatedArrivalDestinationDate', [
      (n) => /\beta\b/.test(n) && (n.includes('san luis') || n.includes('slp') || n.includes('destination') || n.includes('final')),
    ]),
    deliveryDate: pick('deliveryDate', [
      (n) => (n === 'delivery date' || n === 'date of delivery' || (n.includes('delivery') && n.includes('date'))) && !n.includes('inferred') && !n.includes('month'),
    ]),
    emptyReturnDate: pick('emptyReturnDate', [(n) => n.includes('empty') && n.includes('return')]),
    portToPortTransitDays: pick('portToPortTransitDays', [(n) => n.includes('transit') && n.includes('port')]),
    pickupToDeliveryDays: pick('pickupToDeliveryDays', [(n) => n.includes('pickup') && n.includes('delivery') && n.includes('day')]),
    explicitStatus: asString(pick('explicitStatus', [(n) => n === 'status' || n.includes('shipment status')])),
    remarks: asString(pick('remarks', [(n) => n.includes('remark') || n.includes('note') || n.includes('comment')])),
  };
}

export async function syncSheet(req, res) {
  const expectedSecret = process.env.SYNC_SHEET_SECRET;
  if (!expectedSecret) {
    return res.status(500).json({ message: 'SYNC_SHEET_SECRET is not configured on the server.' });
  }

  const providedSecret = req.headers['x-sync-secret'];
  if (
    typeof providedSecret !== 'string' ||
    providedSecret.length !== expectedSecret.length ||
    !crypto.timingSafeEqual(Buffer.from(providedSecret), Buffer.from(expectedSecret))
  ) {
    return res.status(401).json({ message: 'Invalid or missing x-sync-secret header.' });
  }

  const body = req.body || {};
  const rawRows = Array.isArray(body.rows) ? body.rows : Array.isArray(body) ? body : [body];
  const datasetName = asString(body.datasetName) || asString(body.sheetName) || 'Google Sheet Sync';
  const fallbackDest = asString(body.destination) || asString(body.sheetName);

  const normalizedRows = rawRows
    .map((r) => normalizeSheetRow(r, fallbackDest))
    .filter(Boolean);

  const skipped = rawRows.length - normalizedRows.length;
  if (normalizedRows.length === 0) {
    return res.status(200).json({
      ok: true,
      inserted: 0,
      updated: 0,
      skipped,
      message: 'No non-empty shipment rows to sync.',
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    let dataset = body.datasetId
      ? await tx.dataset.findUnique({ where: { id: body.datasetId } })
      : await tx.dataset.findFirst({ where: { fileName: datasetName }, orderBy: { createdAt: 'desc' } });

    if (!dataset) {
      const adminUser = await tx.user.findFirst({
        where: { role: 'ADMIN', isActive: true },
        orderBy: { createdAt: 'asc' },
      });
      if (!adminUser) {
        const err = new Error('No active ADMIN user found to own synced dataset.');
        err.status = 500;
        throw err;
      }
      dataset = await tx.dataset.create({
        data: {
          fileName: datasetName,
          recordCount: 0,
          destinations: [],
          uploadedById: adminUser.id,
        },
      });
    }

    let inserted = 0;
    let updated = 0;
    const destSet = new Set(Array.isArray(dataset.destinations) ? dataset.destinations : []);

    for (const row of normalizedRows) {
      const computed = computeShipmentFields(row);
      if (computed.destination) destSet.add(computed.destination);

      const matchWhere = computed.containerNumber
        ? { datasetId: dataset.id, containerNumber: computed.containerNumber }
        : computed.billOfLading
        ? { datasetId: dataset.id, billOfLading: computed.billOfLading }
        : { datasetId: dataset.id, invoiceNumber: computed.invoiceNumber };

      const existing = await tx.shipment.findFirst({ where: matchWhere, select: { id: true } });

      if (existing) {
        await tx.shipment.update({
          where: { id: existing.id },
          data: {
            containerNumber: computed.containerNumber,
            billOfLading: computed.billOfLading,
            invoiceNumber: computed.invoiceNumber,
            carrier: computed.carrier,
            destination: computed.destination,
            status: computed.status,
            isOver65Days: computed.isOver65Days,
            legBtoB1Days: computed.legBtoB1Days,
            data: computed.data,
          },
        });
        updated++;
      } else {
        await tx.shipment.create({
          data: {
            datasetId: dataset.id,
            sourceRecordId: `gsheet_${Date.now()}_${inserted}`,
            containerNumber: computed.containerNumber,
            billOfLading: computed.billOfLading,
            invoiceNumber: computed.invoiceNumber,
            carrier: computed.carrier,
            destination: computed.destination,
            status: computed.status,
            isExcluded: false,
            isOver65Days: computed.isOver65Days,
            legBtoB1Days: computed.legBtoB1Days,
            data: computed.data,
          },
        });
        inserted++;
      }
    }

    const totalCount = await tx.shipment.count({ where: { datasetId: dataset.id } });
    await tx.dataset.update({
      where: { id: dataset.id },
      data: {
        recordCount: totalCount,
        destinations: Array.from(destSet),
      },
    });

    return { datasetId: dataset.id, datasetName: dataset.fileName, inserted, updated };
  });

  return res.status(200).json({
    ok: true,
    ...result,
    skipped,
  });
}
