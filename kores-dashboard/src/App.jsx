import React, { useState, useCallback, useEffect } from 'react';
import Sidebar from './components/Sidebar.jsx';
import WelcomeScreen from './components/WelcomeScreen.jsx';
import UploadPanel from './components/UploadPanel.jsx';
import Dashboard from './pages/Dashboard.jsx';
import AllShipmentsPage from './pages/AllShipmentsPage.jsx';
import DestinationPage from './pages/DestinationPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import ManualEntryPage from './pages/ManualEntryPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import { useShipmentData } from './hooks/useShipmentData.js';
import { PanelLeftClose, PanelLeftOpen, LogOut, Menu, Shield, PlusCircle, Ship } from 'lucide-react';
import Login from './components/Login.jsx';
import { apiRequest, getToken, logout } from './utils/api.js';

const PAGE_TITLES = {
  overview: { title: 'Overview', breadcrumb: 'Dashboard / Overview' },
  all: { title: 'All Shipments', breadcrumb: 'Dashboard / All Shipments' },
  analytics: { title: 'Analytics', breadcrumb: 'Dashboard / Analytics' },
  manual: { title: 'Manual Entry', breadcrumb: 'Dashboard / Manual Entry' },
  import: { title: 'Data Import', breadcrumb: 'Dashboard / Data Import' },
  admin: { title: 'Administration', breadcrumb: 'Dashboard / Administration' },
};

