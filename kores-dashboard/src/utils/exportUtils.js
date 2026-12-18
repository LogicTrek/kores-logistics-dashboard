import * as XLSX from 'xlsx';
import { formatDate } from './excelParser.js';

/**
 * Export an array of shipment objects to an Excel file download.
 * Formatted with 4-stage leg transit metrics according to additional.md:
 * - A to B: Pickup to Port of Loading
 * - B to B1: Nhava Sheva to Destination Port (Target 65 Days)
 * - B1 to C: Destination Port to Final Delivery
 * - A to C: Overall Pickup to Final Delivery
 * - Over 65 Days in Transit: Flagged
 */
export function exportToExcel(shipments, filename = 'KORES_Shipments_Export.xlsx') {
  if (!shipments || shipments.length === 0) return;

  const rows = shipments.map(s => ({
    'Sr No': s.srNo || '',
    'Destination': s.destination || '',
    'Status': s.status === 'preShipment' ? 'Pre-shipment' : s.status === 'inTransit' ? 'In Transit' : 'Delivered',
    'Container Number': s.containerNumber || '',
    'Invoice Number': s.invoiceNumber || '',
    'Consignee': s.consignee || '',
    'Party': s.party || '',
    'Carrier': s.carrier || '',
    'Bill of Lading': s.billOfLading || '',
    'BL Release Date': formatDate(s.billOfLadingReleaseDate) || '',
    'Pickup Date (A)': formatDate(s.pickupDate) || '',
    'Clearance Date': formatDate(s.clearanceDate) || '',
    'Stuffing Date': formatDate(s.stuffingDate) || '',
    'ETD': formatDate(s.etd) || '',
    'Actual Sailing Date (B)': formatDate(s.actualSailingDate) || '',
    'ETA / Port Arrival (B1)': formatDate(s.estimatedArrivalPortDate || s.estimatedArrivalDestinationDate) || '',
    'Port Release Date': formatDate(s.containerReleasedFromPort) || '',
    'Delivery Date (C)': formatDate(s.deliveryDate) || '',
    'Pre-shipment Transit (A to B Days)': s.legAtoBDays ?? '',
    'In-Transit Sailing (B to B1 Days)': s.legBtoB1Days ?? '',
    'Over 65 Days in Transit (B to B1)': s.isOver65Days ? 'YES (>65d)' : 'No',
    'Port to Delivery (B1 to C Days)': s.legB1toCDays ?? '',
    'Total Transit (A to C Days)': s.legAtoCDays ?? '',
    'Port of Loading': s.portOfLoading || '',
    'Port of Discharge': s.portOfDischarge || '',
    'Final Destination': s.finalDestination || '',
    'Vehicle / LR': s.vehicleDetails || '',
    'Remarks': s.remarks || '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Shipments');
  XLSX.writeFile(wb, filename);
}
