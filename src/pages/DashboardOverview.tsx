import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichMitgliedschaft, enrichDatenanfrage } from '@/lib/enrich';
import type { EnrichedMitgliedschaft, EnrichedDatenanfrage } from '@/types/enriched';
import type { DataUnion } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconUsers, IconDatabase,
  IconBuilding, IconChartBar, IconNetwork, IconMail,
  IconSearch, IconX
} from '@tabler/icons-react';
import { DataUnionDialog } from '@/components/dialogs/DataUnionDialog';
import { MitgliedschaftDialog } from '@/components/dialogs/MitgliedschaftDialog';
import { DatenanfrageDialog } from '@/components/dialogs/DatenanfrageDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';

const APPGROUP_ID = '69cfd7e3d5ded538a559f498';
const REPAIR_ENDPOINT = '/claude/build/repair';

const STATUS_STYLES: Record<string, string> = {
  aktiv: 'bg-green-100 text-green-700 border-green-200',
  in_gruendung: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  pausiert: 'bg-orange-100 text-orange-700 border-orange-200',
  geschlossen: 'bg-gray-100 text-gray-500 border-gray-200',
};

function StatusBadge({ status }: { status?: { key: string; label: string } }) {
  if (!status) return <span className="text-muted-foreground text-xs">—</span>;
  const cls = STATUS_STYLES[status.key] ?? 'bg-muted text-muted-foreground border-border';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {status.label}
    </span>
  );
}

