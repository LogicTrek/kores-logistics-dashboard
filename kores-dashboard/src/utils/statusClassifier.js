/**
 * Classify a shipment strictly according to additional.md:
 * 1. Pre-shipment - Shipment which has still not sailed
 * 2. In Transit   - Which has sailed but not delivered
 * 3. Delivered    - Shipments which has delivered
 *
 * Each container appears in exactly ONE mutually exclusive status.
 */
export function classifyStatus(shipment) {
  const {
    deliveryDate,
    actualSailingDate,
    remarks,
    explicitStatus,
  } = shipment;

  // Check remarks for explicit delivery confirmation
  const remarksLower = (remarks || '').toLowerCase();
  const deliveredKeywords = ['delivered', 'delivery done', 'cargo delivered', 'delivery completed', 'del done'];
  const remarksConfirmDelivery = deliveredKeywords.some(kw => remarksLower.includes(kw));

  // If the file explicitly mentions status, check delivered first
  if (explicitStatus) {
    const sLower = explicitStatus.toLowerCase().trim();
    if (sLower.includes('deliver')) return 'delivered';
  }

  // 1. DELIVERED: Has a delivery date or remarks confirm delivery
  if (deliveryDate || remarksConfirmDelivery) {
    return 'delivered';
  }

  // 2. IN TRANSIT: Vessel has sailed, but cargo not delivered
  if (actualSailingDate) {
    return 'inTransit';
  }

  // If the file explicitly specifies in-transit
  if (explicitStatus) {
    const sLower = explicitStatus.toLowerCase().trim();
    if (sLower.includes('transit') || sLower.includes('sailed')) return 'inTransit';
  }

  // 3. PRE-SHIPMENT: Has not sailed yet
  return 'preShipment';
}

export const STATUS_CONFIG = {
  delivered: {
    key: 'delivered',
    label: 'Delivered',
    color: '#16A36A',
    bg: '#DCFCE7',
    textColor: '#14532D',
    description: 'Shipment has been delivered to final destination.',
  },
  inTransit: {
    key: 'inTransit',
    label: 'In Transit',
    color: '#3478F6',
    bg: '#DBEAFE',
    textColor: '#1E3A8A',
    description: 'Vessel has sailed. Awaiting arrival and delivery (target ≤ 65 days).',
  },
  preShipment: {
    key: 'preShipment',
    label: 'Pre-shipment',
    color: '#718096',
    bg: '#F1F5F9',
    textColor: '#334155',
    description: 'Shipment has not sailed yet (Pickup to Port of Loading).',
  },
};
