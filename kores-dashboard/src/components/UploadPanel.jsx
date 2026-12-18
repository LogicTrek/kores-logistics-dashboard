import React, { useCallback, useState } from 'react';
import { Upload, FileSpreadsheet, AlertTriangle, CheckCircle, XCircle, Info, History, Trash2, ArrowRight } from 'lucide-react';

export default function UploadPanel({
  onFile,
  loading,
  error,
  importStats,
  parseWarnings,
  lastFileName,
  recentDatasets = [],
  onSelectRecent,
  onDeleteRecent,
  currentDatasetId,
}) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  }, [onFile]);

  const handleChange = useCallback((e) => {
    const file = e.target.files[0];
    if (file) onFile(file);
    e.target.value = '';
  }, [onFile]);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all duration-200 ${
          dragging
            ? 'border-accent bg-blue-50'
            : 'border-gray-200 bg-white hover:border-accent hover:bg-blue-50/30'
        }`}
      >
        <div className="flex flex-col items-center gap-4">
          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-colors ${dragging ? 'bg-accent' : 'bg-gray-100'}`}>
            <FileSpreadsheet size={28} className={dragging ? 'text-white' : 'text-gray-400'} />
          </div>
          <div>
            <p className="text-base font-semibold text-text-primary">
              {dragging ? 'Drop to upload' : 'Upload your KORES workbook'}
            </p>
            <p className="text-sm text-text-secondary mt-1">
              Drag and drop your .xlsx or .xls file here
            </p>
          </div>
          <label className="btn-primary cursor-pointer">
            <Upload size={15} />
            Browse Files
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleChange}
            />
          </label>
          <p className="text-xs text-text-secondary">Supported: .xlsx, .xls · Processed by KORES and saved securely in PostgreSQL</p>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="card p-5 flex items-center gap-4">
          <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin flex-shrink-0" />
          <div>
            <p className="font-medium text-sm text-text-primary">Processing workbook…</p>
            <p className="text-xs text-text-secondary mt-0.5">Reading worksheets and normalising records</p>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="card p-4 border-danger/30 bg-red-50 flex items-start gap-3">
          <XCircle size={18} className="text-danger flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-sm text-danger">Import Failed</p>
            <p className="text-xs text-danger/80 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Warnings */}
      {parseWarnings.length > 0 && (
        <div className="card p-4 border-warning/30 bg-yellow-50 flex items-start gap-3">
          <AlertTriangle size={18} className="text-warning flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-sm text-warning">Warnings</p>
            <ul className="mt-1 space-y-0.5">
              {parseWarnings.map((w, i) => (
                <li key={i} className="text-xs text-yellow-800">• {w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Recent Datasets Section */}
      {recentDatasets.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-3">
            <History size={16} className="text-accent" />
            <h3 className="font-semibold text-sm text-text-primary">Previously Loaded Files</h3>
            <span className="text-xs text-text-secondary ml-auto">{recentDatasets.length} saved</span>
          </div>
          <p className="text-xs text-text-secondary mb-3">Click any previously uploaded workbook to reload its dashboard immediately:</p>
          <div className="space-y-2">
            {recentDatasets.map((ds) => {
              const isCurrent = ds.id === currentDatasetId;
              const formattedDate = new Date(ds.timestamp).toLocaleString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={ds.id}
                  className={`flex items-center justify-between p-3 rounded-lg border transition-all ${
                    isCurrent
                      ? 'border-accent bg-blue-50/50'
                      : 'border-gray-100 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div
                    className="flex-1 cursor-pointer pr-3"
                    onClick={() => onSelectRecent && onSelectRecent(ds.id)}
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-text-primary hover:text-accent truncate">
                        {ds.fileName}
                      </p>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 text-[10px] bg-accent text-white rounded font-medium">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-text-secondary">
                      <span>{formattedDate}</span>
                      <span>•</span>
                      <span>{ds.recordCount} records</span>
                      {ds.destinations && ds.destinations.length > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-navy-primary font-medium">{ds.destinations.join(', ')}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onSelectRecent && onSelectRecent(ds.id)}
                      className={`text-xs px-2.5 py-1 rounded flex items-center gap-1 transition-colors ${
                        isCurrent
                          ? 'bg-accent/10 text-accent font-medium'
                          : 'btn-secondary text-xs'
                      }`}
                    >
                      <span>Load</span>
                      <ArrowRight size={12} />
                    </button>
                    {onDeleteRecent && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteRecent(ds.id);
                        }}
                        className="p-1.5 text-gray-400 hover:text-danger rounded hover:bg-red-50 transition-colors"
                        title="Delete saved dataset"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Import summary */}
      {importStats && !loading && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle size={18} className="text-success" />
            <h3 className="font-semibold text-text-primary">Current Active Dataset</h3>
            {lastFileName && <span className="text-xs text-text-secondary ml-auto">{lastFileName}</span>}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: 'Total Records', value: importStats.total, color: 'text-text-primary' },
              { label: 'Valid Records', value: importStats.valid, color: 'text-success' },
              { label: 'Missing Containers', value: importStats.missingContainer, color: importStats.missingContainer > 0 ? 'text-warning' : 'text-text-secondary' },
              { label: 'Potential Duplicates', value: importStats.duplicates, color: importStats.duplicates > 0 ? 'text-warning' : 'text-text-secondary' },
              { label: 'Invalid Dates', value: importStats.invalidDates, color: importStats.invalidDates > 0 ? 'text-danger' : 'text-text-secondary' },
              { label: 'Incomplete Records', value: importStats.incomplete, color: importStats.incomplete > 0 ? 'text-warning' : 'text-text-secondary' },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-bg rounded-lg p-3">
                <p className={`text-xl font-semibold ${color}`}>{value}</p>
                <p className="text-xs text-text-secondary mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Instructions */}
      {!importStats && !loading && (
        <div className="card p-5">
          <div className="flex items-start gap-3">
            <Info size={18} className="text-accent flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm text-text-primary mb-2">Supported Workbook Formats</p>
              <ul className="text-xs text-text-secondary space-y-1">
                <li>• <strong>Multi-sheet workbooks:</strong> Each destination in its own tab (e.g. SAN LUIS POTOSI MX, SILAO)</li>
                <li>• <strong>Consolidated sheets:</strong> Single tab with a Source Sheet or Destination column (e.g. ExtractPagesResult)</li>
                <li>• <strong>Historical saving:</strong> Uploaded datasets are saved in PostgreSQL for all authorized team members</li>
                <li>• Shipment records are stored in your local KORES database</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
