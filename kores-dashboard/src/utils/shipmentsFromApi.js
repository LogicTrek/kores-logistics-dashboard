const DATE_FIELDS = ['billOfLadingReleaseDate','pickupDate','clearanceDate','stuffingDate','etd','actualSailingDate','estimatedArrivalPortDate','rawEtaPortDate','dischargeDate','containerReleasedFromPort','estimatedArrivalDestinationDate','deliveryDate','emptyReturnDate'];
export function hydrateShipments(rows = []) {
  return rows.map((row) => {
    const shipment = { ...row };
    DATE_FIELDS.forEach((field) => { if (shipment[field]) { const date = new Date(shipment[field]); shipment[field] = Number.isNaN(date.getTime()) ? null : date; } });
    return shipment;
  });
}
