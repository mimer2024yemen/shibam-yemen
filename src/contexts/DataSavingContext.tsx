import { useState, createContext, useContext, useEffect, type ReactNode } from 'react';

interface DataSavingContextType {
  isLowData: boolean;
  toggle: () => void;
}

const DataSavingContext = createContext<DataSavingContextType>({ isLowData: false, toggle: () => {} });
const STORAGE_KEY = 'low_data_mode';

function detectLowDataConnection() {
  if (typeof navigator === 'undefined') return false;
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string; addEventListener?: (event: string, cb: () => void) => void; removeEventListener?: (event: string, cb: () => void) => void };
  }).connection;

  if (!connection) return false;
  return Boolean(connection.saveData) || /(^|-)2g|3g/i.test(connection.effectiveType || '');
}

export function useDataSaving() {
  return useContext(DataSavingContext);
}

export function DataSavingProvider({ children }: { children: ReactNode }) {
  const [hasManualPreference, setHasManualPreference] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== null;
    } catch {
      return false;
    }
  });

  const [isLowData, setIsLowData] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null) return stored === 'true';
    } catch {}
    return detectLowDataConnection();
  });

  useEffect(() => {
    try {
      if (hasManualPreference) localStorage.setItem(STORAGE_KEY, String(isLowData));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, [hasManualPreference, isLowData]);

  useEffect(() => {
    if (hasManualPreference || typeof navigator === 'undefined') return;
    const connection = (navigator as Navigator & {
      connection?: { addEventListener?: (event: string, cb: () => void) => void; removeEventListener?: (event: string, cb: () => void) => void };
    }).connection;

    if (!connection?.addEventListener) return;
    const sync = () => setIsLowData(detectLowDataConnection());
    connection.addEventListener('change', sync);
    return () => connection.removeEventListener?.('change', sync);
  }, [hasManualPreference]);

  const toggle = () => {
    setHasManualPreference(true);
    setIsLowData((prev) => !prev);
  };

  return (
    <DataSavingContext.Provider value={{ isLowData, toggle }}>
      {children}
    </DataSavingContext.Provider>
  );
}
