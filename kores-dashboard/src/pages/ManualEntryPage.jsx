import React, { useMemo, useState } from 'react';
import {
  PlusCircle,
  Package,
  MapPin,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Ship,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge.jsx';
import { classifyStatus } from '../utils/statusClassifier.js';

const INITIAL_FORM = {
  datasetId: '',
  datasetName: 'Manual Entries',
  destination: '',
  srNo: '',
  party: 'KORES INDIA LIMITED',
  consignee: '',
  termsOfShipment: '',
  invoiceNumber: '',
  containerNumber: '',
  billOfLading: '',
  vehicleDetails: '',
  stuffingPlace: '',
  portOfLoading: 'NHAVA SHEVA',
  portOfDischarge: '',
  finalDestination: '',
  carrier: '',
  pickupDate: '',
  clearanceDate: '',
  stuffingDate: '',
  etd: '',
  actualSailingDate: '',
  estimatedArrivalPortDate: '',
  dischargeDate: '',
  containerReleasedFromPort: '',
  estimatedArrivalDestinationDate: '',
  deliveryDate: '',
  emptyReturnDate: '',
  billOfLadingReleaseDate: '',
  portToPortTransitDays: '',
  pickupToDeliveryDays: '',
  explicitStatus: '',
  remarks: '',
};

const COMMON_CARRIERS = ['HAPAG LINE', 'EMIRATES LINE', 'RCL Line', 'EVERGREEN LINE', 'MAERSK', 'MSC', 'CMA CGM'];

function parseLocalDate(str) {
  if (!str) return null;
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
}

function diffDays(start, end) {
  if (!start || !end) return null;
  const d = Math.round((end.getTime() - start.getTime()) / 86400000);
  return d >= 0 ? d : null;
}

export default function ManualEntryPage({
  recentDatasets = [],
  currentDatasetId,
  shipments = [],
  onCreateShipment,
  onNavigate,
}) {
  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    datasetId: currentDatasetId || '',
  }));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdRecord, setCreatedRecord] = useState(null);

  const existingDestinations = useMemo(() => {
    const set = new Set(['San Luis Potosi 1', 'Silao']);
    shipments.forEach((s) => {
      if (s.destination) set.add(s.destination);
    });
    return Array.from(set).sort();
  }, [shipments]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  // Real-time computed preview
  const preview = useMemo(() => {
    const pickupDate = parseLocalDate(form.pickupDate);
    const stuffingDate = parseLocalDate(form.stuffingDate);
    const etd = parseLocalDate(form.etd);
    const actualSailingDate = parseLocalDate(form.actualSailingDate);
    const portArrivalDate = parseLocalDate(form.estimatedArrivalPortDate);
    const deliveryDate = parseLocalDate(form.deliveryDate);

    const status = classifyStatus({
      deliveryDate,
      actualSailingDate,
      remarks: form.remarks,
      explicitStatus: form.explicitStatus,
    });

    const departure = actualSailingDate || etd;
    const legAtoBDays = diffDays(pickupDate, departure);
    const computedLegBtoB1 = diffDays(actualSailingDate, portArrivalDate);
    const legBtoB1Days = form.portToPortTransitDays !== '' ? Number(form.portToPortTransitDays) : computedLegBtoB1;
    const legB1toCDays = diffDays(portArrivalDate, deliveryDate);
    const computedLegAtoC = diffDays(pickupDate, deliveryDate);
    const legAtoCDays = form.pickupToDeliveryDays !== '' ? Number(form.pickupToDeliveryDays) : computedLegAtoC;
    const isOver65Days = legBtoB1Days != null && legBtoB1Days > 65;

    const warnings = [];
    if (pickupDate && stuffingDate && stuffingDate < pickupDate) {
      warnings.push('Stuffing date is earlier than Pickup date.');
    }
    if (actualSailingDate && portArrivalDate && portArrivalDate < actualSailingDate) {
      warnings.push('Port Arrival / ETA is earlier than Actual Sailing date.');
    }
    if (portArrivalDate && deliveryDate && deliveryDate < portArrivalDate) {
      warnings.push('Final Delivery date is earlier than Port Arrival date.');
    }

    return {
      status,
      legAtoBDays,
      legBtoB1Days,
      legB1toCDays,
      legAtoCDays,
      isOver65Days,
      warnings,
    };
  }, [form]);

  const hasIdentifier = Boolean(
    form.containerNumber.trim() || form.billOfLading.trim() || form.invoiceNumber.trim()
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setCreatedRecord(null);

    if (!form.destination.trim()) {
      setError('Destination is required.');
      return;
    }
    if (!hasIdentifier) {
      setError('Enter at least one identifier: Container No, BL No, or Invoice No.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        datasetId: form.datasetId || null,
        datasetName: form.datasetId ? null : form.datasetName.trim() || 'Manual Entries',
      };
      const res = await onCreateShipment(payload);
      setCreatedRecord(res);
      setForm((prev) => ({
        ...INITIAL_FORM,
        datasetId: res.dataset.id,
        destination: prev.destination,
        party: prev.party,
        portOfLoading: prev.portOfLoading,
      }));
    } catch (err) {
      setError(err.message || 'Failed to save shipment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setForm({ ...INITIAL_FORM, datasetId: currentDatasetId || '' });
    setError('');
    setCreatedRecord(null);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header Banner */}
      <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center flex-shrink-0">
            <PlusCircle size={20} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-text-primary">Manual Shipment Entry</h2>
            <p className="text-xs text-text-secondary">
              Enter container identifiers, routing, and milestone dates to persist directly to PostgreSQL.
            </p>
          </div>
        </div>
        <button type="button" onClick={handleReset} className="btn-secondary text-xs py-1.5 px-3 self-start sm:self-auto">
          <RotateCcw size={13} /> Reset Form
        </button>
      </div>

      {createdRecord && (
        <div className="card p-4 border-green-200 bg-green-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={18} className="text-success flex-shrink-0" />
            <div className="text-sm">
              <span className="font-semibold text-green-900">Shipment saved</span>{' '}
              <span className="text-green-800">
                ({createdRecord.shipment.containerNumber || createdRecord.shipment.billOfLading || createdRecord.shipment.invoiceNumber}) in{' '}
                <strong>{createdRecord.dataset.fileName}</strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('all')}
            className="btn-primary text-xs py-1.5 px-3 self-start sm:self-auto"
          >
            View in All Shipments <ArrowRight size={13} />
          </button>
        </div>
      )}

      {error && (
        <div className="card p-3.5 border-red-200 bg-red-50 text-danger text-sm flex items-center gap-2">
          <AlertTriangle size={16} className="flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Form Columns */}
        <form onSubmit={handleSubmit} className="lg:col-span-2 space-y-5">
          {/* Section 1: Dataset & Identifiers */}
          <section className="card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
              <Package size={16} className="text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">1. Target Dataset & Identifiers</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Target Workbook / Dataset</label>
                <select
                  className="select"
                  value={form.datasetId}
                  onChange={(e) => setField('datasetId', e.target.value)}
                >
                  <option value="">Create / Use &ldquo;Manual Entries&rdquo; Dataset</option>
                  {recentDatasets.map((ds) => (
                    <option key={ds.id} value={ds.id}>
                      {ds.fileName} ({ds.recordCount} records)
                    </option>
                  ))}
                </select>
              </div>
              {!form.datasetId && (
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">Dataset Name</label>
                  <input
                    className="input"
                    value={form.datasetName}
                    onChange={(e) => setField('datasetName', e.target.value)}
                    placeholder="Manual Entries"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Container No <span className="text-gray-400">(or BL / Invoice)</span>
                </label>
                <input
                  className="input font-mono uppercase"
                  value={form.containerNumber}
                  onChange={(e) => setField('containerNumber', e.target.value.toUpperCase())}
                  placeholder="e.g. TEMU5339749"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">BL No</label>
                <input
                  className="input font-mono uppercase"
                  value={form.billOfLading}
                  onChange={(e) => setField('billOfLading', e.target.value.toUpperCase())}
                  placeholder="e.g. KLPNSALZC0292"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Invoice No & Date</label>
                <input
                  className="input"
                  value={form.invoiceNumber}
                  onChange={(e) => setField('invoiceNumber', e.target.value)}
                  placeholder="e.g. MH5726800084"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Party / Shipper</label>
                <input
                  className="input"
                  value={form.party}
                  onChange={(e) => setField('party', e.target.value)}
                  placeholder="KORES INDIA LIMITED"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Consignee Name</label>
                <input
                  className="input"
                  value={form.consignee}
                  onChange={(e) => setField('consignee', e.target.value)}
                  placeholder="e.g. MUVIQ USA LLC"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Sr. No</label>
                <input
                  className="input"
                  value={form.srNo}
                  onChange={(e) => setField('srNo', e.target.value)}
                  placeholder="e.g. 15"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Terms of Shipment</label>
                <input
                  className="input"
                  value={form.termsOfShipment}
                  onChange={(e) => setField('termsOfShipment', e.target.value)}
                  placeholder="e.g. CIF / FOB"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Vehicle / LR Details</label>
                <input
                  className="input"
                  value={form.vehicleDetails}
                  onChange={(e) => setField('vehicleDetails', e.target.value)}
                  placeholder="e.g. 16599 / 16600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Stuffing Place</label>
                <input
                  className="input"
                  value={form.stuffingPlace}
                  onChange={(e) => setField('stuffingPlace', e.target.value)}
                  placeholder="e.g. ICD KSH / NHAVA SHEVA"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Routing & Carrier */}
          <section className="card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
              <MapPin size={16} className="text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">2. Routing & Carrier</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Destination Group <span className="text-danger">*</span>
                </label>
                <input
                  className="input"
                  list="kores-destinations"
                  required
                  value={form.destination}
                  onChange={(e) => setField('destination', e.target.value)}
                  placeholder="e.g. San Luis Potosi 1 or Silao"
                />
                <datalist id="kores-destinations">
                  {existingDestinations.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Shipping Carrier</label>
                <input
                  className="input"
                  list="kores-carriers"
                  value={form.carrier}
                  onChange={(e) => setField('carrier', e.target.value)}
                  placeholder="e.g. HAPAG LINE"
                />
                <datalist id="kores-carriers">
                  {COMMON_CARRIERS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Port of Loading (POL)</label>
                <input
                  className="input"
                  value={form.portOfLoading}
                  onChange={(e) => setField('portOfLoading', e.target.value)}
                  placeholder="NHAVA SHEVA"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Port of Discharge (POD)</label>
                <input
                  className="input"
                  value={form.portOfDischarge}
                  onChange={(e) => setField('portOfDischarge', e.target.value)}
                  placeholder="e.g. MANZANILLO, MEXICO"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Final Destination (FPOD)</label>
                <input
                  className="input"
                  value={form.finalDestination}
                  onChange={(e) => setField('finalDestination', e.target.value)}
                  placeholder="e.g. SILAO MEXICO"
                />
              </div>
            </div>
          </section>

          {/* Section 3: Milestone Dates & Remarks */}
          <section className="card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-gray-100">
              <Calendar size={16} className="text-accent" />
              <h3 className="text-sm font-semibold text-text-primary">3. Milestone Dates & Remarks</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                ['pickupDate', 'Pickup Date (A)'],
                ['clearanceDate', 'Clearance Date'],
                ['stuffingDate', 'Stuffing Date'],
                ['etd', 'ETD (Est. Departure)'],
                ['actualSailingDate', 'Actual Sailing (B)'],
                ['estimatedArrivalPortDate', 'Port Arrival / ETA (B1)'],
                ['dischargeDate', 'Discharge Date'],
                ['containerReleasedFromPort', 'Port Release Date'],
                ['estimatedArrivalDestinationDate', 'ETA Final Destination'],
                ['deliveryDate', 'Final Delivery (C)'],
                ['emptyReturnDate', 'Empty Return Date'],
                ['billOfLadingReleaseDate', 'BL Release Date'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-text-secondary mb-1">{label}</label>
                  <input
                    type="date"
                    className="input"
                    value={form[key]}
                    onChange={(e) => setField(key, e.target.value)}
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Transit Time Port to Port (Days)
                </label>
                <input
                  type="number"
                  min="0"
                  className="input"
                  value={form.portToPortTransitDays}
                  onChange={(e) => setField('portToPortTransitDays', e.target.value)}
                  placeholder={preview.legBtoB1Days != null ? `Auto: ${preview.legBtoB1Days} days` : 'Auto from dates'}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Pickup to Delivery (Days)
                </label>
                <input
                  type="number"
                  min="0"
                  className="input"
                  value={form.pickupToDeliveryDays}
                  onChange={(e) => setField('pickupToDeliveryDays', e.target.value)}
                  placeholder={preview.legAtoCDays != null ? `Auto: ${preview.legAtoCDays} days` : 'Auto from dates'}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">Status Override (Optional)</label>
                <select
                  className="select"
                  value={form.explicitStatus}
                  onChange={(e) => setField('explicitStatus', e.target.value)}
                >
                  <option value="">Auto-detect from dates</option>
                  <option value="Pre-shipment">Pre-shipment</option>
                  <option value="In Transit">In Transit</option>
                  <option value="Delivered">Delivered</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-text-secondary mb-1">Remarks / Tracking Notes</label>
              <textarea
                rows={2}
                className="input"
                value={form.remarks}
                onChange={(e) => setField('remarks', e.target.value)}
                placeholder="Latest carrier or delivery update…"
              />
            </div>
          </section>

          <div className="flex items-center justify-end gap-3">
            <button type="button" onClick={handleReset} className="btn-secondary">
              Clear
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              <PlusCircle size={15} />
              {submitting ? 'Saving to PostgreSQL…' : 'Save Shipment Record'}
            </button>
          </div>
        </form>

        {/* Live Preview Sidebar */}
        <aside className="card p-5 space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Ship size={16} className="text-navy-primary" />
              <h3 className="text-sm font-semibold text-text-primary">Real-Time Preview</h3>
            </div>
            <StatusBadge status={preview.status} />
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-text-secondary">Container:</span>
              <span className="font-mono font-semibold text-text-primary">
                {form.containerNumber.trim() || '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">BL / Invoice:</span>
              <span className="font-medium text-text-primary truncate max-w-44">
                {form.billOfLading.trim() || form.invoiceNumber.trim() || '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Destination:</span>
              <span className="font-medium text-text-primary">{form.destination.trim() || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Carrier:</span>
              <span className="font-medium text-text-primary">{form.carrier.trim() || '—'}</span>
            </div>
          </div>

          {/* 4-Stage Leg Preview */}
          <div className="pt-3 border-t border-gray-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Calculated Transit Legs
              </span>
              {preview.isOver65Days && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-danger/10 text-danger rounded-full text-[10px] font-bold">
                  <AlertTriangle size={10} /> &gt; 65 Days
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                ['Leg A → B', 'Pre-shipment', preview.legAtoBDays],
                ['Leg B → B1', 'Sailing (65d target)', preview.legBtoB1Days, preview.isOver65Days],
                ['Leg B1 → C', 'Inland delivery', preview.legB1toCDays],
                ['Leg A → C', 'End-to-end', preview.legAtoCDays],
              ].map(([title, sub, val, warn]) => (
                <div
                  key={title}
                  className={`p-2.5 rounded-lg border ${
                    warn ? 'border-red-200 bg-red-50' : 'border-gray-100 bg-bg'
                  }`}
                >
                  <p className="text-[10px] text-text-secondary">{title}</p>
                  <p className={`text-sm font-bold ${warn ? 'text-danger' : 'text-text-primary'}`}>
                    {val != null ? `${val}d` : '—'}
                  </p>
                  <p className="text-[10px] text-gray-400">{sub}</p>
                </div>
              ))}
            </div>
          </div>

          {preview.warnings.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
              {preview.warnings.map((w) => (
                <p key={w} className="text-xs text-amber-800 flex items-start gap-1.5">
                  <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}

          {!hasIdentifier && (
            <p className="text-[11px] text-text-secondary bg-gray-50 p-2.5 rounded-lg">
              Tip: Provide at least one of Container No, BL No, or Invoice No plus a Destination to save.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
