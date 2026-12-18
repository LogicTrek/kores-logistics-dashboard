import * as XLSX from 'xlsx';

/**
 * Parse an Excel serial date number into a JavaScript Date object.
 * Excel counts days from Jan 1, 1900 (with the 1900 leap year bug).
 */
export function excelSerialToDate(serial, is1904 = false) {
  if (serial == null || serial === '' || typeof serial === 'boolean') return null;
  const num = Number(serial);
  if (isNaN(num) || num <= 0) return null;
  // Use floor so fractional time-of-day in Excel doesn't round up to the next calendar day.
  // Use UTC epoch (Dec 30, 1899 or Jan 1, 1904 for Mac workbooks) and construct at local noon.
  const epochMs = is1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const utc = new Date(epochMs + Math.floor(num) * 86400000);
  if (isNaN(utc.getTime())) return null;
  const year = utc.getUTCFullYear();
  if (year < 2000 || year > 2035) return null;
  return new Date(year, utc.getUTCMonth(), utc.getUTCDate(), 12, 0, 0);
}

/**
 * Try to parse a value as a date. Handles:
 * - Excel serial numbers
 * - JS Date objects (from SheetJS)
 * - String dates in various formats
 */
export function parseDate(value, is1904 = false) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return null;
    const y = value.getFullYear();
    if (y < 2000 || y > 2035) return null;
    return new Date(y, value.getMonth(), value.getDate(), 12, 0, 0);
  }
  if (typeof value === 'number') {
    return excelSerialToDate(value, is1904);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed.toLowerCase() === 'n/a' || trimmed === '-') return null;
    // Try DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY first
    const dmy = trimmed.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
    if (dmy) {
      let year = parseInt(dmy[3], 10);
      if (year < 100) year += 2000;
      const d2 = new Date(year, parseInt(dmy[2], 10) - 1, parseInt(dmy[1], 10), 12, 0, 0);
      if (!isNaN(d2.getTime()) && year >= 2000 && year <= 2035) return d2;
    }
    // Try YYYY-MM-DD (with optional time suffix) before native Date() to avoid UTC midnight day-shift
    const ymd = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:[T\s].*)?$/);
    if (ymd) {
      const year = parseInt(ymd[1], 10);
      const d3 = new Date(year, parseInt(ymd[2], 10) - 1, parseInt(ymd[3], 10), 12, 0, 0);
      if (!isNaN(d3.getTime()) && year >= 2000 && year <= 2035) return d3;
    }
    // Fallback direct parse
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      if (y >= 2000 && y <= 2035) return new Date(y, d.getMonth(), d.getDate(), 12, 0, 0);
    }
  }
  return null;
}

/**
 * Format a Date to a readable string: DD MMM YYYY
 */
export function formatDate(date) {
  if (!date) return null;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Calculate difference in days between two dates.
 */
export function daysBetween(from, to) {
  if (!from || !to) return null;
  const ms = to.getTime() - from.getTime();
  return Math.round(ms / 86400000);
}

/**
 * Preserve a value as a string, preventing numeric coercion of identifiers.
 */
export function asString(value) {
  if (value == null || value === '') return null;
  return String(value).trim() || null;
}

/**
 * Find the header row in a worksheet by looking for a row containing
 * multiple known keywords. Returns the 0-based row index.
 */
function findHeaderRow(rows, keywords = ['container', 'bl no', 'party', 'carrier', 'etd']) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const row = rows[i];
    const values = Object.values(row).map(v => String(v || '').toLowerCase());
    const joined = values.join(' ');
    const matches = keywords.filter(kw => joined.includes(kw));
    if (matches.length >= 2) return i;
  }
  return 0;
}

/**
 * Normalise a column name: lowercase, collapse whitespace, strip special chars.
 */
