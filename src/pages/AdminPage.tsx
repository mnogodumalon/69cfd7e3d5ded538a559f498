import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Datenanfrage, Datenprofil, Mitgliedschaft, DataUnion } from '@/types/app';
import { LivingAppsService, extractRecordId, cleanFieldsForApi } from '@/services/livingAppsService';
import { DatenanfrageDialog } from '@/components/dialogs/DatenanfrageDialog';
import { DatenanfrageViewDialog } from '@/components/dialogs/DatenanfrageViewDialog';
import { DatenprofilDialog } from '@/components/dialogs/DatenprofilDialog';
import { DatenprofilViewDialog } from '@/components/dialogs/DatenprofilViewDialog';
import { MitgliedschaftDialog } from '@/components/dialogs/MitgliedschaftDialog';
import { MitgliedschaftViewDialog } from '@/components/dialogs/MitgliedschaftViewDialog';
import { DataUnionDialog } from '@/components/dialogs/DataUnionDialog';
import { DataUnionViewDialog } from '@/components/dialogs/DataUnionViewDialog';
import { BulkEditDialog } from '@/components/dialogs/BulkEditDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageShell } from '@/components/PageShell';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { IconPencil, IconTrash, IconPlus, IconFilter, IconX, IconArrowsUpDown, IconArrowUp, IconArrowDown, IconSearch, IconCopy } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function fmtDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

