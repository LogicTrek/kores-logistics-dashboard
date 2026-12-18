import React, { useState } from 'react';
import {
  LayoutDashboard, Ship, MapPin, BarChart3, Upload, PlusCircle, Shield,
  ChevronRight, Package, History, ChevronDown, PanelLeftClose, PanelLeftOpen, X
} from 'lucide-react';

const STATIC_NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'all', label: 'All Shipments', icon: Package },
];

export default function Sidebar({
  activePage,
  onNavigate,
  hasData,
  lastFileName,
  lastUpdated,
  destinations = [],
  recentDatasets = [],
  onSelectRecent,
  currentDatasetId,
  isCollapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
  userRole = 'EMPLOYEE',
}) {
  const [showRecentMenu, setShowRecentMenu] = useState(false);

  const canEdit = userRole === 'ADMIN' || userRole === 'EMPLOYEE';
  const isAdmin = userRole === 'ADMIN';

  const navItems = [
    ...STATIC_NAV,
    // Dynamic destination pages — one entry per detected sheet
    ...destinations.map(({ destination }) => ({
      id: `dest_${destination}`,
      label: destination,
      icon: MapPin,
      isDest: true,
    })),
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    ...(canEdit
      ? [
          { id: 'manual', label: 'Manual Entry', icon: PlusCircle, alwaysEnabled: true },
          { id: 'import', label: 'Data Import', icon: Upload, alwaysEnabled: true },
        ]
      : []),
    ...(isAdmin
      ? [{ id: 'admin', label: 'Administration', icon: Shield, alwaysEnabled: true }]
      : []),
  ];

  const handleNavClick = (id) => {
    onNavigate(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden backdrop-blur-xs transition-opacity"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-screen flex flex-col z-50 transition-all duration-300 ease-in-out
          ${/* Mobile: slide from left if open, hidden if closed */ ''}
          ${mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full md:translate-x-0'}
          ${/* Desktop: exactly as before (w-16 when collapsed, w-60 when expanded) */ ''}
          ${isCollapsed ? 'md:w-16' : 'md:w-60'}
        `}
        style={{ backgroundColor: '#14243A' }}
      >
        {/* Brand & Collapse Toggle */}
        <div className={`py-4 border-b border-white/10 flex items-center ${isCollapsed ? 'md:px-3 md:justify-center' : 'px-4 justify-between'}`}>
          {(!isCollapsed || mobileOpen) && (
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center flex-shrink-0">
                <Ship size={16} className="text-white" />
              </div>
              <div className="leading-tight truncate">
                <span className="text-white font-semibold text-base tracking-tight block">KORES</span>
                <span className="text-[10px] text-white/40 block -mt-0.5">Shipment Intel</span>
              </div>
            </div>
          )}

          {isCollapsed && !mobileOpen && (
            <div className="w-8 h-8 rounded-md bg-accent flex items-center justify-center mb-1">
              <Ship size={18} className="text-white" />
            </div>
          )}

          {/* Desktop Toggle Collapse Button */}
          <button
            onClick={onToggleCollapse}
            className={`hidden md:block text-white/60 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors ${
              isCollapsed ? 'mt-1' : ''
            }`}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            className="md:hidden text-white/60 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors ml-auto"
            title="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ id, label, icon: Icon, isDest, alwaysEnabled }) => {
            const isActive = activePage === id;
            const isDisabled = !hasData && !alwaysEnabled;
            return (
              <button
                key={id}
                onClick={() => !isDisabled && handleNavClick(id)}
                disabled={isDisabled}
                title={isCollapsed && !mobileOpen ? label : undefined}
                className={`w-full flex items-center rounded-lg text-sm font-medium transition-all duration-150 ${
                  isCollapsed && !mobileOpen
                    ? 'justify-center p-2.5'
                    : 'gap-3 px-3 py-2.5'
                } ${
                  isActive
                    ? 'bg-accent text-white shadow-sm'
                    : isDisabled
                    ? 'text-white/25 cursor-not-allowed'
                    : 'text-white/60 hover:text-white hover:bg-white/10'
                } ${(!isCollapsed || mobileOpen) && isDest ? 'pl-6' : ''}`}
              >
                <Icon size={isDest ? 14 : 16} className="flex-shrink-0" />
                {(!isCollapsed || mobileOpen) && <span className="flex-1 text-left truncate">{label}</span>}
                {(!isCollapsed || mobileOpen) && isActive && <ChevronRight size={14} className="opacity-60 flex-shrink-0" />}
              </button>
            );
          })}
        </nav>

        {/* Recent Datasets Quick Switcher */}
        {recentDatasets.length > 0 && (
          <div className={`py-2 border-t border-white/10 ${isCollapsed && !mobileOpen ? 'px-2 flex justify-center' : 'px-3'}`}>
            {!isCollapsed || mobileOpen ? (
              <>
                <button
                  onClick={() => setShowRecentMenu(!showRecentMenu)}
                  className="w-full flex items-center justify-between text-xs text-white/60 hover:text-white py-1 px-2 rounded hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <History size={13} />
                    <span>Recent Files ({recentDatasets.length})</span>
                  </div>
                  <ChevronDown size={12} className={`transition-transform duration-200 ${showRecentMenu ? 'rotate-180' : ''}`} />
                </button>

                {showRecentMenu && (
                  <div className="mt-1 space-y-1 max-h-36 overflow-y-auto pr-1">
                    {recentDatasets.map((ds) => {
                      const isSelected = ds.id === currentDatasetId;
                      return (
                        <button
                          key={ds.id}
                          onClick={() => {
                            onSelectRecent(ds.id);
                            setShowRecentMenu(false);
                            if (onCloseMobile) onCloseMobile();
                          }}
                          className={`w-full text-left px-2 py-1.5 rounded text-[11px] truncate block transition-colors ${
                            isSelected
                              ? 'bg-accent/30 text-white font-medium'
                              : 'text-white/50 hover:text-white hover:bg-white/10'
                          }`}
                          title={ds.fileName}
                        >
                          <div className="truncate">{ds.fileName}</div>
                          <div className="text-[9px] text-white/30">{ds.recordCount} records</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <button
                onClick={() => handleNavClick('import')}
                className="text-white/60 hover:text-white p-2 rounded hover:bg-white/10 transition-colors"
                title={`Recent Datasets (${recentDatasets.length})`}
              >
                <History size={16} />
              </button>
            )}
          </div>
        )}

        {/* Dataset status */}
        <div className={`py-3 border-t border-white/10 ${isCollapsed && !mobileOpen ? 'px-2 flex justify-center' : 'px-4'}`}>
          {hasData ? (
            !isCollapsed || mobileOpen ? (
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2 h-2 rounded-full bg-success flex-shrink-0" />
                  <span className="text-xs text-white/60 font-medium">Dataset Active</span>
                </div>
                <p className="text-xs text-white/40 truncate pl-4">{lastFileName}</p>
                {lastUpdated && (
                  <p className="text-xs text-white/30 pl-4 mt-0.5">
                    {lastUpdated.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>
            ) : (
              <div className="w-2.5 h-2.5 rounded-full bg-success" title={`Active: ${lastFileName}`} />
            )
          ) : (
            !isCollapsed || mobileOpen ? (
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-warning flex-shrink-0" />
                <span className="text-xs text-white/40">No data loaded</span>
              </div>
            ) : (
              <div className="w-2.5 h-2.5 rounded-full bg-warning" title="No data loaded" />
            )
          )}
        </div>
      </aside>
    </>
  );
}