export default function DashboardOverview() {
  const {
    dataUnion, mitgliedschaft, datenprofil, datenanfrage,
    dataUnionMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedMitgliedschaft = enrichMitgliedschaft(mitgliedschaft, { dataUnionMap });
  const enrichedDatenanfrage = enrichDatenanfrage(datenanfrage, { dataUnionMap });

  // State — alle hooks vor early returns
  const [selectedUnionId, setSelectedUnionId] = useState<string | null>(null);
  const [unionDialog, setUnionDialog] = useState<{ open: boolean; record?: DataUnion }>({ open: false });
  const [mitgliedDialog, setMitgliedDialog] = useState<{ open: boolean; record?: EnrichedMitgliedschaft }>({ open: false });
  const [anfragDialog, setAnfragDialog] = useState<{ open: boolean; record?: EnrichedDatenanfrage }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'union' | 'mitglied' | 'anfrage'; id: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'mitglieder' | 'anfragen'>('mitglieder');

  const filteredUnions = useMemo(() => {
    const q = searchQuery.toLowerCase();
    if (!q) return dataUnion;
    return dataUnion.filter(u =>
      (u.fields.union_name ?? '').toLowerCase().includes(q) ||
      (u.fields.union_kategorie?.label ?? '').toLowerCase().includes(q)
    );
  }, [dataUnion, searchQuery]);

  const selectedUnion = useMemo(
    () => (selectedUnionId ? dataUnionMap.get(selectedUnionId) : null),
    [selectedUnionId, dataUnionMap]
  );

  const unionMitglieder = useMemo(
    () => enrichedMitgliedschaft.filter(m => {
      if (!selectedUnionId) return false;
      const id = extractRecordId(m.fields.union_auswahl);
      return id === selectedUnionId;
    }),
    [enrichedMitgliedschaft, selectedUnionId]
  );

  const unionAnfragen = useMemo(
    () => enrichedDatenanfrage.filter(a => {
      if (!selectedUnionId) return false;
      const id = extractRecordId(a.fields.gewuenschte_unions);
      return id === selectedUnionId;
    }),
    [enrichedDatenanfrage, selectedUnionId]
  );

  // KPI stats
  const aktiveUnions = dataUnion.filter(u => u.fields.union_status?.key === 'aktiv').length;
  const totalMitglieder = mitgliedschaft.length;
  const totalAnfragen = datenanfrage.length;
  const gesamtUmsatz = datenanfrage.reduce((acc, a) => {
    const preis = a.fields.preis_pro_datensatz ?? 0;
    const menge = a.fields.mindest_datensaetze ?? 0;
    return acc + preis * menge;
  }, 0);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'union') {
      await LivingAppsService.deleteDataUnionEntry(deleteTarget.id);
      if (selectedUnionId === deleteTarget.id) setSelectedUnionId(null);
    } else if (deleteTarget.type === 'mitglied') {
      await LivingAppsService.deleteMitgliedschaftEntry(deleteTarget.id);
    } else {
      await LivingAppsService.deleteDatenanfrageEntry(deleteTarget.id);
    }
    setDeleteTarget(null);
    fetchAll();
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Aktive Unions"
          value={String(aktiveUnions)}
          description={`von ${dataUnion.length} gesamt`}
          icon={<IconNetwork size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Mitglieder"
          value={String(totalMitglieder)}
          description="registriert"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Datenanfragen"
          value={String(totalAnfragen)}
          description="von Unternehmen"
          icon={<IconBuilding size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Pot. Umsatz"
          value={gesamtUmsatz > 0 ? formatCurrency(gesamtUmsatz) : '—'}
          description="aus Anfragen"
          icon={<IconChartBar size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Main workspace: Master-Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">

        {/* LEFT: DataUnion Liste */}
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card overflow-hidden">
          <div className="px-4 pt-4 pb-3 border-b border-border">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-sm text-foreground">Data Unions</h2>
              <Button
                size="sm"
                onClick={() => setUnionDialog({ open: true, record: undefined })}
                className="h-7 px-2.5 text-xs gap-1"
              >
                <IconPlus size={13} className="shrink-0" />
                <span className="hidden sm:inline">Neue Union</span>
              </Button>
            </div>
            <div className="relative">
              <IconSearch size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground shrink-0" />
              <input
                type="text"
                placeholder="Suche..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-8 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <IconX size={13} />
                </button>
              )}
            </div>
          </div>
          <div className="divide-y divide-border overflow-y-auto max-h-[480px]">
            {filteredUnions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
                <IconDatabase size={32} stroke={1.5} />
                <p className="text-sm">Keine Unions gefunden</p>
                <Button variant="ghost" size="sm" onClick={() => setUnionDialog({ open: true })}>Jetzt erstellen</Button>
              </div>
            ) : (
              filteredUnions.map(union => {
                const memberCount = enrichedMitgliedschaft.filter(m => extractRecordId(m.fields.union_auswahl) === union.record_id).length;
                const isSelected = selectedUnionId === union.record_id;
                return (
                  <div
                    key={union.record_id}
                    onClick={() => setSelectedUnionId(isSelected ? null : union.record_id)}
                    className={`px-4 py-3 cursor-pointer transition-colors group ${isSelected ? 'bg-primary/5 border-l-2 border-primary' : 'hover:bg-accent/50'}`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm truncate">{union.fields.union_name ?? '(Kein Name)'}</span>
                          <StatusBadge status={union.fields.union_status} />
                        </div>
                        <div className="flex items-center gap-3 mt-1 flex-wrap">
                          {union.fields.union_kategorie && (
                            <span className="text-xs text-muted-foreground">{union.fields.union_kategorie.label}</span>
                          )}
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <IconUsers size={11} className="shrink-0" />
                            {memberCount}
                          </span>
                          {union.fields.union_mindestmitglieder && (
                            <span className="text-xs text-muted-foreground">Min. {union.fields.union_mindestmitglieder}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={e => { e.stopPropagation(); setUnionDialog({ open: true, record: union }); }}
                          className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <IconPencil size={13} />
                        </button>
                        <button
                          onClick={e => { e.stopPropagation(); setDeleteTarget({ type: 'union', id: union.record_id }); }}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <IconTrash size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT: Detail Panel */}
        <div className="lg:col-span-3 rounded-2xl border border-border bg-card overflow-hidden">
          {!selectedUnion ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
              <IconNetwork size={40} stroke={1.5} />
              <p className="text-sm font-medium">Union auswählen</p>
              <p className="text-xs text-center max-w-xs">Klicke links auf eine Data Union, um Mitglieder und Anfragen zu sehen.</p>
            </div>
          ) : (
            <div>
              {/* Union Header */}
              <div className="px-5 pt-5 pb-4 border-b border-border">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-bold text-base truncate">{selectedUnion.fields.union_name ?? '(Kein Name)'}</h2>
                      <StatusBadge status={selectedUnion.fields.union_status} />
                    </div>
                    <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-muted-foreground">
                      {selectedUnion.fields.union_kategorie && (
                        <span>{selectedUnion.fields.union_kategorie.label}</span>
                      )}
                      {selectedUnion.fields.union_zielregion && (
                        <span>{selectedUnion.fields.union_zielregion.label}</span>
                      )}
                      {selectedUnion.fields.union_kontakt_email && (
                        <span className="flex items-center gap-1">
                          <IconMail size={11} className="shrink-0" />
                          {selectedUnion.fields.union_kontakt_email}
                        </span>
                      )}
                    </div>
                    {selectedUnion.fields.union_datenkategorien && selectedUnion.fields.union_datenkategorien.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {selectedUnion.fields.union_datenkategorien.map(k => (
                          <Badge key={k.key} variant="secondary" className="text-xs px-1.5 py-0">{k.label}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-border px-4">
                <button
                  onClick={() => setActiveTab('mitglieder')}
                  className={`px-3 py-2.5 text-sm font-medium border-b-2 transition-colors mr-2 ${activeTab === 'mitglieder' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                >
                  Mitglieder ({unionMitglieder.length})
                </button>
                <button
                  onClick={() => setActiveTab('anfragen')}
                  className={`px-3 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === 'anfragen' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                >
                  Anfragen ({unionAnfragen.length})
                </button>
              </div>

              {/* Tab Content */}
              <div className="overflow-y-auto max-h-[380px]">
                {activeTab === 'mitglieder' && (
                  <div>
                    <div className="px-4 py-2.5 flex items-center justify-between border-b border-border bg-muted/30">
                      <span className="text-xs text-muted-foreground font-medium">{unionMitglieder.length} Mitglied(er)</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-xs gap-1"
                        onClick={() => setMitgliedDialog({ open: true, record: undefined })}
                      >
                        <IconPlus size={11} className="shrink-0" />
                        Mitglied
                      </Button>
                    </div>
                    {unionMitglieder.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
                        <IconUsers size={28} stroke={1.5} />
                        <p className="text-sm">Noch keine Mitglieder</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {unionMitglieder.map(m => (
                          <div key={m.record_id} className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-accent/30 transition-colors">
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-sm truncate">
                                {[m.fields.mitglied_vorname, m.fields.mitglied_nachname].filter(Boolean).join(' ') || '(Kein Name)'}
                              </div>
                              <div className="flex flex-wrap gap-2 mt-0.5 text-xs text-muted-foreground">
                                {m.fields.mitglied_email && (
                                  <span className="truncate">{m.fields.mitglied_email}</span>
                                )}
                                {m.fields.mitglied_berufsfeld && (
                                  <span>{m.fields.mitglied_berufsfeld.label}</span>
                                )}
                                {m.fields.mitglied_bundesland && (
                                  <span>{m.fields.mitglied_bundesland.label}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => setMitgliedDialog({ open: true, record: m })}
                                className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                              >
                                <IconPencil size={13} />
                              </button>
                              <button
                                onClick={() => setDeleteTarget({ type: 'mitglied', id: m.record_id })}
                                className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                              >
                                <IconTrash size={13} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'anfragen' && (
                  <div>
                    <div className="px-4 py-2.5 flex items-center justify-between border-b border-border bg-muted/30">
                      <span className="text-xs text-muted-foreground font-medium">{unionAnfragen.length} Anfrage(n)</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-xs gap-1"
                        onClick={() => setAnfragDialog({ open: true, record: undefined })}
                      >
                        <IconPlus size={11} className="shrink-0" />
                        Anfrage
                      </Button>
                    </div>
                    {unionAnfragen.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground">
                        <IconBuilding size={28} stroke={1.5} />
                        <p className="text-sm">Noch keine Anfragen</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {unionAnfragen.map(a => {
                          const potUmsatz = (a.fields.preis_pro_datensatz ?? 0) * (a.fields.mindest_datensaetze ?? 0);
                          return (
                            <div key={a.record_id} className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-accent/30 transition-colors">
                              <div className="min-w-0 flex-1">
                                <div className="font-medium text-sm truncate">
                                  {a.fields.unternehmen_name ?? '(Kein Name)'}
                                </div>
                                <div className="flex flex-wrap gap-2 mt-0.5 text-xs text-muted-foreground">
                                  {a.fields.unternehmen_branche && (
                                    <span>{a.fields.unternehmen_branche.label}</span>
                                  )}
                                  {potUmsatz > 0 && (
                                    <span className="font-medium text-green-600">{formatCurrency(potUmsatz)}</span>
                                  )}
                                  {a.fields.mindest_datensaetze && (
                                    <span>{a.fields.mindest_datensaetze.toLocaleString('de-DE')} Datensätze</span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => setAnfragDialog({ open: true, record: a })}
                                  className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  <IconPencil size={13} />
                                </button>
                                <button
                                  onClick={() => setDeleteTarget({ type: 'anfrage', id: a.record_id })}
                                  className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                >
                                  <IconTrash size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Datenprofile Übersicht */}
      {datenprofil.length > 0 && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold text-sm">Datenprofile ({datenprofil.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground bg-muted/30">
                  <th className="px-4 py-2.5 text-left font-medium">Union</th>
                  <th className="px-4 py-2.5 text-left font-medium hidden sm:table-cell">Aktivität</th>
                  <th className="px-4 py-2.5 text-left font-medium hidden md:table-cell">Ausgaben/Monat</th>
                  <th className="px-4 py-2.5 text-left font-medium hidden lg:table-cell">Kaufbereitschaft</th>
                  <th className="px-4 py-2.5 text-left font-medium">Online-Anteil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {datenprofil.slice(0, 10).map(p => {
                  const unionId = extractRecordId(p.fields.profil_union);
                  const unionName = unionId ? (dataUnionMap.get(unionId)?.fields.union_name ?? '—') : '—';
                  return (
                    <tr key={p.record_id} className="hover:bg-accent/30 transition-colors">
                      <td className="px-4 py-2.5 font-medium truncate max-w-[140px]">{unionName}</td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">
                        {p.fields.aktivitaet_frequenz?.label ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">
                        {p.fields.ausgaben_monatlich?.label ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell">
                        {p.fields.kaufbereitschaft?.label ?? '—'}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {p.fields.online_kauf_anteil?.label ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {datenprofil.length > 10 && (
              <div className="px-4 py-2 text-xs text-muted-foreground border-t border-border">
                + {datenprofil.length - 10} weitere Profile
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dialogs */}
      <DataUnionDialog
        open={unionDialog.open}
        onClose={() => setUnionDialog({ open: false })}
        onSubmit={async (fields) => {
          if (unionDialog.record) {
            await LivingAppsService.updateDataUnionEntry(unionDialog.record.record_id, fields);
          } else {
            await LivingAppsService.createDataUnionEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={unionDialog.record?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['DataUnion']}
        enablePhotoLocation={AI_PHOTO_LOCATION['DataUnion']}
      />

      <MitgliedschaftDialog
        open={mitgliedDialog.open}
        onClose={() => setMitgliedDialog({ open: false })}
        onSubmit={async (fields) => {
          if (mitgliedDialog.record) {
            await LivingAppsService.updateMitgliedschaftEntry(mitgliedDialog.record.record_id, fields);
          } else {
            await LivingAppsService.createMitgliedschaftEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={
          mitgliedDialog.record
            ? mitgliedDialog.record.fields
            : selectedUnionId
            ? { union_auswahl: createRecordUrl(APP_IDS.DATA_UNION, selectedUnionId) }
            : undefined
        }
        data_unionList={dataUnion}
        enablePhotoScan={AI_PHOTO_SCAN['Mitgliedschaft']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Mitgliedschaft']}
      />

      <DatenanfrageDialog
        open={anfragDialog.open}
        onClose={() => setAnfragDialog({ open: false })}
        onSubmit={async (fields) => {
          if (anfragDialog.record) {
            await LivingAppsService.updateDatenanfrageEntry(anfragDialog.record.record_id, fields);
          } else {
            await LivingAppsService.createDatenanfrageEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={
          anfragDialog.record
            ? anfragDialog.record.fields
            : selectedUnionId
            ? { gewuenschte_unions: createRecordUrl(APP_IDS.DATA_UNION, selectedUnionId) }
            : undefined
        }
        data_unionList={dataUnion}
        enablePhotoScan={AI_PHOTO_SCAN['Datenanfrage']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Datenanfrage']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eintrag löschen"
        description="Möchtest du diesen Eintrag wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden."
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Skeleton className="lg:col-span-2 h-80 rounded-2xl" />
        <Skeleton className="lg:col-span-3 h-80 rounded-2xl" />
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
