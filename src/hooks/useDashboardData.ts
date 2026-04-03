import { useState, useEffect, useMemo, useCallback } from 'react';
import type { DataUnion, Mitgliedschaft, Datenprofil, Datenanfrage } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [dataUnion, setDataUnion] = useState<DataUnion[]>([]);
  const [mitgliedschaft, setMitgliedschaft] = useState<Mitgliedschaft[]>([]);
  const [datenprofil, setDatenprofil] = useState<Datenprofil[]>([]);
  const [datenanfrage, setDatenanfrage] = useState<Datenanfrage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [dataUnionData, mitgliedschaftData, datenprofilData, datenanfrageData] = await Promise.all([
        LivingAppsService.getDataUnion(),
        LivingAppsService.getMitgliedschaft(),
        LivingAppsService.getDatenprofil(),
        LivingAppsService.getDatenanfrage(),
      ]);
      setDataUnion(dataUnionData);
      setMitgliedschaft(mitgliedschaftData);
      setDatenprofil(datenprofilData);
      setDatenanfrage(datenanfrageData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [dataUnionData, mitgliedschaftData, datenprofilData, datenanfrageData] = await Promise.all([
          LivingAppsService.getDataUnion(),
          LivingAppsService.getMitgliedschaft(),
          LivingAppsService.getDatenprofil(),
          LivingAppsService.getDatenanfrage(),
        ]);
        setDataUnion(dataUnionData);
        setMitgliedschaft(mitgliedschaftData);
        setDatenprofil(datenprofilData);
        setDatenanfrage(datenanfrageData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const dataUnionMap = useMemo(() => {
    const m = new Map<string, DataUnion>();
    dataUnion.forEach(r => m.set(r.record_id, r));
    return m;
  }, [dataUnion]);

  return { dataUnion, setDataUnion, mitgliedschaft, setMitgliedschaft, datenprofil, setDatenprofil, datenanfrage, setDatenanfrage, loading, error, fetchAll, dataUnionMap };
}