function normColName(name) {
  return String(name || '').toLowerCase().replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Map normalised column names to our standard field names.
 */
function buildColumnMap(headerRow) {
  const map = {};
  Object.entries(headerRow).forEach(([key, value]) => {
    if (value == null || value === '') return;
    const norm = normColName(value);

    if (norm.includes('source') && (norm.includes('sheet') || norm.includes('dest'))) map['sourceSheet'] = key;
    if (/\bsr\b|\bsr\./.test(norm) && (norm.includes('no') || norm.includes('.'))) map['srNo'] = key;
    if (norm.includes('party') && !norm.includes('consignee')) map['party'] = key;
    if (norm.includes('consignee')) map['consignee'] = key;
    if (norm === 'pol' || norm.includes('port of load')) map['pol'] = key;
    if (norm === 'pod' || norm.includes('port of discharge')) map['pod'] = key;
    if (norm === 'fpod' || norm.includes('final port') || norm.includes('final destination')) map['fpod'] = key;
    if (norm.includes('invoice')) map['invoiceNo'] = key;
    if (norm.includes('terms') && norm.includes('shipment')) map['termsOfShipment'] = key;
    if (norm.includes('carrier') && !/\bno\b/.test(norm)) map['carrier'] = key;
    if (norm.includes('vehicle') || norm.includes('vehcile') || norm.includes('lr detail')) map['vehicleDetails'] = key;
    if (norm.includes('stuffing') && norm.includes('place')) map['stuffingPlace'] = key;
    if (norm.includes('container') && (/\bno\b/.test(norm) || norm.includes('number')) && !norm.includes('release')) map['containerNo'] = key;
    if (/\bbl\b/.test(norm) && (/\bno\b/.test(norm) || norm.includes('number') || norm.includes('date')) && !norm.includes('release')) map['blNo'] = key;
    if (/\bbl\b/.test(norm) && norm.includes('release')) map['blReleaseDate'] = key;
    if (norm.includes('pickup') && norm.includes('date')) map['pickupDate'] = key;
    if (norm.includes('clearance') && norm.includes('date')) map['clearanceDate'] = key;
    if (norm.includes('stuffing') && norm.includes('date')) map['stuffingDate'] = key;
    if (norm === 'etd' || /\betd\b/.test(norm)) map['etd'] = key;
    if (norm.includes('actual') && norm.includes('sail')) map['actualSailingDate'] = key;

    // ETA columns: use word boundary /\beta\b/ so words like "details" never match!
    const isEta = /\beta\b/.test(norm) || (norm.includes('estimated') && norm.includes('arrival'));
    if (isEta) {
      if (norm.includes('san luis') || norm.includes('slp') || norm.includes('destination') || norm.includes('final')) {
        if (!map['etaDestination']) map['etaDestination'] = key;
      } else if (!map['etaPort']) {
        map['etaPort'] = key;
      } else if (!map['etaDestination']) {
        map['etaDestination'] = key;
      }
    }

    if (norm.includes('discharge') && norm.includes('date')) map['dischargeDate'] = key;
    if (norm.includes('empty') && norm.includes('return')) map['emptyReturnDate'] = key;
    if (norm.includes('container') && norm.includes('release') && norm.includes('port')) map['containerReleasedFromPort'] = key;
    if (norm.includes('port') && norm.includes('release') && !map['containerReleasedFromPort']) map['containerReleasedFromPort'] = key;
    if ((norm === 'delivery date' || norm === 'date of delivery' || (norm.includes('delivery') && norm.includes('date'))) && !norm.includes('inferred') && !norm.includes('month')) map['deliveryDate'] = key;
    if (norm.includes('transit') && norm.includes('port')) map['transitTimePortToPort'] = key;
    if (norm.includes('pickup') && norm.includes('delivery') && norm.includes('day')) map['pickupToDeliveryDays'] = key;
    if (norm.includes('remark')) map['remarks'] = key;
    if (norm === 'status' || (norm.includes('status') && !norm.includes('dataset'))) map['explicitStatus'] = key;
  });
  return map;
}

/**
 * Check if a worksheet looks like a shipment data sheet
 * (has enough header-like keywords to be worth parsing).
 */
function isShipmentSheet(workbook, sheetName) {
  const ws = workbook.Sheets[sheetName];
  if (!ws) return false;
  const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
  if (rawRows.length < 3) return false;
  // Look for at least 2 shipment-related keywords in first 15 rows
  const SHIPMENT_KEYWORDS = ['container', 'bl no', 'carrier', 'etd', 'invoice', 'consignee', 'party', 'pickup', 'sailing', 'delivery', 'source sheet'];
  for (let i = 0; i < Math.min(rawRows.length, 15); i++) {
    const joined = rawRows[i].map(v => String(v || '').toLowerCase()).join(' ');
    const hits = SHIPMENT_KEYWORDS.filter(kw => joined.includes(kw));
    if (hits.length >= 2) return true;
  }
  return false;
}

/**
 * Convert a raw sheet name or source string into a clean destination label.
 * e.g. "SAN LUIS POTOSI MX" → "San Luis Potosi"
 *      "SILAO MEXICO"        → "Silao"
 *      "USA"                 → "USA"
 */
function cleanDestinationLabel(name) {
  if (!name) return 'General';
  const trimmed = String(name).trim();
  // Keep short country acronyms as uppercase (USA, UK, UAE)
  if (['usa', 'uk', 'uae', 'eu'].includes(trimmed.toLowerCase())) {
    return trimmed.toUpperCase();
  }
  const cleaned = trimmed
    .replace(/\b(MX|MEXICO|INDIA|IN)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return trimmed;

  return cleaned
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Main entry point: parse an ArrayBuffer of Excel data.
 * Automatically handles:
 * 1. Multi-sheet workbooks (where each sheet is a destination like SAN LUIS POTOSI MX, SILAO)
 * 2. Consolidated single-sheet workbooks (e.g. with a "Source Sheet" or destination column)
 * Returns { shipments, parseWarnings, sheetNames, destinations }
 */
export function parseExcelWorkbook(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: false });
  const is1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
  const sheetNames = workbook.SheetNames;
  const warnings = [];

  // Auto-detect all shipment-like sheets
  const shipmentSheets = sheetNames.filter(name => isShipmentSheet(workbook, name));

  if (shipmentSheets.length === 0) {
    throw new Error(
      'No shipment data sheets detected. The file must contain shipment columns (Container No, BL No, Carrier, ETD, etc.).'
    );
  }

  if (shipmentSheets.length < sheetNames.length) {
    const skipped = sheetNames.filter(n => !shipmentSheets.includes(n));
    if (skipped.length > 0) {
      warnings.push(`Skipped ${skipped.length} non-shipment sheet(s): ${skipped.join(', ')}`);
    }
  }

  const allShipments = [];
  let idCounter = 1;
  const destinationSet = new Set();

  shipmentSheets.forEach((sheetName) => {
    const ws = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
    if (rawRows.length === 0) return;

    const hIdx = findHeaderRow(rawRows.map((row) => {
      const o = {}; row.forEach((v, j) => { o[j] = v; }); return o;
    }));

    const headerRow = {};
    rawRows[hIdx].forEach((v, i) => { headerRow[i] = v; });
    const colMap = buildColumnMap(headerRow);

    rawRows.slice(hIdx + 1).forEach((row, rowIdx) => {
      const nonEmpty = row.filter(v => v != null && v !== '');
      if (nonEmpty.length === 0) return;
      if (nonEmpty.length <= 2) return;

      const get = (field) => {
        const colIdx = colMap[field];
        if (colIdx == null) return null;
        return row[colIdx] != null ? row[colIdx] : null;
      };

      const extraCols = [];
      row.forEach((val, idx) => {
        if (val != null && val !== '' && !rawRows[hIdx][idx]) {
          extraCols.push(String(val).trim());
        }
      });

      const containerNo = asString(get('containerNo'));
      const blNo = asString(get('blNo'));
      const invoiceNo = asString(get('invoiceNo'));

      // Skip rows with no identifying details
      if (!containerNo && !blNo && !invoiceNo) return;

      // Determine destination:
      // Priority: row's "sourceSheet" column value if present, else POD / FPOD if sheet is generic, else cleaned sheetName
      const rowSource = asString(get('sourceSheet'));
      let destination;
      if (rowSource) {
        destination = cleanDestinationLabel(rowSource);
      } else if (['sheet1', 'data', 'shipments', 'all'].includes(sheetName.toLowerCase())) {
        const fpod = asString(get('fpod')) || asString(get('pod'));
        destination = fpod ? cleanDestinationLabel(fpod) : cleanDestinationLabel(sheetName);
      } else {
        destination = cleanDestinationLabel(sheetName);
      }

      destinationSet.add(destination);

      const pickupDate = parseDate(get('pickupDate'), is1904);
      const clearanceDate = parseDate(get('clearanceDate'), is1904);
      const stuffingDate = parseDate(get('stuffingDate'), is1904);
      const etd = parseDate(get('etd'), is1904);
      const actualSailingDate = parseDate(get('actualSailingDate'), is1904);
      const etaPort = parseDate(get('etaPort'), is1904);
      const dischargeDate = parseDate(get('dischargeDate'), is1904);
      const etaDestination = parseDate(get('etaDestination'), is1904);
      const containerReleasedFromPort = parseDate(get('containerReleasedFromPort'), is1904);
      const deliveryDate = parseDate(get('deliveryDate'), is1904);
      const emptyReturnDate = parseDate(get('emptyReturnDate'), is1904);
      const blReleaseDate = parseDate(get('blReleaseDate'), is1904);

      // Resolved Port Arrival (B1):
      // Prefer explicit etaPort; if absent and both etaDestination & dischargeDate exist,
      // use dischargeDate when it precedes etaDestination by >7d (port arrival vs inland ETA), otherwise prefer etaDestination.
      let portArrivalDate = etaPort;
      if (!portArrivalDate) {
        if (etaDestination && dischargeDate) {
          portArrivalDate = daysBetween(dischargeDate, etaDestination) > 7 ? dischargeDate : etaDestination;
        } else {
          portArrivalDate = etaDestination || dischargeDate;
        }
      }

      // 4-Stage Legs according to additional.md:
      // Leg A to B: Pickup to Port of Loading / Departure (Pre-shipment)
      const departureDate = actualSailingDate || etd;
      const legAtoBDays = daysBetween(pickupDate, departureDate);

      // Leg B to B1: Port of Loading to Port of Discharge (Sailing Transit - 65 Days Target)
      const legBtoB1Days = daysBetween(actualSailingDate, portArrivalDate);

      // Leg B1 to C: Destination Port to Final Delivery (Inland transit)
      const portExitDate = containerReleasedFromPort || portArrivalDate;
      const legB1toCDays = daysBetween(portExitDate, deliveryDate);

      // Total A to C: Pickup to Final Delivery
      const legAtoCDays = daysBetween(pickupDate, deliveryDate);

      // Benchmark: Flag if Leg B to B1 takes > 65 days
      const isOver65Days = (legBtoB1Days != null && legBtoB1Days > 65);

      const shipment = {
        id: `${destination.replace(/\s+/g, '_')}_${idCounter++}`,
        destination,
        originalSheet: sheetName,
        srNo: asString(get('srNo')),
        party: asString(get('party')),
        consignee: asString(get('consignee')),
        portOfLoading: asString(get('pol')),
        portOfDischarge: asString(get('pod')),
        finalDestination: asString(get('fpod')),
        invoiceNumber: invoiceNo,
        termsOfShipment: asString(get('termsOfShipment')),
        carrier: asString(get('carrier')),
        vehicleDetails: asString(get('vehicleDetails')),
        stuffingPlace: asString(get('stuffingPlace')),
        containerNumber: containerNo,
        billOfLading: blNo,
        billOfLadingReleaseDate: blReleaseDate,
        pickupDate,
        clearanceDate,
        stuffingDate,
        etd,
        actualSailingDate,
        estimatedArrivalPortDate: portArrivalDate,
        rawEtaPortDate: etaPort,
        dischargeDate,
        containerReleasedFromPort,
        estimatedArrivalDestinationDate: etaDestination,
        deliveryDate,
        emptyReturnDate,
        // Specific 4-stage transit measurements
        legAtoBDays,
        legBtoB1Days,
        legB1toCDays,
        legAtoCDays,
        isOver65Days,
        // Backward-compatibility aliases
        portToPortTransitDays: legBtoB1Days,
        pickupToDeliveryDays: legAtoCDays,
        remarks: asString(get('remarks')),
        explicitStatus: asString(get('explicitStatus')),
        extraColumnData: extraCols.length > 0 ? extraCols.join(' | ') : null,
        _rowIndex: rowIdx,
        _hasInvalidDates: false,
        _missingFields: [],
      };

      if (pickupDate && stuffingDate && stuffingDate < pickupDate) shipment._hasInvalidDates = true;
      if (actualSailingDate && portArrivalDate && portArrivalDate < actualSailingDate) shipment._hasInvalidDates = true;

      if (!containerNo) shipment._missingFields.push('containerNumber');
      if (!blNo) shipment._missingFields.push('billOfLading');
      if (!actualSailingDate) shipment._missingFields.push('actualSailingDate');

      allShipments.push(shipment);
    });
  });

  const destinations = Array.from(destinationSet).map(d => ({ destination: d }));

  return {
    shipments: allShipments,
    parseWarnings: warnings,
    sheetNames,
    shipmentSheets,
    destinations,
  };
}
