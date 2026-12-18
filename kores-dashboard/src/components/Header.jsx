import React, { useState } from 'react';
import { Search, Upload, RefreshCw, Bell } from 'lucide-react';

const PAGE_TITLES = {
  overview: { title: 'Overview', breadcrumb: 'Dashboard / Overview' },
  all: { title: 'All Shipments', breadcrumb: 'Dashboard / All Shipments' },
  slp: { title: 'San Luis Potosi', breadcrumb: 'Dashboard / Destinations / San Luis Potosi' },
  silao: { title: 'Silao', breadcrumb: 'Dashboard / Destinations / Silao' },
  analytics: { title: 'Analytics', breadcrumb: 'Dashboard / Analytics' },
  import: { title: 'Data Import', breadcrumb: 'Dashboard / Data Import' },
};

export default function Header({ activePage, onSearch, searchQuery, onUploadClick, hasData, lastFileName }) {
  const { title, breadcrumb } = PAGE_TITLES[activePage] || PAGE_TITLES.overview;

  return (
    <header className="sticky top-0 z-20 bg-card border-b border-gray-100 px-6 py-3 flex items-center gap-4">
      {/* Title */}
      <div className="flex-shrink-0">
        <h1 className="text-lg font-semibold text-text-primary">{title}</h1>
        <p className="text-xs text-text-secondary">{breadcrumb}</p>
      </div>

      {/* Search */}
      <div className="flex-1 max-w-md ml-4">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            placeholder="Search shipments, containers, BL numbers…"
            value={searchQuery}
            onChange={e => onSearch(e.target.value)}
            className="input pl-9 h-8 text-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 ml-auto">
        {/* Dataset status indicator */}
        {hasData && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-success/10 rounded-lg">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            <span className="text-xs font-medium text-success truncate max-w-32">{lastFileName}</span>
          </div>
        )}

        {/* Upload button */}
        <button onClick={onUploadClick} className="btn-primary text-sm py-1.5 px-3">
          <Upload size={14} />
          {hasData ? 'Update Data' : 'Upload Excel'}
        </button>
      </div>
    </header>
  );
}
