import React, { useState } from 'react';
import ShipmentTable from '../components/ShipmentTable.jsx';
import ShipmentDetails from '../components/ShipmentDetails.jsx';

export default function AllShipmentsPage({ shipments, globalSearch }) {
  const [selected, setSelected] = useState(null);

  return (
    <div className="space-y-4">
      <ShipmentTable
        shipments={shipments}
        onSelectShipment={setSelected}
        globalSearch={globalSearch}
      />
      {selected && <ShipmentDetails shipment={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