export default function App() {
  const [page, setPage] = useState('import');
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const {
    shipments,
    activeShipments,
    destinations,
    importStats,
    kpis,
    chartData,
    parseWarnings,
    loading,
    error,
    lastFileName,
    lastUpdated,
    currentDatasetId,
    hasData,
    recentDatasets,
    processFile,
    loadSavedDataset,
    deleteSavedDataset,
    refreshRecentList,
    createManualShipment,
    resetData,
  } = useShipmentData();

  useEffect(() => {
    let active = true;
    if (!getToken()) {
      setAuthLoading(false);
      return;
    }
    apiRequest('/auth/me')
      .then(({ user }) => {
        if (active) {
          setAuthUser(user);
          if (user.role === 'CLIENT') setPage('overview');
        }
      })
      .catch(() => logout())
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-load first visible dataset when a signed-in user has datasets
  useEffect(() => {
    if (authUser && recentDatasets.length > 0 && !currentDatasetId && !loading) {
      loadSavedDataset(recentDatasets[0].id).then((ok) => {
        if (ok && page === 'import') setPage('overview');
      });
    }
  }, [authUser, recentDatasets, currentDatasetId, loading, loadSavedDataset, page]);

  const handleLogin = useCallback(
    async (user) => {
      setAuthUser(user);
      const list = await refreshRecentList();
      if (list.length > 0) {
        await loadSavedDataset(list[0].id);
        setPage('overview');
      } else {
        setPage(user.role === 'CLIENT' ? 'overview' : 'import');
      }
    },
    [refreshRecentList, loadSavedDataset]
  );

  const handleLogout = useCallback(() => {
    logout();
    resetData();
    setAuthUser(null);
    window.location.reload();
  }, [resetData]);

  const handleFile = useCallback(
    async (file) => {
      const success = await processFile(file);
      if (success) {
        setPage('overview');
      }
    },
    [processFile]
  );

  const handleSelectRecent = useCallback(
    async (id) => {
      const success = await loadSavedDataset(id);
      if (success) {
        setPage('overview');
      }
    },
    [loadSavedDataset]
  );

  const canEdit = authUser?.role === 'ADMIN' || authUser?.role === 'EMPLOYEE';
  const isAdmin = authUser?.role === 'ADMIN';
  const isClient = authUser?.role === 'CLIENT';

  const handleNavigate = useCallback(
    (id) => {
      if (id === 'admin' && !isAdmin) return;
      if ((id === 'manual' || id === 'import') && !canEdit) return;
      setPage(id);
      setSearchQuery('');
    },
    [isAdmin, canEdit]
  );

  const handleUploadClick = useCallback(() => {
    if (canEdit) setPage('import');
  }, [canEdit]);

  // Resolve page title for dynamic destination pages
  const getPageMeta = () => {
    if (page.startsWith('dest_')) {
      const dest = page.replace('dest_', '');
      return { title: dest, breadcrumb: `Dashboard / Destinations / ${dest}` };
    }
    return PAGE_TITLES[page] || PAGE_TITLES.overview;
  };

  const renderPage = () => {
    if (page.startsWith('dest_')) {
      const destination = page.replace('dest_', '');
      return (
        <DestinationPage
          shipments={activeShipments}
          destination={destination}
          globalSearch={searchQuery}
          userRole={authUser.role}
        />
      );
    }

    switch (page) {
      case 'overview':
        return (
          <Dashboard
            shipments={activeShipments}
            kpis={kpis}
            chartData={chartData}
            globalSearch={searchQuery}
            onNavigate={handleNavigate}
            userRole={authUser.role}
          />
        );
      case 'all':
        return <AllShipmentsPage shipments={activeShipments} globalSearch={searchQuery} />;
      case 'analytics':
        return <AnalyticsPage shipments={activeShipments} />;
      case 'manual':
        if (!canEdit) return null;
        return (
          <ManualEntryPage
            recentDatasets={recentDatasets}
            currentDatasetId={currentDatasetId}
            shipments={shipments}
            onCreateShipment={createManualShipment}
            onNavigate={handleNavigate}
          />
        );
      case 'admin':
        if (!isAdmin) return null;
        return <AdminPage currentUserId={authUser.id} />;
      case 'import':
        if (!canEdit) return null;
        return (
          <UploadPanel
            onFile={handleFile}
            loading={loading}
            error={error}
            importStats={importStats}
            parseWarnings={parseWarnings}
            lastFileName={lastFileName}
            recentDatasets={recentDatasets}
            onSelectRecent={handleSelectRecent}
            onDeleteRecent={deleteSavedDataset}
            currentDatasetId={currentDatasetId}
          />
        );
      default:
        return null;
    }
  };

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-text-secondary">Loading KORES…</div>;
  }
  if (!authUser) {
    return <Login onLogin={handleLogin} />;
  }

  // Client with no visible shipments yet: clean read-only empty state
  if (isClient && !hasData && !loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg p-6">
        <div className="card max-w-md w-full p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-navy-primary text-white flex items-center justify-center mx-auto">
            <Ship size={28} />
          </div>
          <h1 className="text-xl font-bold text-text-primary">Welcome, {authUser.name}</h1>
          <p className="text-sm text-text-secondary">
            No shipments are currently visible to your client account. Please contact your KORES administrator to grant shipment visibility.
          </p>
          <div className="pt-2 flex justify-center">
            <button onClick={handleLogout} className="btn-secondary text-xs">
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Before first upload for ADMIN/EMPLOYEE: show welcome screen unless on import, manual, or admin
  if (!isClient && !hasData && !loading && page !== 'import' && page !== 'manual' && page !== 'admin') {
    return (
      <WelcomeScreen
        onFile={handleFile}
        loading={loading}
        recentDatasets={recentDatasets}
        onSelectRecent={handleSelectRecent}
        onManualEntry={() => setPage('manual')}
      />
    );
  }

  const { title, breadcrumb } = getPageMeta();

  return (
    <div className="min-h-screen bg-bg">
      <div className="flex">
        <Sidebar
          activePage={page}
          onNavigate={handleNavigate}
          hasData={hasData}
          lastFileName={lastFileName}
          lastUpdated={lastUpdated}
          destinations={destinations}
          recentDatasets={recentDatasets}
          onSelectRecent={handleSelectRecent}
          currentDatasetId={currentDatasetId}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          userRole={authUser.role}
        />

        <div
          className={`flex-1 min-h-screen flex flex-col transition-all duration-300 ease-in-out ml-0 ${
            isSidebarCollapsed ? 'md:ml-16' : 'md:ml-60'
          }`}
        >
          {/* Header */}
          <header className="sticky top-0 z-20 bg-card border-b border-gray-100 px-4 md:px-6 py-2.5 md:py-3 flex items-center gap-2 md:gap-4">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-gray-100 transition-colors mr-1"
              title="Open menu"
            >
              <Menu size={20} />
            </button>

            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="hidden md:block p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-gray-100 transition-colors"
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isSidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>

            <div className="flex-shrink-0">
              <h1 className="text-base md:text-lg font-semibold text-text-primary leading-tight">{title}</h1>
              <p className="text-[11px] md:text-xs text-text-secondary hidden sm:block">{breadcrumb}</p>
            </div>

            <div className="flex-1 max-w-xs md:max-w-md ml-2 md:ml-4">
              <div className="relative">
                <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                <input
                  type="text"
                  placeholder="Search…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="input pl-8 h-8 text-xs md:text-sm w-full"
                />
              </div>
            </div>

            {recentDatasets.length > 1 && (
              <div className="hidden lg:flex items-center gap-2">
                <span className="text-xs text-text-secondary">Workbook:</span>
                <select
                  value={currentDatasetId || ''}
                  onChange={(e) => handleSelectRecent(e.target.value)}
                  className="select h-8 text-xs max-w-44 py-1"
                >
                  {recentDatasets.map((ds) => (
                    <option key={ds.id} value={ds.id}>
                      {ds.fileName} ({ds.recordCount})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-2 ml-auto">
              {isAdmin && (
                <button
                  onClick={() => handleNavigate('admin')}
                  className={`text-xs py-1.5 px-2.5 rounded-lg border font-medium flex items-center gap-1.5 transition-colors ${
                    page === 'admin'
                      ? 'bg-navy-primary text-white border-navy-primary'
                      : 'bg-white text-text-primary border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <Shield size={13} />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}

              {canEdit && (
                <button
                  onClick={() => handleNavigate('manual')}
                  className={`text-xs py-1.5 px-2.5 rounded-lg border font-medium hidden md:flex items-center gap-1.5 transition-colors ${
                    page === 'manual'
                      ? 'bg-accent text-white border-accent'
                      : 'bg-white text-text-primary border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <PlusCircle size={13} />
                  <span>Manual Entry</span>
                </button>
              )}

              <span className="text-xs text-text-secondary hidden xl:block">
                {authUser.name} · {authUser.role}
              </span>

              <button onClick={handleLogout} className="btn-secondary text-xs py-1.5 px-2" title="Sign out">
                <LogOut size={14} /> <span className="hidden sm:inline">Sign out</span>
              </button>

              {hasData && (
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-green-50 rounded-lg">
                  <span className="w-1.5 h-1.5 rounded-full bg-success flex-shrink-0" />
                  <span className="text-xs font-medium text-success truncate max-w-28 md:max-w-36">{lastFileName}</span>
                </div>
              )}

              {canEdit && (
                <button onClick={handleUploadClick} className="btn-primary text-xs md:text-sm py-1.5 px-2.5 md:px-3 whitespace-nowrap">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                  <span className="hidden sm:inline">Upload Excel</span>
                  <span className="sm:hidden">Upload</span>
                </button>
              )}
            </div>
          </header>

          <main className="flex-1 p-3 md:p-6">{renderPage()}</main>
        </div>
      </div>
    </div>
  );
}
