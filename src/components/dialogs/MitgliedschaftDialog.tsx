import { useState, useEffect, useRef, useCallback } from 'react';
import type { Mitgliedschaft, DataUnion } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId, createRecordUrl, cleanFieldsForApi, getUserProfile } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { IconCamera, IconCircleCheck, IconFileText, IconLoader2, IconPhotoPlus, IconSparkles, IconUpload, IconX } from '@tabler/icons-react';
import { fileToDataUri, extractFromPhoto, extractPhotoMeta, reverseGeocode } from '@/lib/ai';
import { lookupKey, lookupKeys } from '@/lib/formatters';

interface MitgliedschaftDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (fields: Mitgliedschaft['fields']) => Promise<void>;
  defaultValues?: Mitgliedschaft['fields'];
  data_unionList: DataUnion[];
  enablePhotoScan?: boolean;
  enablePhotoLocation?: boolean;
}

export function MitgliedschaftDialog({ open, onClose, onSubmit, defaultValues, data_unionList, enablePhotoScan = true, enablePhotoLocation = true }: MitgliedschaftDialogProps) {
  const [fields, setFields] = useState<Partial<Mitgliedschaft['fields']>>({});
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
      const clean = cleanFieldsForApi({ ...fields }, 'mitgliedschaft');
      await onSubmit(clean as Mitgliedschaft['fields']);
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
      contextParts.push(`<available-records field="union_auswahl" entity="Data Union">\n${JSON.stringify(data_unionList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      if (usePersonalInfo) {
        try {
          const profile = await getUserProfile();
          contextParts.push(`<user-profile>\nThe following is the logged-in user\'s personal information. Use this to pre-fill relevant fields like name, email, address, company etc. when appropriate:\n${JSON.stringify(profile, null, 2)}\n</user-profile>`);
        } catch (err) {
          console.warn('Failed to fetch user profile:', err);
        }
      }
      const photoContext = contextParts.length ? contextParts.join('\n') : undefined;
      const schema = `{\n  "mitglied_vorname": string | null, // Vorname\n  "mitglied_nachname": string | null, // Nachname\n  "mitglied_email": string | null, // E-Mail-Adresse\n  "mitglied_geburtsjahr": number | null, // Geburtsjahr\n  "mitglied_geschlecht": LookupValue | null, // Geschlecht (select one key: "maennlich" | "weiblich" | "divers" | "keine_angabe") mapping: maennlich=Männlich, weiblich=Weiblich, divers=Divers, keine_angabe=Keine Angabe\n  "mitglied_bundesland": LookupValue | null, // Wohnregion (Bundesland) (select one key: "bayern" | "baden_wuerttemberg" | "berlin" | "brandenburg" | "bremen" | "hamburg" | "hessen" | "mecklenburg_vorpommern" | "niedersachsen" | "nordrhein_westfalen" | "rheinland_pfalz" | "saarland" | "sachsen" | "sachsen_anhalt" | "schleswig_holstein" | "thueringen") mapping: bayern=Bayern, baden_wuerttemberg=Baden-Württemberg, berlin=Berlin, brandenburg=Brandenburg, bremen=Bremen, hamburg=Hamburg, hessen=Hessen, mecklenburg_vorpommern=Mecklenburg-Vorpommern, niedersachsen=Niedersachsen, nordrhein_westfalen=Nordrhein-Westfalen, rheinland_pfalz=Rheinland-Pfalz, saarland=Saarland, sachsen=Sachsen, sachsen_anhalt=Sachsen-Anhalt, schleswig_holstein=Schleswig-Holstein, thueringen=Thüringen\n  "mitglied_berufsfeld": LookupValue | null, // Berufsfeld (select one key: "it_technologie" | "gesundheit_medizin" | "bildung_wissenschaft" | "handel_vertrieb" | "handwerk_produktion" | "finanzen_versicherungen" | "marketing_medien" | "oeffentlicher_dienst" | "selbststaendig" | "student" | "rentner" | "sonstiges") mapping: it_technologie=IT & Technologie, gesundheit_medizin=Gesundheit & Medizin, bildung_wissenschaft=Bildung & Wissenschaft, handel_vertrieb=Handel & Vertrieb, handwerk_produktion=Handwerk & Produktion, finanzen_versicherungen=Finanzen & Versicherungen, marketing_medien=Marketing & Medien, oeffentlicher_dienst=Öffentlicher Dienst, selbststaendig=Selbstständig, student=Student/in, rentner=Rentner/in, sonstiges=Sonstiges\n  "mitglied_interessen": LookupValue[] | null, // Interessen (select one or more keys: "sport_outdoor" | "technologie_gadgets" | "reisen" | "kochen_ernaehrung" | "mode_beauty" | "musik_kultur" | "nachhaltigkeit_umwelt" | "finanzen_investitionen" | "familie_kinder" | "gaming") mapping: sport_outdoor=Sport & Outdoor, technologie_gadgets=Technologie & Gadgets, reisen=Reisen, kochen_ernaehrung=Kochen & Ernährung, mode_beauty=Mode & Beauty, musik_kultur=Musik & Kultur, nachhaltigkeit_umwelt=Nachhaltigkeit & Umwelt, finanzen_investitionen=Finanzen & Investitionen, familie_kinder=Familie & Kinder, gaming=Gaming\n  "union_auswahl": string | null, // Display name from Data Union (see <available-records>)\n  "einverstaendnis_daten": boolean | null, // Ich stimme zu, dass meine anonymisierten Daten als Teil der Data Union kollektiv verkauft werden dürfen.\n  "einverstaendnis_datenschutz": boolean | null, // Ich habe die Datenschutzerklärung gelesen und stimme ihr zu.\n}`;
      const raw = await extractFromPhoto<Record<string, unknown>>(uri, schema, photoContext, DIALOG_INTENT);
      setFields(prev => {
        const merged = { ...prev } as Record<string, unknown>;
        function matchName(name: string, candidates: string[]): boolean {
          const n = name.toLowerCase().trim();
          return candidates.some(c => c.toLowerCase().includes(n) || n.includes(c.toLowerCase()));
        }
        const applookupKeys = new Set<string>(["union_auswahl"]);
        for (const [k, v] of Object.entries(raw)) {
          if (applookupKeys.has(k)) continue;
          if (v != null) merged[k] = v;
        }
        const union_auswahlName = raw['union_auswahl'] as string | null;
        if (union_auswahlName) {
          const union_auswahlMatch = data_unionList.find(r => matchName(union_auswahlName!, [String(r.fields.union_name ?? '')]));
          if (union_auswahlMatch) merged['union_auswahl'] = createRecordUrl(APP_IDS.DATA_UNION, union_auswahlMatch.record_id);
        }
        return merged as Partial<Mitgliedschaft['fields']>;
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

  const DIALOG_INTENT = defaultValues ? 'Mitgliedschaft bearbeiten' : 'Mitgliedschaft hinzufügen';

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
            <Label htmlFor="mitglied_vorname">Vorname</Label>
            <Input
              id="mitglied_vorname"
              value={fields.mitglied_vorname ?? ''}
              onChange={e => setFields(f => ({ ...f, mitglied_vorname: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mitglied_nachname">Nachname</Label>
            <Input
              id="mitglied_nachname"
              value={fields.mitglied_nachname ?? ''}
              onChange={e => setFields(f => ({ ...f, mitglied_nachname: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mitglied_email">E-Mail-Adresse</Label>
            <Input
              id="mitglied_email"
              type="email"
              value={fields.mitglied_email ?? ''}
              onChange={e => setFields(f => ({ ...f, mitglied_email: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mitglied_geburtsjahr">Geburtsjahr</Label>
            <Input
              id="mitglied_geburtsjahr"
              type="number"
              value={fields.mitglied_geburtsjahr ?? ''}
              onChange={e => setFields(f => ({ ...f, mitglied_geburtsjahr: e.target.value ? Number(e.target.value) : undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mitglied_geschlecht">Geschlecht</Label>
            <Select
              value={lookupKey(fields.mitglied_geschlecht) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, mitglied_geschlecht: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="mitglied_geschlecht"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="maennlich">Männlich</SelectItem>
                <SelectItem value="weiblich">Weiblich</SelectItem>
                <SelectItem value="divers">Divers</SelectItem>
                <SelectItem value="keine_angabe">Keine Angabe</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mitglied_bundesland">Wohnregion (Bundesland)</Label>
            <Select
              value={lookupKey(fields.mitglied_bundesland) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, mitglied_bundesland: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="mitglied_bundesland"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="bayern">Bayern</SelectItem>
                <SelectItem value="baden_wuerttemberg">Baden-Württemberg</SelectItem>
                <SelectItem value="berlin">Berlin</SelectItem>
                <SelectItem value="brandenburg">Brandenburg</SelectItem>
                <SelectItem value="bremen">Bremen</SelectItem>
                <SelectItem value="hamburg">Hamburg</SelectItem>
                <SelectItem value="hessen">Hessen</SelectItem>
                <SelectItem value="mecklenburg_vorpommern">Mecklenburg-Vorpommern</SelectItem>
                <SelectItem value="niedersachsen">Niedersachsen</SelectItem>
                <SelectItem value="nordrhein_westfalen">Nordrhein-Westfalen</SelectItem>
                <SelectItem value="rheinland_pfalz">Rheinland-Pfalz</SelectItem>
                <SelectItem value="saarland">Saarland</SelectItem>
                <SelectItem value="sachsen">Sachsen</SelectItem>
                <SelectItem value="sachsen_anhalt">Sachsen-Anhalt</SelectItem>
                <SelectItem value="schleswig_holstein">Schleswig-Holstein</SelectItem>
                <SelectItem value="thueringen">Thüringen</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mitglied_berufsfeld">Berufsfeld</Label>
            <Select
              value={lookupKey(fields.mitglied_berufsfeld) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, mitglied_berufsfeld: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="mitglied_berufsfeld"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="it_technologie">IT & Technologie</SelectItem>
                <SelectItem value="gesundheit_medizin">Gesundheit & Medizin</SelectItem>
                <SelectItem value="bildung_wissenschaft">Bildung & Wissenschaft</SelectItem>
                <SelectItem value="handel_vertrieb">Handel & Vertrieb</SelectItem>
                <SelectItem value="handwerk_produktion">Handwerk & Produktion</SelectItem>
                <SelectItem value="finanzen_versicherungen">Finanzen & Versicherungen</SelectItem>
                <SelectItem value="marketing_medien">Marketing & Medien</SelectItem>
                <SelectItem value="oeffentlicher_dienst">Öffentlicher Dienst</SelectItem>
                <SelectItem value="selbststaendig">Selbstständig</SelectItem>
                <SelectItem value="student">Student/in</SelectItem>
                <SelectItem value="rentner">Rentner/in</SelectItem>
                <SelectItem value="sonstiges">Sonstiges</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mitglied_interessen">Interessen</Label>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_sport_outdoor"
                  checked={lookupKeys(fields.mitglied_interessen).includes('sport_outdoor')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'sport_outdoor'] : current.filter(k => k !== 'sport_outdoor');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_sport_outdoor" className="font-normal">Sport & Outdoor</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_technologie_gadgets"
                  checked={lookupKeys(fields.mitglied_interessen).includes('technologie_gadgets')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'technologie_gadgets'] : current.filter(k => k !== 'technologie_gadgets');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_technologie_gadgets" className="font-normal">Technologie & Gadgets</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_reisen"
                  checked={lookupKeys(fields.mitglied_interessen).includes('reisen')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'reisen'] : current.filter(k => k !== 'reisen');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_reisen" className="font-normal">Reisen</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_kochen_ernaehrung"
                  checked={lookupKeys(fields.mitglied_interessen).includes('kochen_ernaehrung')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'kochen_ernaehrung'] : current.filter(k => k !== 'kochen_ernaehrung');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_kochen_ernaehrung" className="font-normal">Kochen & Ernährung</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_mode_beauty"
                  checked={lookupKeys(fields.mitglied_interessen).includes('mode_beauty')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'mode_beauty'] : current.filter(k => k !== 'mode_beauty');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_mode_beauty" className="font-normal">Mode & Beauty</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_musik_kultur"
                  checked={lookupKeys(fields.mitglied_interessen).includes('musik_kultur')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'musik_kultur'] : current.filter(k => k !== 'musik_kultur');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_musik_kultur" className="font-normal">Musik & Kultur</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_nachhaltigkeit_umwelt"
                  checked={lookupKeys(fields.mitglied_interessen).includes('nachhaltigkeit_umwelt')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'nachhaltigkeit_umwelt'] : current.filter(k => k !== 'nachhaltigkeit_umwelt');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_nachhaltigkeit_umwelt" className="font-normal">Nachhaltigkeit & Umwelt</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_finanzen_investitionen"
                  checked={lookupKeys(fields.mitglied_interessen).includes('finanzen_investitionen')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'finanzen_investitionen'] : current.filter(k => k !== 'finanzen_investitionen');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_finanzen_investitionen" className="font-normal">Finanzen & Investitionen</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_familie_kinder"
                  checked={lookupKeys(fields.mitglied_interessen).includes('familie_kinder')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'familie_kinder'] : current.filter(k => k !== 'familie_kinder');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_familie_kinder" className="font-normal">Familie & Kinder</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mitglied_interessen_gaming"
                  checked={lookupKeys(fields.mitglied_interessen).includes('gaming')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.mitglied_interessen);
                      const next = checked ? [...current, 'gaming'] : current.filter(k => k !== 'gaming');
                      return { ...f, mitglied_interessen: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="mitglied_interessen_gaming" className="font-normal">Gaming</Label>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="union_auswahl">Data Union beitreten</Label>
            <Select
              value={extractRecordId(fields.union_auswahl) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, union_auswahl: v === 'none' ? undefined : createRecordUrl(APP_IDS.DATA_UNION, v) }))}
            >
              <SelectTrigger id="union_auswahl"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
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
            <Label htmlFor="einverstaendnis_daten">Ich stimme zu, dass meine anonymisierten Daten als Teil der Data Union kollektiv verkauft werden dürfen.</Label>
            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="einverstaendnis_daten"
                checked={!!fields.einverstaendnis_daten}
                onCheckedChange={(v) => setFields(f => ({ ...f, einverstaendnis_daten: !!v }))}
              />
              <Label htmlFor="einverstaendnis_daten" className="font-normal">Ich stimme zu, dass meine anonymisierten Daten als Teil der Data Union kollektiv verkauft werden dürfen.</Label>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="einverstaendnis_datenschutz">Ich habe die Datenschutzerklärung gelesen und stimme ihr zu.</Label>
            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="einverstaendnis_datenschutz"
                checked={!!fields.einverstaendnis_datenschutz}
                onCheckedChange={(v) => setFields(f => ({ ...f, einverstaendnis_datenschutz: !!v }))}
              />
              <Label htmlFor="einverstaendnis_datenschutz" className="font-normal">Ich habe die Datenschutzerklärung gelesen und stimme ihr zu.</Label>
            </div>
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