// Field metadata per entity for bulk edit and column filters
const DATENANFRAGE_FIELDS = [
  { key: 'unternehmen_name', label: 'Unternehmensname', type: 'string/text' },
  { key: 'ansprechpartner_vorname', label: 'Vorname Ansprechpartner', type: 'string/text' },
  { key: 'ansprechpartner_nachname', label: 'Nachname Ansprechpartner', type: 'string/text' },
  { key: 'unternehmen_email', label: 'Geschäftliche E-Mail', type: 'string/email' },
  { key: 'unternehmen_telefon', label: 'Telefonnummer', type: 'string/tel' },
  { key: 'unternehmen_branche', label: 'Branche des Unternehmens', type: 'lookup/select', options: [{ key: 'konsumgueter_handel', label: 'Konsumgüter & Handel' }, { key: 'technologie_software', label: 'Technologie & Software' }, { key: 'gesundheit_pharma', label: 'Gesundheit & Pharma' }, { key: 'finanzdienstleistungen', label: 'Finanzdienstleistungen' }, { key: 'medien_werbung', label: 'Medien & Werbung' }, { key: 'automobil_mobilitaet', label: 'Automobil & Mobilität' }, { key: 'sport_freizeit', label: 'Sport & Freizeit' }, { key: 'versicherungen', label: 'Versicherungen' }, { key: 'marktforschung', label: 'Marktforschung' }, { key: 'sonstiges', label: 'Sonstiges' }] },
  { key: 'gewuenschte_unions', label: 'Gewünschte Data Union', type: 'applookup/select', targetEntity: 'data_union', targetAppId: 'DATA_UNION', displayField: 'union_name' },
  { key: 'gewuenschte_datenkategorien', label: 'Gewünschte Datenkategorien', type: 'multiplelookup/checkbox', options: [{ key: 'kaufverhalten', label: 'Kaufverhalten' }, { key: 'aktivitaetsdaten', label: 'Aktivitätsdaten' }, { key: 'standortdaten', label: 'Standortdaten' }, { key: 'geraetenutzung', label: 'Gerätenutzung' }, { key: 'medienkonsum', label: 'Medienkonsum' }, { key: 'gesundheitsdaten', label: 'Gesundheitsdaten' }, { key: 'ernaehrungsgewohnheiten', label: 'Ernährungsgewohnheiten' }, { key: 'reiseverhalten', label: 'Reiseverhalten' }, { key: 'finanzverhalten', label: 'Finanzverhalten' }, { key: 'produktpraeferenzen', label: 'Produktpräferenzen' }] },
  { key: 'verwendungszweck', label: 'Verwendungszweck der Daten', type: 'string/textarea' },
  { key: 'preis_pro_datensatz', label: 'Angebotspreis pro Datensatz (€)', type: 'number' },
  { key: 'mindest_datensaetze', label: 'Mindestanzahl gewünschter Datensätze', type: 'number' },
  { key: 'anfrage_zeitraum_von', label: 'Gewünschter Datenzeitraum von', type: 'date/date' },
  { key: 'anfrage_zeitraum_bis', label: 'Gewünschter Datenzeitraum bis', type: 'date/date' },
  { key: 'anmerkungen', label: 'Weitere Anmerkungen', type: 'string/textarea' },
];
const DATENPROFIL_FIELDS = [
  { key: 'profil_union', label: 'Zugehörige Data Union', type: 'applookup/select', targetEntity: 'data_union', targetAppId: 'DATA_UNION', displayField: 'union_name' },
  { key: 'aktivitaet_frequenz', label: 'Aktivitätsfrequenz (pro Woche)', type: 'lookup/radio', options: [{ key: 'taeglich', label: 'Täglich' }, { key: 'vier_sechs_mal', label: '4–6 Mal' }, { key: 'zwei_drei_mal', label: '2–3 Mal' }, { key: 'einmal', label: '1 Mal' }, { key: 'seltener', label: 'Seltener' }] },
  { key: 'ausgaben_monatlich', label: 'Monatliche Ausgaben in diesem Bereich (€)', type: 'lookup/select', options: [{ key: 'unter_20', label: 'Unter 20 €' }, { key: 'zwanzig_fuenfzig', label: '20–50 €' }, { key: 'fuenfzig_hundert', label: '50–100 €' }, { key: 'hundert_zweihundert', label: '100–200 €' }, { key: 'zweihundert_fuenfhundert', label: '200–500 €' }, { key: 'ueber_fuenfhundert', label: 'Über 500 €' }] },
  { key: 'geraete_nutzung', label: 'Genutzte Geräte', type: 'multiplelookup/checkbox', options: [{ key: 'smartphone', label: 'Smartphone' }, { key: 'tablet', label: 'Tablet' }, { key: 'laptop_pc', label: 'Laptop/PC' }, { key: 'smartwatch', label: 'Smartwatch' }, { key: 'fitness_tracker', label: 'Fitness-Tracker' }, { key: 'smart_tv', label: 'Smart-TV' }, { key: 'spielkonsole', label: 'Spielkonsole' }] },
  { key: 'bevorzugte_marken', label: 'Bevorzugte Marken/Produkte (Kategorien)', type: 'multiplelookup/choice', options: [{ key: 'premium_luxus', label: 'Premium-/Luxusmarken' }, { key: 'mittelklasse', label: 'Mittelklasse-Marken' }, { key: 'budget_discount', label: 'Budget-/Discountmarken' }, { key: 'nachhaltig_oeko', label: 'Nachhaltige/Öko-Marken' }, { key: 'regionalprodukte', label: 'Regionalprodukte' }, { key: 'eigenmarken', label: 'Eigenmarken (Supermarkt)' }] },
  { key: 'kaufbereitschaft', label: 'Kaufbereitschaft für neue Produkte', type: 'lookup/radio', options: [{ key: 'early_adopter', label: 'Early Adopter (kaufe sofort)' }, { key: 'abwartend', label: 'Abwartend (kaufe nach Reviews)' }, { key: 'konservativ', label: 'Konservativ (kaufe bewährte Produkte)' }, { key: 'preisgetrieben', label: 'Preisgetrieben (kaufe bei Angeboten)' }] },
  { key: 'online_kauf_anteil', label: 'Anteil Online-Käufe', type: 'lookup/radio', options: [{ key: 'fast_alles_online', label: 'Fast alles online' }, { key: 'ueberwiegend_online', label: 'Überwiegend online' }, { key: 'gemischt', label: 'Gemischt' }, { key: 'ueberwiegend_stationaer', label: 'Überwiegend stationär' }, { key: 'fast_alles_stationaer', label: 'Fast alles stationär' }] },
  { key: 'daten_zeitraum_von', label: 'Datenzeitraum von', type: 'date/date' },
  { key: 'daten_zeitraum_bis', label: 'Datenzeitraum bis', type: 'date/date' },
  { key: 'zusatzangaben', label: 'Weitere relevante Angaben', type: 'string/textarea' },
];
const MITGLIEDSCHAFT_FIELDS = [
  { key: 'mitglied_vorname', label: 'Vorname', type: 'string/text' },
  { key: 'mitglied_nachname', label: 'Nachname', type: 'string/text' },
  { key: 'mitglied_email', label: 'E-Mail-Adresse', type: 'string/email' },
  { key: 'mitglied_geburtsjahr', label: 'Geburtsjahr', type: 'number' },
  { key: 'mitglied_geschlecht', label: 'Geschlecht', type: 'lookup/radio', options: [{ key: 'maennlich', label: 'Männlich' }, { key: 'weiblich', label: 'Weiblich' }, { key: 'divers', label: 'Divers' }, { key: 'keine_angabe', label: 'Keine Angabe' }] },
  { key: 'mitglied_bundesland', label: 'Wohnregion (Bundesland)', type: 'lookup/select', options: [{ key: 'bayern', label: 'Bayern' }, { key: 'baden_wuerttemberg', label: 'Baden-Württemberg' }, { key: 'berlin', label: 'Berlin' }, { key: 'brandenburg', label: 'Brandenburg' }, { key: 'bremen', label: 'Bremen' }, { key: 'hamburg', label: 'Hamburg' }, { key: 'hessen', label: 'Hessen' }, { key: 'mecklenburg_vorpommern', label: 'Mecklenburg-Vorpommern' }, { key: 'niedersachsen', label: 'Niedersachsen' }, { key: 'nordrhein_westfalen', label: 'Nordrhein-Westfalen' }, { key: 'rheinland_pfalz', label: 'Rheinland-Pfalz' }, { key: 'saarland', label: 'Saarland' }, { key: 'sachsen', label: 'Sachsen' }, { key: 'sachsen_anhalt', label: 'Sachsen-Anhalt' }, { key: 'schleswig_holstein', label: 'Schleswig-Holstein' }, { key: 'thueringen', label: 'Thüringen' }] },
  { key: 'mitglied_berufsfeld', label: 'Berufsfeld', type: 'lookup/select', options: [{ key: 'it_technologie', label: 'IT & Technologie' }, { key: 'gesundheit_medizin', label: 'Gesundheit & Medizin' }, { key: 'bildung_wissenschaft', label: 'Bildung & Wissenschaft' }, { key: 'handel_vertrieb', label: 'Handel & Vertrieb' }, { key: 'handwerk_produktion', label: 'Handwerk & Produktion' }, { key: 'finanzen_versicherungen', label: 'Finanzen & Versicherungen' }, { key: 'marketing_medien', label: 'Marketing & Medien' }, { key: 'oeffentlicher_dienst', label: 'Öffentlicher Dienst' }, { key: 'selbststaendig', label: 'Selbstständig' }, { key: 'student', label: 'Student/in' }, { key: 'rentner', label: 'Rentner/in' }, { key: 'sonstiges', label: 'Sonstiges' }] },
  { key: 'mitglied_interessen', label: 'Interessen', type: 'multiplelookup/checkbox', options: [{ key: 'sport_outdoor', label: 'Sport & Outdoor' }, { key: 'technologie_gadgets', label: 'Technologie & Gadgets' }, { key: 'reisen', label: 'Reisen' }, { key: 'kochen_ernaehrung', label: 'Kochen & Ernährung' }, { key: 'mode_beauty', label: 'Mode & Beauty' }, { key: 'musik_kultur', label: 'Musik & Kultur' }, { key: 'nachhaltigkeit_umwelt', label: 'Nachhaltigkeit & Umwelt' }, { key: 'finanzen_investitionen', label: 'Finanzen & Investitionen' }, { key: 'familie_kinder', label: 'Familie & Kinder' }, { key: 'gaming', label: 'Gaming' }] },
  { key: 'union_auswahl', label: 'Data Union beitreten', type: 'applookup/select', targetEntity: 'data_union', targetAppId: 'DATA_UNION', displayField: 'union_name' },
  { key: 'einverstaendnis_daten', label: 'Ich stimme zu, dass meine anonymisierten Daten als Teil der Data Union kollektiv verkauft werden dürfen.', type: 'bool' },
  { key: 'einverstaendnis_datenschutz', label: 'Ich habe die Datenschutzerklärung gelesen und stimme ihr zu.', type: 'bool' },
];
const DATAUNION_FIELDS = [
  { key: 'union_name', label: 'Name der Data Union', type: 'string/text' },
  { key: 'union_beschreibung', label: 'Beschreibung der Union', type: 'string/textarea' },
  { key: 'union_kategorie', label: 'Kategorie', type: 'lookup/select', options: [{ key: 'gesundheit_wellness', label: 'Gesundheit & Wellness' }, { key: 'mobilitaet_verkehr', label: 'Mobilität & Verkehr' }, { key: 'ernaehrung_lebensmittel', label: 'Ernährung & Lebensmittel' }, { key: 'technologie_elektronik', label: 'Technologie & Elektronik' }, { key: 'reise_tourismus', label: 'Reise & Tourismus' }, { key: 'mode_lifestyle', label: 'Mode & Lifestyle' }, { key: 'finanzen_versicherungen', label: 'Finanzen & Versicherungen' }, { key: 'bildung_karriere', label: 'Bildung & Karriere' }, { key: 'sport_fitness', label: 'Sport & Fitness' }, { key: 'sonstiges', label: 'Sonstiges' }] },
  { key: 'union_zielregion', label: 'Zielregion', type: 'lookup/select', options: [{ key: 'bayern', label: 'Bayern' }, { key: 'baden_wuerttemberg', label: 'Baden-Württemberg' }, { key: 'berlin', label: 'Berlin' }, { key: 'brandenburg', label: 'Brandenburg' }, { key: 'bremen', label: 'Bremen' }, { key: 'hamburg', label: 'Hamburg' }, { key: 'hessen', label: 'Hessen' }, { key: 'mecklenburg_vorpommern', label: 'Mecklenburg-Vorpommern' }, { key: 'niedersachsen', label: 'Niedersachsen' }, { key: 'nordrhein_westfalen', label: 'Nordrhein-Westfalen' }, { key: 'rheinland_pfalz', label: 'Rheinland-Pfalz' }, { key: 'saarland', label: 'Saarland' }, { key: 'sachsen', label: 'Sachsen' }, { key: 'sachsen_anhalt', label: 'Sachsen-Anhalt' }, { key: 'schleswig_holstein', label: 'Schleswig-Holstein' }, { key: 'thueringen', label: 'Thüringen' }, { key: 'deutschlandweit', label: 'Deutschlandweit' }, { key: 'international', label: 'International' }] },
  { key: 'union_datenkategorien', label: 'Gesammelte Datenkategorien', type: 'multiplelookup/checkbox', options: [{ key: 'kaufverhalten', label: 'Kaufverhalten' }, { key: 'aktivitaetsdaten', label: 'Aktivitätsdaten' }, { key: 'standortdaten', label: 'Standortdaten' }, { key: 'geraetenutzung', label: 'Gerätenutzung' }, { key: 'medienkonsum', label: 'Medienkonsum' }, { key: 'gesundheitsdaten', label: 'Gesundheitsdaten' }, { key: 'ernaehrungsgewohnheiten', label: 'Ernährungsgewohnheiten' }, { key: 'reiseverhalten', label: 'Reiseverhalten' }, { key: 'finanzverhalten', label: 'Finanzverhalten' }, { key: 'produktpraeferenzen', label: 'Produktpräferenzen' }] },
  { key: 'union_mindestmitglieder', label: 'Mindestanzahl Mitglieder', type: 'number' },
  { key: 'union_status', label: 'Status der Union', type: 'lookup/radio', options: [{ key: 'in_gruendung', label: 'In Gründung' }, { key: 'aktiv', label: 'Aktiv' }, { key: 'pausiert', label: 'Pausiert' }, { key: 'geschlossen', label: 'Geschlossen' }] },
  { key: 'union_kontakt_email', label: 'Kontakt-E-Mail der Union', type: 'string/email' },
];

