import React, { useState, useMemo } from 'react';
import { Search, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Download, X, AlertTriangle } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { formatDate } from '../utils/excelParser.js';
import { exportToExcel } from '../utils/exportUtils.js';

const PAGE_SIZE = 20;

function SortIcon({ col, sortCol, sortDir }) {
  if (sortCol !== col) return <ChevronUp size={10} className="opacity-25" />;
  return sortDir === 'asc' ? <ChevronUp size={10} className="text-accent" /> : <ChevronDown size={10} className="text-accent" />;
}

export default function ShipmentTable({ shipments, onSelectShipment, globalSearch = '' }) {
  const [search, setSearch] = useState('');
  const [filterDest, setFilterDest] = useState('');
  const [filterCarrier, setFilterCarrier] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterOver65, setFilterOver65] = useState(false);
  const [sortCol, setSortCol] = useState('actualSailingDate');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);

  const destinations = useMemo(() => [...new Set(shipments.map(s => s.destination).filter(Boolean))], [shipments]);
  const carriers = useMemo(() => [...new Set(shipments.map(s => s.carrier).filter(Boolean))].sort(), [shipments]);

  const q = (globalSearch || search).toLowerCase();

  const filtered = useMemo(() => {
    return shipments
      .filter(s => !s.isExcluded)
      .filter(s => {
        if (filterDest && s.destination !== filterDest) return false;
        if (filterCarrier && s.carrier !== filterCarrier) return false;
        if (filterStatus && s.status !== filterStatus) return false;
        if (filterOver65 && !s.isOver65Days) return false;
        if (q) {
          const haystack = [
            s.containerNumber, s.invoiceNumber, s.billOfLading,
            s.consignee, s.carrier, s.party, s.destination
          ].filter(Boolean).join(' ').toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let va = a[sortCol], vb = b[sortCol];
        if (va instanceof Date && vb instanceof Date) {
          return sortDir === 'asc' ? va - vb : vb - va;
        }
        if (typeof va === 'number' && typeof vb === 'number') {
          return sortDir === 'asc' ? va - vb : vb - va;
        }
        va = va != null ? String(va).toLowerCase() : '';
        vb = vb != null ? String(vb).toLowerCase() : '';
        return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      });
  }, [shipments, q, filterDest, filterCarrier, filterStatus, filterOver65, sortCol, sortDir]);

  const pageCount = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleSort = (col) => {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortCol(col); setSortDir('asc'); }
    setPage(1);
  };

  const clearFilters = () => {
    setSearch(''); setFilterDest(''); setFilterCarrier(''); setFilterStatus(''); setFilterOver65(false); setPage(1);
  };

  const hasFilters = search || filterDest || filterCarrier || filterStatus || filterOver65 || globalSearch;

  const TH = ({ label, col, className = '', title = '' }) => (
    <th
      className={`px-2.5 py-2.5 text-left text-[11px] font-semibold text-text-secondary uppercase tracking-wider cursor-pointer select-none whitespace-nowrap hover:text-text-primary ${className}`}
      onClick={() => handleSort(col)}
      title={title}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <SortIcon col={col} sortCol={sortCol} sortDir={sortDir} />
      </span>
    </th>
  );

  return (
    <div className="card overflow-hidden">
      {/* Filters Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-gray-100 flex flex-wrap gap-2 items-center text-xs">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            className="input pl-7 h-7 text-xs w-40"
            placeholder="Search container, BL…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select className="select h-7 text-xs w-32 py-0" value={filterDest} onChange={e => { setFilterDest(e.target.value); setPage(1); }}>
          <option value="">All Destinations</option>
          {destinations.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="select h-7 text-xs w-28 py-0" value={filterCarrier} onChange={e => { setFilterCarrier(e.target.value); setPage(1); }}>
          <option value="">All Carriers</option>
          {carriers.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="select h-7 text-xs w-28 py-0" value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="preShipment">Pre-shipment</option>
          <option value="inTransit">In Transit</option>
          <option value="delivered">Delivered</option>
        </select>

        {/* 65-day benchmark toggle */}
        <button
          onClick={() => { setFilterOver65(!filterOver65); setPage(1); }}
          className={`h-7 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-all ${
            filterOver65
              ? 'bg-danger text-white shadow-sm'
              : 'border border-gray-200 bg-white text-text-secondary hover:border-danger hover:text-danger'
          }`}
          title="Highlight shipments taking > 65 days in transit from Nhava Sheva to destination port"
        >
          <AlertTriangle size={12} />
          <span>&gt; 65d Transit</span>
        </button>

        {hasFilters && (
          <button onClick={clearFilters} className="flex items-center gap-1 text-[11px] text-text-secondary hover:text-danger transition-colors">
            <X size={11} /> Clear
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          <span className="text-[11px] text-text-secondary">{filtered.length} records</span>
          <button
            onClick={() => exportToExcel(filtered, 'KORES_Shipments_Filtered.xlsx')}
            className="btn-secondary text-[11px] py-1 px-2.5 h-7"
          >
            <Download size={12} /> Export
          </button>
        </div>
      </div>

      {/* Table with responsive horizontal scroll only when screen is narrow */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50/80 border-b border-gray-100">
              <TH label="Container" col="containerNumber" />
              <TH label="Status" col="status" />
              <TH label="Dest." col="destination" />
              <TH label="Carrier" col="carrier" />
              <TH label="Pickup (A)" col="pickupDate" />
              <TH label="Sailed (B)" col="actualSailingDate" />
              <TH label="ETA Port (B1)" col="estimatedArrivalPortDate" />
              <TH label="Delivered (C)" col="deliveryDate" />
              <TH label="A→B" col="legAtoBDays" title="Leg A to B: Pickup to Port of Loading" />
              <TH label="B→B1" col="legBtoB1Days" title="Leg B to B1: Nhava Sheva to Dest Port (Target 65d)" />
              <TH label="B1→C" col="legB1toCDays" title="Leg B1 to C: Port to Delivery" />
              <TH label="A→C" col="legAtoCDays" title="Total: Pickup to Final Delivery" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 text-[12px]">
            {paged.length === 0 && (
              <tr>
                <td colSpan={12} className="text-center py-10 text-text-secondary text-xs">
                  No shipments match the current filters.
                </td>
              </tr>
            )}
            {paged.map((s) => {
              const exceeds65 = s.isOver65Days;
              return (
                <tr
                  key={s.id}
                  onClick={() => onSelectShipment(s)}
                  className={`hover:bg-blue-50/40 cursor-pointer transition-colors duration-100 ${
                    exceeds65 ? 'bg-red-50/30' : ''
                  }`}
                >
                  <td className="px-2.5 py-2 font-mono text-[11px] font-medium text-text-primary whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <span>{s.containerNumber || '—'}</span>
                      {exceeds65 && (
                        <span
                          className="px-1 py-0.2 rounded text-[9px] font-bold bg-danger/10 text-danger border border-danger/30 leading-none"
                          title="Exceeds 65-day transit target"
                        >
                          &gt;65d
                        </span>
                      )}
                      {s.isPotentialDuplicate && (
                        <span className="text-warning text-xs" title="Potential duplicate">⚠</span>
                      )}
                    </div>
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    <StatusBadge status={s.status} size="sm" />
                  </td>
                  <td className="px-2 py-2 text-[11px] whitespace-nowrap font-medium text-text-primary">
                    {s.destination}
                  </td>
                  <td className="px-2 py-2 text-[11px] text-text-secondary whitespace-nowrap max-w-28 truncate">{s.carrier || '—'}</td>
                  <td className="px-2 py-2 text-[11px] text-text-secondary whitespace-nowrap">{formatDate(s.pickupDate) || '—'}</td>
                  <td className="px-2 py-2 text-[11px] text-text-secondary whitespace-nowrap">{formatDate(s.actualSailingDate) || '—'}</td>
                  <td className="px-2 py-2 text-[11px] text-text-secondary whitespace-nowrap">{formatDate(s.estimatedArrivalPortDate || s.estimatedArrivalDestinationDate) || '—'}</td>
                  <td className="px-2 py-2 text-[11px] text-text-secondary whitespace-nowrap">{formatDate(s.deliveryDate) || '—'}</td>
                  {/* Leg A to B */}
                  <td className="px-2 py-2 text-[11px] text-text-secondary whitespace-nowrap font-mono">
                    {s.legAtoBDays != null ? `${s.legAtoBDays}d` : '—'}
                  </td>
                  {/* Leg B to B1 with 65-day highlight */}
                  <td className="px-2 py-2 text-[11px] whitespace-nowrap font-mono font-medium">
                    {s.legBtoB1Days != null ? (
                      <span className={exceeds65 ? 'text-danger font-bold' : 'text-text-primary'}>
                        {s.legBtoB1Days}d
                      </span>
                    ) : (
                      <span className="text-gray-300">—</span>
                    )}
                  </td>
                  {/* Leg B1 to C */}
                  <td className="px-2 py-2 text-[11px] text-text-secondary whitespace-nowrap font-mono">
                    {s.legB1toCDays != null ? `${s.legB1toCDays}d` : '—'}
                  </td>
                  {/* Total A to C */}
                  <td className="px-2.5 py-2 text-[11px] text-text-primary whitespace-nowrap font-mono font-semibold">
                    {s.legAtoCDays != null ? `${s.legAtoCDays}d` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="px-3.5 py-2 border-t border-gray-100 flex items-center justify-between text-xs">
          <span className="text-[11px] text-text-secondary">
            Page {page} of {pageCount} · {filtered.length} records
          </span>
          <div className="flex items-center gap-1">
            <button
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}
              className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 transition-colors"
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: Math.min(pageCount, 7) }, (_, i) => {
              let p;
              if (pageCount <= 7) p = i + 1;
              else if (page <= 4) p = i + 1;
              else if (page >= pageCount - 3) p = pageCount - 6 + i;
              else p = page - 3 + i;
              return (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-6 h-6 rounded text-[11px] font-medium transition-colors ${
                    page === p ? 'bg-accent text-white' : 'hover:bg-gray-100 text-text-secondary'
                  }`}
                >
                  {p}
                </button>
              );
            })}
            <button
              disabled={page === pageCount}
              onClick={() => setPage(p => p + 1)}
              className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 transition-colors"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
