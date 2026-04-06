import type { EnrichedDatenanfrage, EnrichedDatenprofil, EnrichedMitgliedschaft } from '@/types/enriched';
import type { DataUnion, Datenanfrage, Datenprofil, Mitgliedschaft } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface DatenanfrageMaps {
  dataUnionMap: Map<string, DataUnion>;
}

export function enrichDatenanfrage(
  datenanfrage: Datenanfrage[],
  maps: DatenanfrageMaps
): EnrichedDatenanfrage[] {
  return datenanfrage.map(r => ({
    ...r,
    gewuenschte_unionsName: resolveDisplay(r.fields.gewuenschte_unions, maps.dataUnionMap, 'union_name'),
  }));
}

interface DatenprofilMaps {
  dataUnionMap: Map<string, DataUnion>;
}

export function enrichDatenprofil(
  datenprofil: Datenprofil[],
  maps: DatenprofilMaps
): EnrichedDatenprofil[] {
  return datenprofil.map(r => ({
    ...r,
    profil_unionName: resolveDisplay(r.fields.profil_union, maps.dataUnionMap, 'union_name'),
  }));
}

interface MitgliedschaftMaps {
  dataUnionMap: Map<string, DataUnion>;
}

export function enrichMitgliedschaft(
  mitgliedschaft: Mitgliedschaft[],
  maps: MitgliedschaftMaps
): EnrichedMitgliedschaft[] {
  return mitgliedschaft.map(r => ({
    ...r,
    union_auswahlName: resolveDisplay(r.fields.union_auswahl, maps.dataUnionMap, 'union_name'),
  }));
}
