function parseIsoOrDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const str = String(value).trim();
  if (!str) return null;
  const ymd = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymd) {
    const d = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysBetween(start, end) {
  if (!start || !end) return null;
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
  return Number.isFinite(diff) && diff >= 0 ? diff : null;
}

/**
 * Classify shipment status matching frontend statusClassifier.js rules.
 */
export function classifyStatus({ deliveryDate, actualSailingDate, remarks, explicitStatus }) {
  const remarksLower = (remarks || '').toLowerCase();
  const deliveredKeywords = ['delivered', 'delivery done', 'cargo delivered', 'delivery completed', 'del done'];
  const remarksConfirmDelivery = deliveredKeywords.some((kw) => remarksLower.includes(kw));

  if (explicitStatus) {
    const sLower = explicitStatus.toLowerCase().trim();
    if (sLower.includes('deliver')) return 'delivered';
  }

  if (deliveryDate || remarksConfirmDelivery) {
    return 'delivered';
  }

  if (actualSailingDate) {
    return 'inTransit';
  }

  if (explicitStatus) {
    const sLower = explicitStatus.toLowerCase().trim();
    if (sLower.includes('transit') || sLower.includes('sailed')) return 'inTransit';
  }

  return 'preShipment';
}

/**
 * Compute normalized shipment fields, 4-stage transit legs, and status for manual entry.
 */
export function computeShipmentFields(input) {
  const pickupDate = parseIsoOrDate(input.pickupDate);
  const clearanceDate = parseIsoOrDate(input.clearanceDate);
  const stuffingDate = parseIsoOrDate(input.stuffingDate);
  const etd = parseIsoOrDate(input.etd);
  const actualSailingDate = parseIsoOrDate(input.actualSailingDate);
  const portArrivalDate = parseIsoOrDate(input.estimatedArrivalPortDate);
  const dischargeDate = parseIsoOrDate(input.dischargeDate);
  const containerReleasedFromPort = parseIsoOrDate(input.containerReleasedFromPort);
  const etaDestination = parseIsoOrDate(input.estimatedArrivalDestinationDate);
  const deliveryDate = parseIsoOrDate(input.deliveryDate);
  const emptyReturnDate = parseIsoOrDate(input.emptyReturnDate);
  const billOfLadingReleaseDate = parseIsoOrDate(input.billOfLadingReleaseDate);

  const parseOptionalInt = (v) => {
    if (v === undefined || v === null || String(v).trim() === '') return null;
    const n = Number.parseInt(String(v), 10);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const departureDate = actualSailingDate || etd;
  const legAtoBDays = daysBetween(pickupDate, departureDate);
  const computedLegBtoB1 = daysBetween(actualSailingDate, portArrivalDate);
  const legBtoB1Days = parseOptionalInt(input.portToPortTransitDays) ?? computedLegBtoB1;
  const legB1toCDays = daysBetween(portArrivalDate, deliveryDate);
  const computedLegAtoC = daysBetween(pickupDate, deliveryDate);
  const legAtoCDays = parseOptionalInt(input.pickupToDeliveryDays) ?? computedLegAtoC;
  const isOver65Days = legBtoB1Days != null && legBtoB1Days > 65;

  const status = classifyStatus({
    deliveryDate,
    actualSailingDate,
    remarks: input.remarks || null,
    explicitStatus: input.explicitStatus || null,
  });

  const cleanStr = (v) => (v != null && String(v).trim() !== '' ? String(v).trim() : null);

  const data = {
    destination: cleanStr(input.destination),
    originalSheet: 'Manual Entry',
    srNo: cleanStr(input.srNo),
    party: cleanStr(input.party),
    consignee: cleanStr(input.consignee),
    portOfLoading: cleanStr(input.portOfLoading),
    portOfDischarge: cleanStr(input.portOfDischarge),
    finalDestination: cleanStr(input.finalDestination),
    invoiceNumber: cleanStr(input.invoiceNumber),
    termsOfShipment: cleanStr(input.termsOfShipment),
    carrier: cleanStr(input.carrier),
    vehicleDetails: cleanStr(input.vehicleDetails),
    stuffingPlace: cleanStr(input.stuffingPlace),
    containerNumber: cleanStr(input.containerNumber),
    billOfLading: cleanStr(input.billOfLading),
    billOfLadingReleaseDate: billOfLadingReleaseDate ? billOfLadingReleaseDate.toISOString() : null,
    pickupDate: pickupDate ? pickupDate.toISOString() : null,
    clearanceDate: clearanceDate ? clearanceDate.toISOString() : null,
    stuffingDate: stuffingDate ? stuffingDate.toISOString() : null,
    etd: etd ? etd.toISOString() : null,
    actualSailingDate: actualSailingDate ? actualSailingDate.toISOString() : null,
    estimatedArrivalPortDate: portArrivalDate ? portArrivalDate.toISOString() : null,
    rawEtaPortDate: portArrivalDate ? portArrivalDate.toISOString() : null,
    dischargeDate: dischargeDate ? dischargeDate.toISOString() : null,
    containerReleasedFromPort: containerReleasedFromPort ? containerReleasedFromPort.toISOString() : null,
    estimatedArrivalDestinationDate: etaDestination ? etaDestination.toISOString() : null,
    deliveryDate: deliveryDate ? deliveryDate.toISOString() : null,
    emptyReturnDate: emptyReturnDate ? emptyReturnDate.toISOString() : null,
    legAtoBDays,
    legBtoB1Days,
    legB1toCDays,
    legAtoCDays,
    isOver65Days,
    portToPortTransitDays: legBtoB1Days,
    pickupToDeliveryDays: legAtoCDays,
    remarks: cleanStr(input.remarks),
    explicitStatus: cleanStr(input.explicitStatus),
    status,
    isExcluded: false,
    isPotentialDuplicate: false,
    isManualEntry: true,
  };

  return {
    containerNumber: data.containerNumber,
    billOfLading: data.billOfLading,
    invoiceNumber: data.invoiceNumber,
    carrier: data.carrier,
    destination: data.destination,
    status,
    isOver65Days,
    legBtoB1Days,
    data,
  };
}
