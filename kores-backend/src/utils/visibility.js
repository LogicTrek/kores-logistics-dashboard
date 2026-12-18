import { prisma } from '../config/prisma.js';

function toStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.map((v) => String(v).trim()).filter(Boolean);
}

/**
 * Normalize a raw UserVisibility database record into a predictable shape.
 */
export function normalizeVisibility(record, role = 'EMPLOYEE') {
  if (!record) {
    return {
      mode: role === 'CLIENT' ? 'RESTRICTED' : 'ALL',
      allowedDestinations: [],
      allowedConsignees: [],
      allowedDatasetIds: [],
      allowedShipmentIds: [],
      hiddenShipmentIds: [],
    };
  }
  return {
    mode: record.mode === 'RESTRICTED' ? 'RESTRICTED' : 'ALL',
    allowedDestinations: toStringArray(record.allowedDestinations),
    allowedConsignees: toStringArray(record.allowedConsignees),
    allowedDatasetIds: toStringArray(record.allowedDatasetIds),
    allowedShipmentIds: toStringArray(record.allowedShipmentIds),
    hiddenShipmentIds: toStringArray(record.hiddenShipmentIds),
  };
}

/**
 * Load and normalize visibility settings for a given user ID and role.
 */
export async function getUserVisibility(userId, role = 'EMPLOYEE') {
  const record = await prisma.userVisibility.findUnique({ where: { userId } });
  return normalizeVisibility(record, role);
}

/**
 * Determine if a single shipment is visible to a user under their visibility settings.
 */
export function isShipmentVisible(shipment, user, visibility) {
  const vis = visibility || normalizeVisibility(null, user?.role);
  const hiddenSet = new Set(vis.hiddenShipmentIds);
  if (hiddenSet.has(shipment.id)) return false;

  if (user?.role === 'ADMIN' && vis.mode === 'ALL') {
    return true;
  }

  if (vis.mode === 'ALL') {
    return true;
  }

  // RESTRICTED mode
  const hasDatasetFilter = vis.allowedDatasetIds.length > 0;
  const hasDestFilter = vis.allowedDestinations.length > 0;
  const hasConsigneeFilter = vis.allowedConsignees.length > 0;
  const hasShipmentFilter = vis.allowedShipmentIds.length > 0;

  // Strict default: if all allow-lists are empty in RESTRICTED mode, nothing is visible.
  if (!hasDatasetFilter && !hasDestFilter && !hasConsigneeFilter && !hasShipmentFilter) {
    return false;
  }

  if (hasDatasetFilter && !vis.allowedDatasetIds.includes(shipment.datasetId)) {
    return false;
  }

  // Explicit per-shipment allow override (still respects hiddenShipmentIds and allowedDatasetIds)
  if (hasShipmentFilter && vis.allowedShipmentIds.includes(shipment.id)) {
    return true;
  }

  // If only allowedDatasetIds or allowedShipmentIds were configured, do not match by dest/consignee
  if (!hasDestFilter && !hasConsigneeFilter) {
    return hasDatasetFilter && !hasShipmentFilter;
  }

  if (hasDestFilter) {
    const dest = (shipment.destination || '').trim();
    if (!vis.allowedDestinations.includes(dest)) return false;
  }

  if (hasConsigneeFilter) {
    const consignee = String(shipment.data?.consignee || '').trim();
    if (!vis.allowedConsignees.includes(consignee)) return false;
  }

  return true;
}

/**
 * Filter an array of Shipment rows according to user role and visibility rules.
 */
export function filterShipmentsForUser(shipments, user, visibility) {
  const vis = visibility || normalizeVisibility(null, user?.role);
  if (user?.role === 'ADMIN' && vis.mode === 'ALL' && vis.hiddenShipmentIds.length === 0) {
    return shipments;
  }
  return shipments.filter((s) => isShipmentVisible(s, user, vis));
}
