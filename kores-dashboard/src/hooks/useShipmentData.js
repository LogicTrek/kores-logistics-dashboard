import { useState, useCallback, useEffect } from 'react';
import { parseExcelWorkbook } from '../utils/excelParser.js';
import { normalizeShipments, calculateImportStats, calculateKPIs, buildChartData } from '../utils/shipmentCalculations.js';
import { apiRequest } from '../utils/api.js';
import { hydrateShipments } from '../utils/shipmentsFromApi.js';

export function useShipmentData() {
  const [shipments, setShipments] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [importStats, setImportStats] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [chartData, setChartData] = useState(null);
  const [parseWarnings, setParseWarnings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastFileName, setLastFileName] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [currentDatasetId, setCurrentDatasetId] = useState(null);
  const [hasData, setHasData] = useState(false);
  const [recentDatasets, setRecentDatasets] = useState([]);

  const refreshRecentList = useCallback(async () => {
    try {
      const { datasets = [] } = await apiRequest('/datasets');
      const list = datasets.map((d) => ({ ...d, timestamp: d.timestamp || d.createdAt }));
      setRecentDatasets(list);
      return list;
    } catch {
      setRecentDatasets([]);
      return [];
    }
  }, []);

  useEffect(() => {
    refreshRecentList();
  }, [refreshRecentList]);

  const applyDataset = useCallback((rows, meta, stats, warnings = []) => {
    const hydrated = hydrateShipments(rows);
    setShipments(hydrated);
    setDestinations((meta.destinations || []).map((d) => (typeof d === 'string' ? { destination: d } : d)));
    setImportStats(stats || null);
    setKpis(calculateKPIs(hydrated));
    setChartData(buildChartData(hydrated));
    setParseWarnings(warnings || []);
    setLastFileName(meta.fileName);
    setLastUpdated(new Date(meta.timestamp || Date.now()));
    setCurrentDatasetId(meta.id);
    setHasData(true);
  }, []);

  const processBuffer = useCallback(
    async (arrayBuffer, fileName) => {
      setLoading(true);
      setError(null);
      try {
        const { shipments: raw, parseWarnings: warnings, destinations: dests } = parseExcelWorkbook(arrayBuffer);
        if (!raw.length) {
          throw new Error('No valid shipment records found in this workbook. Please check the file format.');
        }
        const normalized = normalizeShipments(raw);
        const stats = calculateImportStats(normalized);
        const response = await apiRequest('/datasets', {
          method: 'POST',
          body: JSON.stringify({
            fileName,
            shipments: normalized,
            destinations: dests.map((d) => d.destination),
            importStats: stats,
            warnings,
          }),
        });
        applyDataset(response.shipments, response.dataset, stats, warnings);
        await refreshRecentList();
        return true;
      } catch (err) {
        setError(err.message || 'Failed to process the Excel file.');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [applyDataset, refreshRecentList]
  );

  const processFile = useCallback(
    async (file) => processBuffer(await file.arrayBuffer(), file.name),
    [processBuffer]
  );

  const loadSavedDataset = useCallback(
    async (id) => {
      setLoading(true);
      setError(null);
      try {
        const { dataset, importLog } = await apiRequest(`/datasets/${id}`);
        const log = importLog
          ? {
              total: importLog.totalRecords,
              valid: importLog.validRecords,
              missingContainer: importLog.missingContainer,
              duplicates: importLog.duplicates,
              invalidDates: importLog.invalidDates,
              incomplete: importLog.incomplete,
            }
          : null;
        applyDataset(dataset.shipments, dataset, log, importLog?.warnings || []);
        return true;
      } catch (err) {
        setError(err.message || 'Failed to load saved dataset.');
        return false;
      } finally {
        setLoading(false);
      }
    },
    [applyDataset]
  );

  const deleteSavedDataset = useCallback(
    async (id) => {
      await apiRequest(`/datasets/${id}`, { method: 'DELETE' });
      await refreshRecentList();
      if (currentDatasetId === id) {
        setCurrentDatasetId(null);
        setShipments([]);
        setHasData(false);
        setImportStats(null);
        setKpis(null);
        setChartData(null);
      }
    },
    [currentDatasetId, refreshRecentList]
  );

  const createManualShipment = useCallback(
    async (payload) => {
      const response = await apiRequest('/shipments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const hydrated = hydrateShipments([response.shipment])[0];

      if (currentDatasetId === response.dataset.id && hasData) {
        setShipments((prev) => {
          const updated = [...prev, hydrated];
          setKpis(calculateKPIs(updated));
          setChartData(buildChartData(updated));
          return updated;
        });
        setDestinations((prev) => {
          const destNames = new Set(prev.map((d) => d.destination));
          if (hydrated.destination && !destNames.has(hydrated.destination)) {
            return [...prev, { destination: hydrated.destination }];
          }
          return prev;
        });
        setLastUpdated(new Date());
      } else {
        await loadSavedDataset(response.dataset.id);
      }

      await refreshRecentList();
      return { shipment: hydrated, dataset: response.dataset };
    },
    [currentDatasetId, hasData, loadSavedDataset, refreshRecentList]
  );

  const toggleExcludeShipment = useCallback(
    async (id) => {
      const current = shipments.find((s) => s.id === id);
      if (!current) return;
      const excluded = !current.isExcluded;
      try {
        await apiRequest(`/shipments/${id}/exclusion`, {
          method: 'PATCH',
          body: JSON.stringify({ excluded }),
        });
        setShipments((prev) => {
          const updated = prev.map((s) => (s.id === id ? { ...s, isExcluded: excluded } : s));
          setKpis(calculateKPIs(updated));
          setChartData(buildChartData(updated));
          return updated;
        });
      } catch (err) {
        setError(err.message);
      }
    },
    [shipments]
  );

  const resetData = useCallback(() => {
    setShipments([]);
    setDestinations([]);
    setImportStats(null);
    setKpis(null);
    setChartData(null);
    setParseWarnings([]);
    setLastFileName(null);
    setLastUpdated(null);
    setCurrentDatasetId(null);
    setHasData(false);
    setRecentDatasets([]);
  }, []);

  const activeShipments = shipments.filter((s) => !s.isExcluded);

  return {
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
    toggleExcludeShipment,
    resetData,
  };
}