const ENTITY_TABS = [
  { key: 'datenanfrage', label: 'Datenanfrage', pascal: 'Datenanfrage' },
  { key: 'datenprofil', label: 'Datenprofil', pascal: 'Datenprofil' },
  { key: 'mitgliedschaft', label: 'Mitgliedschaft', pascal: 'Mitgliedschaft' },
  { key: 'data_union', label: 'Data Union', pascal: 'DataUnion' },
] as const;

type EntityKey = typeof ENTITY_TABS[number]['key'];

export default function AdminPage() {
  const data = useDashboardData();
  const { loading, error, fetchAll } = data;

  const [activeTab, setActiveTab] = useState<EntityKey>('datenanfrage');
  const [selectedIds, setSelectedIds] = useState<Record<EntityKey, Set<string>>>(() => ({
    'datenanfrage': new Set(),
    'datenprofil': new Set(),
    'mitgliedschaft': new Set(),
    'data_union': new Set(),
  }));
  const [filters, setFilters] = useState<Record<EntityKey, Record<string, string>>>(() => ({
    'datenanfrage': {},
    'datenprofil': {},
    'mitgliedschaft': {},
    'data_union': {},
  }));
  const [showFilters, setShowFilters] = useState(false);
  const [dialogState, setDialogState] = useState<{ entity: EntityKey; record: any } | null>(null);
  const [createEntity, setCreateEntity] = useState<EntityKey | null>(null);
  const [deleteTargets, setDeleteTargets] = useState<{ entity: EntityKey; ids: string[] } | null>(null);
  const [bulkEditOpen, setBulkEditOpen] = useState<EntityKey | null>(null);
  const [viewState, setViewState] = useState<{ entity: EntityKey; record: any } | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [search, setSearch] = useState('');

  const getRecords = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'datenanfrage': return (data as any).datenanfrage as Datenanfrage[] ?? [];
      case 'datenprofil': return (data as any).datenprofil as Datenprofil[] ?? [];
      case 'mitgliedschaft': return (data as any).mitgliedschaft as Mitgliedschaft[] ?? [];
      case 'data_union': return (data as any).dataUnion as DataUnion[] ?? [];
      default: return [];
    }
  }, [data]);

  const getLookupLists = useCallback((entity: EntityKey) => {
    const lists: Record<string, any[]> = {};
    switch (entity) {
      case 'datenanfrage':
        lists.data_unionList = (data as any).dataUnion ?? [];
        break;
      case 'datenprofil':
        lists.data_unionList = (data as any).dataUnion ?? [];
        break;
      case 'mitgliedschaft':
        lists.data_unionList = (data as any).dataUnion ?? [];
        break;
    }
    return lists;
  }, [data]);

  const getApplookupDisplay = useCallback((entity: EntityKey, fieldKey: string, url?: unknown) => {
    if (!url) return '—';
    const id = extractRecordId(url);
    if (!id) return '—';
    const lists = getLookupLists(entity);
    void fieldKey; // ensure used for noUnusedParameters
    if (entity === 'datenanfrage' && fieldKey === 'gewuenschte_unions') {
      const match = (lists.data_unionList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.union_name ?? '—';
    }
    if (entity === 'datenprofil' && fieldKey === 'profil_union') {
      const match = (lists.data_unionList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.union_name ?? '—';
    }
    if (entity === 'mitgliedschaft' && fieldKey === 'union_auswahl') {
      const match = (lists.data_unionList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.union_name ?? '—';
    }
    return String(url);
  }, [getLookupLists]);

  const getFieldMeta = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'datenanfrage': return DATENANFRAGE_FIELDS;
      case 'datenprofil': return DATENPROFIL_FIELDS;
      case 'mitgliedschaft': return MITGLIEDSCHAFT_FIELDS;
      case 'data_union': return DATAUNION_FIELDS;
      default: return [];
    }
  }, []);

  const getFilteredRecords = useCallback((entity: EntityKey) => {
    const records = getRecords(entity);
    const s = search.toLowerCase();
    const searched = !s ? records : records.filter((r: any) => {
      return Object.values(r.fields).some((v: any) => {
        if (v == null) return false;
        if (Array.isArray(v)) return v.some((item: any) => typeof item === 'object' && item !== null && 'label' in item ? String((item as any).label).toLowerCase().includes(s) : String(item).toLowerCase().includes(s));
        if (typeof v === 'object' && 'label' in (v as any)) return String((v as any).label).toLowerCase().includes(s);
        return String(v).toLowerCase().includes(s);
      });
    });
    const entityFilters = filters[entity] ?? {};
    const fieldMeta = getFieldMeta(entity);
    return searched.filter((r: any) => {
      return fieldMeta.every((fm: any) => {
        const fv = entityFilters[fm.key];
        if (!fv || fv === '') return true;
        const val = r.fields?.[fm.key];
        if (fm.type === 'bool') {
          if (fv === 'true') return val === true;
          if (fv === 'false') return val !== true;
          return true;
        }
        if (fm.type === 'lookup/select' || fm.type === 'lookup/radio') {
          const label = val && typeof val === 'object' && 'label' in val ? val.label : '';
          return String(label).toLowerCase().includes(fv.toLowerCase());
        }
        if (fm.type.includes('multiplelookup')) {
          if (!Array.isArray(val)) return false;
          return val.some((item: any) => String(item?.label ?? '').toLowerCase().includes(fv.toLowerCase()));
        }
        if (fm.type.includes('applookup')) {
          const display = getApplookupDisplay(entity, fm.key, val);
          return String(display).toLowerCase().includes(fv.toLowerCase());
        }
        return String(val ?? '').toLowerCase().includes(fv.toLowerCase());
      });
    });
  }, [getRecords, filters, getFieldMeta, getApplookupDisplay, search]);

  function toggleSort(key: string) {
    if (sortKey === key) {
      if (sortDir === 'asc') setSortDir('desc');
      else { setSortKey(''); setSortDir('asc'); }
    } else { setSortKey(key); setSortDir('asc'); }
  }

  function sortRecords<T extends { fields: Record<string, any> }>(recs: T[]): T[] {
    if (!sortKey) return recs;
    return [...recs].sort((a, b) => {
      let va: any = a.fields[sortKey], vb: any = b.fields[sortKey];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'object' && 'label' in va) va = va.label;
      if (typeof vb === 'object' && 'label' in vb) vb = vb.label;
      if (typeof va === 'number' && typeof vb === 'number') return sortDir === 'asc' ? va - vb : vb - va;
      return sortDir === 'asc' ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }

  const toggleSelect = useCallback((entity: EntityKey, id: string) => {
    setSelectedIds(prev => {
      const next = { ...prev, [entity]: new Set(prev[entity]) };
      if (next[entity].has(id)) next[entity].delete(id);
      else next[entity].add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback((entity: EntityKey) => {
    const filtered = getFilteredRecords(entity);
    setSelectedIds(prev => {
      const allSelected = filtered.every((r: any) => prev[entity].has(r.record_id));
      const next = { ...prev, [entity]: new Set(prev[entity]) };
      if (allSelected) {
        filtered.forEach((r: any) => next[entity].delete(r.record_id));
      } else {
        filtered.forEach((r: any) => next[entity].add(r.record_id));
      }
      return next;
    });
  }, [getFilteredRecords]);

  const clearSelection = useCallback((entity: EntityKey) => {
    setSelectedIds(prev => ({ ...prev, [entity]: new Set() }));
  }, []);

  const getServiceMethods = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'datenanfrage': return {
        create: (fields: any) => LivingAppsService.createDatenanfrageEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateDatenanfrageEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteDatenanfrageEntry(id),
      };
      case 'datenprofil': return {
        create: (fields: any) => LivingAppsService.createDatenprofilEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateDatenprofilEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteDatenprofilEntry(id),
      };
      case 'mitgliedschaft': return {
        create: (fields: any) => LivingAppsService.createMitgliedschaftEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateMitgliedschaftEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteMitgliedschaftEntry(id),
      };
      case 'data_union': return {
        create: (fields: any) => LivingAppsService.createDataUnionEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateDataUnionEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteDataUnionEntry(id),
      };
      default: return null;
    }
  }, []);

  async function handleCreate(entity: EntityKey, fields: any) {
    const svc = getServiceMethods(entity);
    if (!svc) return;
    await svc.create(fields);
    fetchAll();
    setCreateEntity(null);
  }

  async function handleUpdate(fields: any) {
    if (!dialogState) return;
    const svc = getServiceMethods(dialogState.entity);
    if (!svc) return;
    await svc.update(dialogState.record.record_id, fields);
    fetchAll();
    setDialogState(null);
  }

  async function handleBulkDelete() {
    if (!deleteTargets) return;
    const svc = getServiceMethods(deleteTargets.entity);
    if (!svc) return;
    setBulkLoading(true);
    try {
      for (const id of deleteTargets.ids) {
        await svc.remove(id);
      }
      clearSelection(deleteTargets.entity);
      fetchAll();
    } finally {
      setBulkLoading(false);
      setDeleteTargets(null);
    }
  }

  async function handleBulkClone() {
    const svc = getServiceMethods(activeTab);
    if (!svc) return;
    setBulkLoading(true);
    try {
      const records = getRecords(activeTab);
      const ids = Array.from(selectedIds[activeTab]);
      for (const id of ids) {
        const rec = records.find((r: any) => r.record_id === id);
        if (!rec) continue;
        const clean = cleanFieldsForApi(rec.fields, activeTab);
        await svc.create(clean as any);
      }
      clearSelection(activeTab);
      fetchAll();
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleBulkEdit(fieldKey: string, value: any) {
    if (!bulkEditOpen) return;
    const svc = getServiceMethods(bulkEditOpen);
    if (!svc) return;
    setBulkLoading(true);
    try {
      const ids = Array.from(selectedIds[bulkEditOpen]);
      for (const id of ids) {
        await svc.update(id, { [fieldKey]: value });
      }
      clearSelection(bulkEditOpen);
      fetchAll();
    } finally {
      setBulkLoading(false);
      setBulkEditOpen(null);
    }
  }

  function updateFilter(entity: EntityKey, fieldKey: string, value: string) {
    setFilters(prev => ({
      ...prev,
      [entity]: { ...prev[entity], [fieldKey]: value },
    }));
  }

  function clearEntityFilters(entity: EntityKey) {
    setFilters(prev => ({ ...prev, [entity]: {} }));
  }

  const activeFilterCount = useMemo(() => {
    const f = filters[activeTab] ?? {};
    return Object.values(f).filter(v => v && v !== '').length;
  }, [filters, activeTab]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <p className="text-destructive">{error.message}</p>
        <Button onClick={fetchAll}>Erneut versuchen</Button>
      </div>
    );
  }

  const filtered = getFilteredRecords(activeTab);
  const sel = selectedIds[activeTab];
  const allFiltered = filtered.every((r: any) => sel.has(r.record_id)) && filtered.length > 0;
  const fieldMeta = getFieldMeta(activeTab);

  return (
    <PageShell
      title="Verwaltung"
      subtitle="Alle Daten verwalten"
      action={
        <Button onClick={() => setCreateEntity(activeTab)} className="shrink-0">
          <IconPlus className="h-4 w-4 mr-2" /> Hinzufügen
        </Button>
      }
    >
      <div className="flex gap-2 flex-wrap">
        {ENTITY_TABS.map(tab => {
          const count = getRecords(tab.key).length;
          return (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setSearch(''); setSortKey(''); setSortDir('asc'); fetchAll(); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                activeTab === tab.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              {tab.label}
              <Badge variant="secondary" className="ml-1 text-xs">{count}</Badge>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="relative w-full max-w-sm">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Suchen..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowFilters(f => !f)} className="gap-2">
            <IconFilter className="h-4 w-4" />
            Filtern
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-1">{activeFilterCount}</Badge>
            )}
          </Button>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => clearEntityFilters(activeTab)}>
              Filter zurücksetzen
            </Button>
          )}
        </div>
        {sel.size > 0 && (
          <div className="flex items-center gap-2 flex-wrap bg-muted/60 rounded-lg px-3 py-1.5">
            <span className="text-sm font-medium">{sel.size} ausgewählt</span>
            <Button variant="outline" size="sm" onClick={() => setBulkEditOpen(activeTab)}>
              <IconPencil className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Feld bearbeiten</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleBulkClone()}>
              <IconCopy className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Kopieren</span>
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setDeleteTargets({ entity: activeTab, ids: Array.from(sel) })}>
              <IconTrash className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Ausgewählte löschen</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => clearSelection(activeTab)}>
              <IconX className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Auswahl aufheben</span>
            </Button>
          </div>
        )}
      </div>

      {showFilters && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 p-4 rounded-lg border bg-muted/30">
          {fieldMeta.map((fm: any) => (
            <div key={fm.key} className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">{fm.label}</label>
              {fm.type === 'bool' ? (
                <Select value={filters[activeTab]?.[fm.key] ?? ''} onValueChange={v => updateFilter(activeTab, fm.key, v === 'all' ? '' : v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Alle" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle</SelectItem>
                    <SelectItem value="true">Ja</SelectItem>
                    <SelectItem value="false">Nein</SelectItem>
                  </SelectContent>
                </Select>
              ) : fm.type === 'lookup/select' || fm.type === 'lookup/radio' ? (
                <Select value={filters[activeTab]?.[fm.key] ?? ''} onValueChange={v => updateFilter(activeTab, fm.key, v === 'all' ? '' : v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Alle" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle</SelectItem>
                    {fm.options?.map((o: any) => (
                      <SelectItem key={o.key} value={o.label}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  className="h-8 text-xs"
                  placeholder="Filtern..."
                  value={filters[activeTab]?.[fm.key] ?? ''}
                  onChange={e => updateFilter(activeTab, fm.key, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="rounded-[27px] bg-card shadow-lg overflow-x-auto">
        <Table className="[&_tbody_td]:px-6 [&_tbody_td]:py-2 [&_tbody_td]:text-base [&_tbody_td]:font-medium [&_tbody_tr:first-child_td]:pt-6 [&_tbody_tr:last-child_td]:pb-10">
          <TableHeader className="bg-secondary">
            <TableRow className="border-b border-input">
              <TableHead className="w-10 px-6">
                <Checkbox
                  checked={allFiltered}
                  onCheckedChange={() => toggleSelectAll(activeTab)}
                />
              </TableHead>
              {fieldMeta.map((fm: any) => (
                <TableHead key={fm.key} className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort(fm.key)}>
                  <span className="inline-flex items-center gap-1">
                    {fm.label}
                    {sortKey === fm.key ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                  </span>
                </TableHead>
              ))}
              <TableHead className="w-24 uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortRecords(filtered).map((record: any) => (
              <TableRow key={record.record_id} className={`transition-colors cursor-pointer ${sel.has(record.record_id) ? "bg-primary/5" : "hover:bg-muted/50"}`} onClick={(e) => { if ((e.target as HTMLElement).closest('button, [role="checkbox"]')) return; setViewState({ entity: activeTab, record }); }}>
                <TableCell>
                  <Checkbox
                    checked={sel.has(record.record_id)}
                    onCheckedChange={() => toggleSelect(activeTab, record.record_id)}
                  />
                </TableCell>
                {fieldMeta.map((fm: any) => {
                  const val = record.fields?.[fm.key];
                  if (fm.type === 'bool') {
                    return (
                      <TableCell key={fm.key}>
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                          val ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                        }`}>
                          {val ? 'Ja' : 'Nein'}
                        </span>
                      </TableCell>
                    );
                  }
                  if (fm.type === 'lookup/select' || fm.type === 'lookup/radio') {
                    return <TableCell key={fm.key}><span className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{val?.label ?? '—'}</span></TableCell>;
                  }
                  if (fm.type.includes('multiplelookup')) {
                    return <TableCell key={fm.key}>{Array.isArray(val) ? val.map((v: any) => v?.label ?? v).join(', ') : '—'}</TableCell>;
                  }
                  if (fm.type.includes('applookup')) {
                    return <TableCell key={fm.key}><span className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{getApplookupDisplay(activeTab, fm.key, val)}</span></TableCell>;
                  }
                  if (fm.type.includes('date')) {
                    return <TableCell key={fm.key} className="text-muted-foreground">{fmtDate(val)}</TableCell>;
                  }
                  if (fm.type.startsWith('file')) {
                    return (
                      <TableCell key={fm.key}>
                        {val ? (
                          <div className="relative h-8 w-8 rounded bg-muted overflow-hidden">
                            <img src={val} alt="" className="h-full w-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          </div>
                        ) : '—'}
                      </TableCell>
                    );
                  }
                  if (fm.type === 'string/textarea') {
                    return <TableCell key={fm.key} className="max-w-xs"><span className="truncate block">{val ?? '—'}</span></TableCell>;
                  }
                  if (fm.type === 'geo') {
                    return (
                      <TableCell key={fm.key} className="max-w-[200px]">
                        <span className="truncate block" title={val ? `${val.lat}, ${val.long}` : undefined}>
                          {val?.info ?? (val ? `${val.lat?.toFixed(4)}, ${val.long?.toFixed(4)}` : '—')}
                        </span>
                      </TableCell>
                    );
                  }
                  return <TableCell key={fm.key}>{val ?? '—'}</TableCell>;
                })}
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => setDialogState({ entity: activeTab, record })}>
                      <IconPencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteTargets({ entity: activeTab, ids: [record.record_id] })}>
                      <IconTrash className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={fieldMeta.length + 2} className="text-center py-16 text-muted-foreground">
                  Keine Ergebnisse gefunden.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {(createEntity === 'datenanfrage' || dialogState?.entity === 'datenanfrage') && (
        <DatenanfrageDialog
          open={createEntity === 'datenanfrage' || dialogState?.entity === 'datenanfrage'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'datenanfrage' ? handleUpdate : (fields: any) => handleCreate('datenanfrage', fields)}
          defaultValues={dialogState?.entity === 'datenanfrage' ? dialogState.record?.fields : undefined}
          data_unionList={(data as any).dataUnion ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['Datenanfrage']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Datenanfrage']}
        />
      )}
      {(createEntity === 'datenprofil' || dialogState?.entity === 'datenprofil') && (
        <DatenprofilDialog
          open={createEntity === 'datenprofil' || dialogState?.entity === 'datenprofil'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'datenprofil' ? handleUpdate : (fields: any) => handleCreate('datenprofil', fields)}
          defaultValues={dialogState?.entity === 'datenprofil' ? dialogState.record?.fields : undefined}
          data_unionList={(data as any).dataUnion ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['Datenprofil']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Datenprofil']}
        />
      )}
      {(createEntity === 'mitgliedschaft' || dialogState?.entity === 'mitgliedschaft') && (
        <MitgliedschaftDialog
          open={createEntity === 'mitgliedschaft' || dialogState?.entity === 'mitgliedschaft'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'mitgliedschaft' ? handleUpdate : (fields: any) => handleCreate('mitgliedschaft', fields)}
          defaultValues={dialogState?.entity === 'mitgliedschaft' ? dialogState.record?.fields : undefined}
          data_unionList={(data as any).dataUnion ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['Mitgliedschaft']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Mitgliedschaft']}
        />
      )}
      {(createEntity === 'data_union' || dialogState?.entity === 'data_union') && (
        <DataUnionDialog
          open={createEntity === 'data_union' || dialogState?.entity === 'data_union'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'data_union' ? handleUpdate : (fields: any) => handleCreate('data_union', fields)}
          defaultValues={dialogState?.entity === 'data_union' ? dialogState.record?.fields : undefined}
          enablePhotoScan={AI_PHOTO_SCAN['DataUnion']}
          enablePhotoLocation={AI_PHOTO_LOCATION['DataUnion']}
        />
      )}
      {viewState?.entity === 'datenanfrage' && (
        <DatenanfrageViewDialog
          open={viewState?.entity === 'datenanfrage'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'datenanfrage', record: r }); }}
          data_unionList={(data as any).dataUnion ?? []}
        />
      )}
      {viewState?.entity === 'datenprofil' && (
        <DatenprofilViewDialog
          open={viewState?.entity === 'datenprofil'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'datenprofil', record: r }); }}
          data_unionList={(data as any).dataUnion ?? []}
        />
      )}
      {viewState?.entity === 'mitgliedschaft' && (
        <MitgliedschaftViewDialog
          open={viewState?.entity === 'mitgliedschaft'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'mitgliedschaft', record: r }); }}
          data_unionList={(data as any).dataUnion ?? []}
        />
      )}
      {viewState?.entity === 'data_union' && (
        <DataUnionViewDialog
          open={viewState?.entity === 'data_union'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'data_union', record: r }); }}
        />
      )}

      <BulkEditDialog
        open={!!bulkEditOpen}
        onClose={() => setBulkEditOpen(null)}
        onApply={handleBulkEdit}
        fields={bulkEditOpen ? getFieldMeta(bulkEditOpen) : []}
        selectedCount={bulkEditOpen ? selectedIds[bulkEditOpen].size : 0}
        loading={bulkLoading}
        lookupLists={bulkEditOpen ? getLookupLists(bulkEditOpen) : {}}
      />

      <ConfirmDialog
        open={!!deleteTargets}
        onClose={() => setDeleteTargets(null)}
        onConfirm={handleBulkDelete}
        title="Ausgewählte löschen"
        description={`Sollen ${deleteTargets?.ids.length ?? 0} Einträge wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
      />
    </PageShell>
  );
}