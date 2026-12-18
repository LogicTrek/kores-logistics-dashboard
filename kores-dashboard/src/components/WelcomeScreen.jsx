import React, { useCallback } from 'react';
import { FileSpreadsheet, Upload, Ship, Package, BarChart3, History, ArrowRight, PlusCircle } from 'lucide-react';

export default function WelcomeScreen({ onFile, loading, recentDatasets = [], onSelectRecent, onManualEntry }) {
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  }, [onFile]);

  const handleChange = useCallback((e) => {
    const file = e.target.files[0];
    if (file) onFile(file);
    e.target.value = '';
  }, [onFile]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-bg">
      <div className="max-w-2xl w-full">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-navy-primary rounded-2xl mb-4 shadow-sm">
            <Ship size={28} className="text-white" />
          </div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">KORES</h1>
          <p className="text-text-secondary mt-1">Global Shipment Intelligence Dashboard</p>
        </div>

        {/* Upload zone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="border-2 border-dashed border-gray-200 rounded-2xl p-10 text-center bg-white hover:border-accent hover:bg-blue-50/20 transition-all duration-200 group shadow-sm"
        >
          <div className="flex flex-col items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-gray-50 group-hover:bg-accent/10 flex items-center justify-center transition-colors">
              <FileSpreadsheet size={30} className="text-gray-300 group-hover:text-accent transition-colors" />
            </div>
            <div>
              <p className="text-lg font-semibold text-text-primary">Upload your KORES workbook</p>
              <p className="text-sm text-text-secondary mt-1">Drag and drop your .xlsx or .xls file here, or click to browse</p>
            </div>
            {loading ? (
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                <span className="text-sm text-text-secondary">Processing…</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <label className="btn-primary cursor-pointer text-sm">
                  <Upload size={16} />
                  Choose Excel File
                  <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleChange} />
                </label>
                {onManualEntry && (
                  <button type="button" onClick={onManualEntry} className="btn-secondary text-sm">
                    <PlusCircle size={16} />
                    Manual Entry
                  </button>
                )}
              </div>
            )}
            <p className="text-xs text-gray-400">Supports .xlsx and .xls · Shipment records are saved in your KORES PostgreSQL database</p>
          </div>
        </div>

        {/* Recent Datasets Quick Load */}
        {recentDatasets.length > 0 && (
          <div className="card p-5 mt-6">
            <div className="flex items-center gap-2 mb-3">
              <History size={16} className="text-accent" />
              <h3 className="font-semibold text-sm text-text-primary">Previously Loaded Files</h3>
            </div>
            <div className="space-y-2">
              {recentDatasets.slice(0, 3).map((ds) => (
                <div
                  key={ds.id}
                  onClick={() => onSelectRecent && onSelectRecent(ds.id)}
                  className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-accent hover:bg-blue-50/40 cursor-pointer transition-all"
                >
                  <div>
                    <p className="text-xs font-semibold text-text-primary">{ds.fileName}</p>
                    <p className="text-[11px] text-text-secondary mt-0.5">
                      {ds.recordCount} records • {new Date(ds.timestamp).toLocaleDateString('en-GB')}
                    </p>
                  </div>
                  <span className="text-xs text-accent font-medium flex items-center gap-1">
                    Open <ArrowRight size={12} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Feature highlights */}
        <div className="grid grid-cols-3 gap-4 mt-6">
          {[
            { icon: Package, label: 'Smart Tracking', desc: 'Auto-classifies shipment status from dates & remarks' },
            { icon: BarChart3, label: 'Live Analytics', desc: 'Interactive charts update instantly from your data' },
            { icon: History, label: 'Recent Memory', desc: 'Easily switch back to previously uploaded workbooks' },
          ].map(({ icon: Icon, label, desc }) => (
            <div key={label} className="card p-4 text-center">
              <div className="w-9 h-9 bg-accent/10 rounded-lg flex items-center justify-center mx-auto mb-3">
                <Icon size={18} className="text-accent" />
              </div>
              <p className="text-sm font-semibold text-text-primary">{label}</p>
              <p className="text-xs text-text-secondary mt-1 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
