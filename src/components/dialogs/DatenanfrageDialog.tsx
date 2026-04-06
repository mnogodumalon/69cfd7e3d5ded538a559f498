import { useState, useEffect, useRef, useCallback } from 'react';
import type { Datenanfrage, DataUnion } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId, createRecordUrl, cleanFieldsForApi, getUserProfile } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { IconCamera, IconCircleCheck, IconFileText, IconLoader2, IconPhotoPlus, IconSparkles, IconUpload, IconX } from '@tabler/icons-react';
import { fileToDataUri, extractFromPhoto, extractPhotoMeta, reverseGeocode } from '@/lib/ai';
import { lookupKey, lookupKeys } from '@/lib/formatters';

interface DatenanfrageDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (fields: Datenanfrage['fields']) => Promise<void>;
  defaultValues?: Datenanfrage['fields'];
  data_unionList: DataUnion[];
  enablePhotoScan?: boolean;
  enablePhotoLocation?: boolean;
}

export function DatenanfrageDialog({ open, onClose, onSubmit, defaultValues, data_unionList, enablePhotoScan = true, enablePhotoLocation = true }: DatenanfrageDialogProps) {
  const [fields, setFields] = useState<Partial<Datenanfrage['fields']>>({});
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanSuccess, setScanSuccess] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [usePersonalInfo, setUsePersonalInfo] = useState(() => {
    try { return localStorage.getItem('ai-use-personal-info') === 'true'; } catch { return false; }
  });
  const [showProfileInfo, setShowProfileInfo] = useState(false);
  const [profileData, setProfileData] = useState<Record<string, unknown> | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setFields(defaultValues ?? {});
      setPreview(null);
      setScanSuccess(false);
    }
  }, [open, defaultValues]);
  useEffect(() => {
    try { localStorage.setItem('ai-use-personal-info', String(usePersonalInfo)); } catch {}
  }, [usePersonalInfo]);
  async function handleShowProfileInfo() {
    if (showProfileInfo) { setShowProfileInfo(false); return; }
    setProfileLoading(true);
    try {
      const p = await getUserProfile();
      setProfileData(p);
    } catch {
      setProfileData(null);
    } finally {
      setProfileLoading(false);
      setShowProfileInfo(true);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const clean = cleanFieldsForApi({ ...fields }, 'datenanfrage');
      await onSubmit(clean as Datenanfrage['fields']);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoScan(file: File) {
    setScanning(true);
    setScanSuccess(false);
    try {
      const [uri, meta] = await Promise.all([fileToDataUri(file), extractPhotoMeta(file)]);
      if (file.type.startsWith('image/')) setPreview(uri);
      const gps = enablePhotoLocation ? meta?.gps ?? null : null;
      const parts: string[] = [];
      let geoAddr = '';
      if (gps) {
        geoAddr = await reverseGeocode(gps.latitude, gps.longitude);
        parts.push(`Location coordinates: ${gps.latitude}, ${gps.longitude}`);
        if (geoAddr) parts.push(`Reverse-geocoded address: ${geoAddr}`);
      }
      if (meta?.dateTime) {
        parts.push(`Date taken: ${meta.dateTime.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3')}`);
      }
      const contextParts: string[] = [];
      if (parts.length) {
        contextParts.push(`<photo-metadata>\nThe following metadata was extracted from the photo\'s EXIF data:\n${parts.join('\n')}\n</photo-metadata>`);
      }
      contextParts.push(`<available-records field="gewuenschte_unions" entity="Data Union">\n${JSON.stringify(data_unionList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      if (usePersonalInfo) {
        try {
          const profile = await getUserProfile();
          contextParts.push(`<user-profile>\nThe following is the logged-in user\'s personal information. Use this to pre-fill relevant fields like name, email, address, company etc. when appropriate:\n${JSON.stringify(profile, null, 2)}\n</user-profile>`);
        } catch (err) {
          console.warn('Failed to fetch user profile:', err);
        }
      }
      const photoContext = contextParts.length ? contextParts.join('\n') : undefined;
      const schema = `{\n  "unternehmen_name": string | null, // Unternehmensname\n  "ansprechpartner_vorname": string | null, // Vorname Ansprechpartner\n  "ansprechpartner_nachname": string | null, // Nachname Ansprechpartner\n  "unternehmen_email": string | null, // Geschäftliche E-Mail\n  "unternehmen_telefon": string | null, // Telefonnummer\n  "unternehmen_branche": LookupValue | null, // Branche des Unternehmens (select one key: "konsumgueter_handel" | "technologie_software" | "gesundheit_pharma" | "finanzdienstleistungen" | "medien_werbung" | "automobil_mobilitaet" | "sport_freizeit" | "versicherungen" | "marktforschung" | "sonstiges") mapping: konsumgueter_handel=Konsumgüter & Handel, technologie_software=Technologie & Software, gesundheit_pharma=Gesundheit & Pharma, finanzdienstleistungen=Finanzdienstleistungen, medien_werbung=Medien & Werbung, automobil_mobilitaet=Automobil & Mobilität, sport_freizeit=Sport & Freizeit, versicherungen=Versicherungen, marktforschung=Marktforschung, sonstiges=Sonstiges\n  "gewuenschte_unions": string | null, // Display name from Data Union (see <available-records>)\n  "gewuenschte_datenkategorien": LookupValue[] | null, // Gewünschte Datenkategorien (select one or more keys: "kaufverhalten" | "aktivitaetsdaten" | "standortdaten" | "geraetenutzung" | "medienkonsum" | "gesundheitsdaten" | "ernaehrungsgewohnheiten" | "reiseverhalten" | "finanzverhalten" | "produktpraeferenzen") mapping: kaufverhalten=Kaufverhalten, aktivitaetsdaten=Aktivitätsdaten, standortdaten=Standortdaten, geraetenutzung=Gerätenutzung, medienkonsum=Medienkonsum, gesundheitsdaten=Gesundheitsdaten, ernaehrungsgewohnheiten=Ernährungsgewohnheiten, reiseverhalten=Reiseverhalten, finanzverhalten=Finanzverhalten, produktpraeferenzen=Produktpräferenzen\n  "verwendungszweck": string | null, // Verwendungszweck der Daten\n  "preis_pro_datensatz": number | null, // Angebotspreis pro Datensatz (€)\n  "mindest_datensaetze": number | null, // Mindestanzahl gewünschter Datensätze\n  "anfrage_zeitraum_von": string | null, // YYYY-MM-DD\n  "anfrage_zeitraum_bis": string | null, // YYYY-MM-DD\n  "anmerkungen": string | null, // Weitere Anmerkungen\n}`;
      const raw = await extractFromPhoto<Record<string, unknown>>(uri, schema, photoContext, DIALOG_INTENT);
      setFields(prev => {
        const merged = { ...prev } as Record<string, unknown>;
        function matchName(name: string, candidates: string[]): boolean {
          const n = name.toLowerCase().trim();
          return candidates.some(c => c.toLowerCase().includes(n) || n.includes(c.toLowerCase()));
        }
        const applookupKeys = new Set<string>(["gewuenschte_unions"]);
        for (const [k, v] of Object.entries(raw)) {
          if (applookupKeys.has(k)) continue;
          if (v != null) merged[k] = v;
        }
        const gewuenschte_unionsName = raw['gewuenschte_unions'] as string | null;
        if (gewuenschte_unionsName) {
          const gewuenschte_unionsMatch = data_unionList.find(r => matchName(gewuenschte_unionsName!, [String(r.fields.union_name ?? '')]));
          if (gewuenschte_unionsMatch) merged['gewuenschte_unions'] = createRecordUrl(APP_IDS.DATA_UNION, gewuenschte_unionsMatch.record_id);
        }
        return merged as Partial<Datenanfrage['fields']>;
      });
      setScanSuccess(true);
      setTimeout(() => setScanSuccess(false), 3000);
    } catch (err) {
      console.error('Scan fehlgeschlagen:', err);
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setScanning(false);
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) handlePhotoScan(f);
    e.target.value = '';
  }

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.type.startsWith('image/') || file.type === 'application/pdf')) {
      handlePhotoScan(file);
    }
  }, []);

  const DIALOG_INTENT = defaultValues ? 'Datenanfrage bearbeiten' : 'Datenanfrage hinzufügen';

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{DIALOG_INTENT}</DialogTitle>
        </DialogHeader>

        {enablePhotoScan && (
          <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
            <div>
              <div className="flex items-center gap-1.5 font-medium">
                <IconSparkles className="h-4 w-4 text-primary" />
                KI-Assistent
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">Versteht deine Fotos / Dokumente und füllt alles für dich aus</p>
            </div>
            <div className="flex items-start gap-2 pl-0.5">
              <Checkbox
                id="ai-use-personal-info"
                checked={usePersonalInfo}
                onCheckedChange={(v) => setUsePersonalInfo(!!v)}
                className="mt-0.5"
              />
              <span className="text-xs text-muted-foreground leading-snug">
                <Label htmlFor="ai-use-personal-info" className="text-xs font-normal text-muted-foreground cursor-pointer inline">
                  KI-Assistent darf zusätzlich Informationen zu meiner Person verwenden
                </Label>
                {' '}
                <button type="button" onClick={handleShowProfileInfo} className="text-xs text-primary hover:underline whitespace-nowrap">
                  {profileLoading ? 'Lade...' : '(mehr Infos)'}
                </button>
              </span>
            </div>
            {showProfileInfo && (
              <div className="rounded-md border bg-muted/50 p-2 text-xs max-h-40 overflow-y-auto">
                <p className="font-medium mb-1">Folgende Infos über dich können von der KI genutzt werden:</p>
                {profileData ? Object.values(profileData).map((v, i) => (
                  <span key={i}>{i > 0 && ", "}{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                )) : (
                  <span className="text-muted-foreground">Profil konnte nicht geladen werden</span>
                )}
              </div>
            )}

            <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFileSelect} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} />

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !scanning && fileInputRef.current?.click()}
              className={`
                relative rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer
                ${scanning
                  ? 'border-primary/40 bg-primary/5'
                  : scanSuccess
                    ? 'border-green-500/40 bg-green-50/50 dark:bg-green-950/20'
                    : dragOver
                      ? 'border-primary bg-primary/10 scale-[1.01]'
                      : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50'
                }
              `}
            >
              {scanning ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <IconLoader2 className="h-7 w-7 text-primary animate-spin" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">KI analysiert...</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Felder werden automatisch ausgefüllt</p>
                  </div>
                </div>
              ) : scanSuccess ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <IconCircleCheck className="h-7 w-7 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-green-700 dark:text-green-400">Felder ausgefüllt!</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Prüfe die Werte und passe sie ggf. an</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="h-14 w-14 rounded-full bg-primary/8 flex items-center justify-center">
                    <IconPhotoPlus className="h-7 w-7 text-primary/70" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">Foto oder Dokument hierher ziehen oder auswählen</p>
                  </div>
                </div>
              )}

              {preview && !scanning && (
                <div className="absolute top-2 right-2">
                  <div className="relative group">
                    <img src={preview} alt="" className="h-10 w-10 rounded-md object-cover border shadow-sm" />
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); setPreview(null); }}
                      className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-muted-foreground/80 text-white flex items-center justify-center"
                    >
                      <IconX className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" className="flex-1 h-9 text-xs" disabled={scanning}
                onClick={e => { e.stopPropagation(); cameraInputRef.current?.click(); }}>
                <IconCamera className="h-3.5 w-3.5 mr-1.5" />Kamera
              </Button>
              <Button type="button" variant="outline" size="sm" className="flex-1 h-9 text-xs" disabled={scanning}
                onClick={e => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                <IconUpload className="h-3.5 w-3.5 mr-1.5" />Foto wählen
              </Button>
              <Button type="button" variant="outline" size="sm" className="flex-1 h-9 text-xs" disabled={scanning}
                onClick={e => {
                  e.stopPropagation();
                  if (fileInputRef.current) {
                    fileInputRef.current.accept = 'application/pdf,.pdf';
                    fileInputRef.current.click();
                    setTimeout(() => { if (fileInputRef.current) fileInputRef.current.accept = 'image/*,application/pdf'; }, 100);
                  }
                }}>
                <IconFileText className="h-3.5 w-3.5 mr-1.5" />Dokument
              </Button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="unternehmen_name">Unternehmensname</Label>
            <Input
              id="unternehmen_name"
              value={fields.unternehmen_name ?? ''}
              onChange={e => setFields(f => ({ ...f, unternehmen_name: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ansprechpartner_vorname">Vorname Ansprechpartner</Label>
            <Input
              id="ansprechpartner_vorname"
              value={fields.ansprechpartner_vorname ?? ''}
              onChange={e => setFields(f => ({ ...f, ansprechpartner_vorname: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ansprechpartner_nachname">Nachname Ansprechpartner</Label>
            <Input
              id="ansprechpartner_nachname"
              value={fields.ansprechpartner_nachname ?? ''}
              onChange={e => setFields(f => ({ ...f, ansprechpartner_nachname: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="unternehmen_email">Geschäftliche E-Mail</Label>
            <Input
              id="unternehmen_email"
              type="email"
              value={fields.unternehmen_email ?? ''}
              onChange={e => setFields(f => ({ ...f, unternehmen_email: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="unternehmen_telefon">Telefonnummer</Label>
            <Input
              id="unternehmen_telefon"
              value={fields.unternehmen_telefon ?? ''}
              onChange={e => setFields(f => ({ ...f, unternehmen_telefon: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="unternehmen_branche">Branche des Unternehmens</Label>
            <Select
              value={lookupKey(fields.unternehmen_branche) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, unternehmen_branche: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="unternehmen_branche"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="konsumgueter_handel">Konsumgüter & Handel</SelectItem>
                <SelectItem value="technologie_software">Technologie & Software</SelectItem>
                <SelectItem value="gesundheit_pharma">Gesundheit & Pharma</SelectItem>
                <SelectItem value="finanzdienstleistungen">Finanzdienstleistungen</SelectItem>
                <SelectItem value="medien_werbung">Medien & Werbung</SelectItem>
                <SelectItem value="automobil_mobilitaet">Automobil & Mobilität</SelectItem>
                <SelectItem value="sport_freizeit">Sport & Freizeit</SelectItem>
                <SelectItem value="versicherungen">Versicherungen</SelectItem>
                <SelectItem value="marktforschung">Marktforschung</SelectItem>
                <SelectItem value="sonstiges">Sonstiges</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="gewuenschte_unions">Gewünschte Data Union</Label>
            <Select
              value={extractRecordId(fields.gewuenschte_unions) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, gewuenschte_unions: v === 'none' ? undefined : createRecordUrl(APP_IDS.DATA_UNION, v) }))}
            >
              <SelectTrigger id="gewuenschte_unions"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {data_unionList.map(r => (
                  <SelectItem key={r.record_id} value={r.record_id}>
                    {r.fields.union_name ?? r.record_id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="gewuenschte_datenkategorien">Gewünschte Datenkategorien</Label>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_kaufverhalten"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('kaufverhalten')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'kaufverhalten'] : current.filter(k => k !== 'kaufverhalten');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_kaufverhalten" className="font-normal">Kaufverhalten</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_aktivitaetsdaten"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('aktivitaetsdaten')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'aktivitaetsdaten'] : current.filter(k => k !== 'aktivitaetsdaten');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_aktivitaetsdaten" className="font-normal">Aktivitätsdaten</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_standortdaten"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('standortdaten')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'standortdaten'] : current.filter(k => k !== 'standortdaten');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_standortdaten" className="font-normal">Standortdaten</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_geraetenutzung"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('geraetenutzung')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'geraetenutzung'] : current.filter(k => k !== 'geraetenutzung');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_geraetenutzung" className="font-normal">Gerätenutzung</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_medienkonsum"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('medienkonsum')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'medienkonsum'] : current.filter(k => k !== 'medienkonsum');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_medienkonsum" className="font-normal">Medienkonsum</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_gesundheitsdaten"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('gesundheitsdaten')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'gesundheitsdaten'] : current.filter(k => k !== 'gesundheitsdaten');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_gesundheitsdaten" className="font-normal">Gesundheitsdaten</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_ernaehrungsgewohnheiten"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('ernaehrungsgewohnheiten')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'ernaehrungsgewohnheiten'] : current.filter(k => k !== 'ernaehrungsgewohnheiten');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_ernaehrungsgewohnheiten" className="font-normal">Ernährungsgewohnheiten</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_reiseverhalten"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('reiseverhalten')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'reiseverhalten'] : current.filter(k => k !== 'reiseverhalten');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_reiseverhalten" className="font-normal">Reiseverhalten</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_finanzverhalten"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('finanzverhalten')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'finanzverhalten'] : current.filter(k => k !== 'finanzverhalten');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_finanzverhalten" className="font-normal">Finanzverhalten</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="gewuenschte_datenkategorien_produktpraeferenzen"
                  checked={lookupKeys(fields.gewuenschte_datenkategorien).includes('produktpraeferenzen')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.gewuenschte_datenkategorien);
                      const next = checked ? [...current, 'produktpraeferenzen'] : current.filter(k => k !== 'produktpraeferenzen');
                      return { ...f, gewuenschte_datenkategorien: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="gewuenschte_datenkategorien_produktpraeferenzen" className="font-normal">Produktpräferenzen</Label>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="verwendungszweck">Verwendungszweck der Daten</Label>
            <Textarea
              id="verwendungszweck"
              value={fields.verwendungszweck ?? ''}
              onChange={e => setFields(f => ({ ...f, verwendungszweck: e.target.value }))}
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="preis_pro_datensatz">Angebotspreis pro Datensatz (€)</Label>
            <Input
              id="preis_pro_datensatz"
              type="number"
              value={fields.preis_pro_datensatz ?? ''}
              onChange={e => setFields(f => ({ ...f, preis_pro_datensatz: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mindest_datensaetze">Mindestanzahl gewünschter Datensätze</Label>
            <Input
              id="mindest_datensaetze"
              type="number"
              value={fields.mindest_datensaetze ?? ''}
              onChange={e => setFields(f => ({ ...f, mindest_datensaetze: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anfrage_zeitraum_von">Gewünschter Datenzeitraum von</Label>
            <Input
              id="anfrage_zeitraum_von"
              type="date"
              value={fields.anfrage_zeitraum_von ?? ''}
              onChange={e => setFields(f => ({ ...f, anfrage_zeitraum_von: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anfrage_zeitraum_bis">Gewünschter Datenzeitraum bis</Label>
            <Input
              id="anfrage_zeitraum_bis"
              type="date"
              value={fields.anfrage_zeitraum_bis ?? ''}
              onChange={e => setFields(f => ({ ...f, anfrage_zeitraum_bis: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="anmerkungen">Weitere Anmerkungen</Label>
            <Textarea
              id="anmerkungen"
              value={fields.anmerkungen ?? ''}
              onChange={e => setFields(f => ({ ...f, anmerkungen: e.target.value }))}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Abbrechen</Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Speichern...' : defaultValues ? 'Speichern' : 'Erstellen'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}