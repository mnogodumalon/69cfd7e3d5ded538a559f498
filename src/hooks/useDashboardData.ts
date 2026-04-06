import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Datenanfrage, Datenprofil, Mitgliedschaft, DataUnion } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [datenanfrage, setDatenanfrage] = useState<Datenanfrage[]>([]);
  const [datenprofil, setDatenprofil] = useState<Datenprofil[]>([]);
  const [mitgliedschaft, setMitgliedschaft] = useState<Mitgliedschaft[]>([]);
  const [dataUnion, setDataUnion] = useState<DataUnion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [datenanfrageData, datenprofilData, mitgliedschaftData, dataUnionData] = await Promise.all([
        LivingAppsService.getDatenanfrage(),
        LivingAppsService.getDatenprofil(),
        LivingAppsService.getMitgliedschaft(),
        LivingAppsService.getDataUnion(),
      ]);
      setDatenanfrage(datenanfrageData);
      setDatenprofil(datenprofilData);
      setMitgliedschaft(mitgliedschaftData);
      setDataUnion(dataUnionData);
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
        const [datenanfrageData, datenprofilData, mitgliedschaftData, dataUnionData] = await Promise.all([
          LivingAppsService.getDatenanfrage(),
          LivingAppsService.getDatenprofil(),
          LivingAppsService.getMitgliedschaft(),
          LivingAppsService.getDataUnion(),
        ]);
        setDatenanfrage(datenanfrageData);
        setDatenprofil(datenprofilData);
        setMitgliedschaft(mitgliedschaftData);
        setDataUnion(dataUnionData);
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

  return { datenanfrage, setDatenanfrage, datenprofil, setDatenprofil, mitgliedschaft, setMitgliedschaft, dataUnion, setDataUnion, loading, error, fetchAll, dataUnionMap };
}