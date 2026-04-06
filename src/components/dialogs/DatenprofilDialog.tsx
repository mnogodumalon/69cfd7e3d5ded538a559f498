import { useState, useEffect, useRef, useCallback } from 'react';
import type { Datenprofil, DataUnion } from '@/types/app';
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

interface DatenprofilDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (fields: Datenprofil['fields']) => Promise<void>;
  defaultValues?: Datenprofil['fields'];
  data_unionList: DataUnion[];
  enablePhotoScan?: boolean;
  enablePhotoLocation?: boolean;
}

export function DatenprofilDialog({ open, onClose, onSubmit, defaultValues, data_unionList, enablePhotoScan = true, enablePhotoLocation = true }: DatenprofilDialogProps) {
  const [fields, setFields] = useState<Partial<Datenprofil['fields']>>({});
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
      const clean = cleanFieldsForApi({ ...fields }, 'datenprofil');
      await onSubmit(clean as Datenprofil['fields']);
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
      contextParts.push(`<available-records field="profil_union" entity="Data Union">\n${JSON.stringify(data_unionList.map(r => ({ record_id: r.record_id, ...r.fields })), null, 2)}\n</available-records>`);
      if (usePersonalInfo) {
        try {
          const profile = await getUserProfile();
          contextParts.push(`<user-profile>\nThe following is the logged-in user\'s personal information. Use this to pre-fill relevant fields like name, email, address, company etc. when appropriate:\n${JSON.stringify(profile, null, 2)}\n</user-profile>`);
        } catch (err) {
          console.warn('Failed to fetch user profile:', err);
        }
      }
      const photoContext = contextParts.length ? contextParts.join('\n') : undefined;
      const schema = `{\n  "profil_union": string | null, // Display name from Data Union (see <available-records>)\n  "aktivitaet_frequenz": LookupValue | null, // Aktivitätsfrequenz (pro Woche) (select one key: "taeglich" | "vier_sechs_mal" | "zwei_drei_mal" | "einmal" | "seltener") mapping: taeglich=Täglich, vier_sechs_mal=4–6 Mal, zwei_drei_mal=2–3 Mal, einmal=1 Mal, seltener=Seltener\n  "ausgaben_monatlich": LookupValue | null, // Monatliche Ausgaben in diesem Bereich (€) (select one key: "unter_20" | "zwanzig_fuenfzig" | "fuenfzig_hundert" | "hundert_zweihundert" | "zweihundert_fuenfhundert" | "ueber_fuenfhundert") mapping: unter_20=Unter 20 €, zwanzig_fuenfzig=20–50 €, fuenfzig_hundert=50–100 €, hundert_zweihundert=100–200 €, zweihundert_fuenfhundert=200–500 €, ueber_fuenfhundert=Über 500 €\n  "geraete_nutzung": LookupValue[] | null, // Genutzte Geräte (select one or more keys: "smartphone" | "tablet" | "laptop_pc" | "smartwatch" | "fitness_tracker" | "smart_tv" | "spielkonsole") mapping: smartphone=Smartphone, tablet=Tablet, laptop_pc=Laptop/PC, smartwatch=Smartwatch, fitness_tracker=Fitness-Tracker, smart_tv=Smart-TV, spielkonsole=Spielkonsole\n  "bevorzugte_marken": LookupValue[] | null, // Bevorzugte Marken/Produkte (Kategorien) (select one or more keys: "premium_luxus" | "mittelklasse" | "budget_discount" | "nachhaltig_oeko" | "regionalprodukte" | "eigenmarken") mapping: premium_luxus=Premium-/Luxusmarken, mittelklasse=Mittelklasse-Marken, budget_discount=Budget-/Discountmarken, nachhaltig_oeko=Nachhaltige/Öko-Marken, regionalprodukte=Regionalprodukte, eigenmarken=Eigenmarken (Supermarkt)\n  "kaufbereitschaft": LookupValue | null, // Kaufbereitschaft für neue Produkte (select one key: "early_adopter" | "abwartend" | "konservativ" | "preisgetrieben") mapping: early_adopter=Early Adopter (kaufe sofort), abwartend=Abwartend (kaufe nach Reviews), konservativ=Konservativ (kaufe bewährte Produkte), preisgetrieben=Preisgetrieben (kaufe bei Angeboten)\n  "online_kauf_anteil": LookupValue | null, // Anteil Online-Käufe (select one key: "fast_alles_online" | "ueberwiegend_online" | "gemischt" | "ueberwiegend_stationaer" | "fast_alles_stationaer") mapping: fast_alles_online=Fast alles online, ueberwiegend_online=Überwiegend online, gemischt=Gemischt, ueberwiegend_stationaer=Überwiegend stationär, fast_alles_stationaer=Fast alles stationär\n  "daten_zeitraum_von": string | null, // YYYY-MM-DD\n  "daten_zeitraum_bis": string | null, // YYYY-MM-DD\n  "zusatzangaben": string | null, // Weitere relevante Angaben\n}`;
      const raw = await extractFromPhoto<Record<string, unknown>>(uri, schema, photoContext, DIALOG_INTENT);
      setFields(prev => {
        const merged = { ...prev } as Record<string, unknown>;
        function matchName(name: string, candidates: string[]): boolean {
          const n = name.toLowerCase().trim();
          return candidates.some(c => c.toLowerCase().includes(n) || n.includes(c.toLowerCase()));
        }
        const applookupKeys = new Set<string>(["profil_union"]);
        for (const [k, v] of Object.entries(raw)) {
          if (applookupKeys.has(k)) continue;
          if (v != null) merged[k] = v;
        }
        const profil_unionName = raw['profil_union'] as string | null;
        if (profil_unionName) {
          const profil_unionMatch = data_unionList.find(r => matchName(profil_unionName!, [String(r.fields.union_name ?? '')]));
          if (profil_unionMatch) merged['profil_union'] = createRecordUrl(APP_IDS.DATA_UNION, profil_unionMatch.record_id);
        }
        return merged as Partial<Datenprofil['fields']>;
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

  const DIALOG_INTENT = defaultValues ? 'Datenprofil bearbeiten' : 'Datenprofil hinzufügen';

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
            <Label htmlFor="profil_union">Zugehörige Data Union</Label>
            <Select
              value={extractRecordId(fields.profil_union) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, profil_union: v === 'none' ? undefined : createRecordUrl(APP_IDS.DATA_UNION, v) }))}
            >
              <SelectTrigger id="profil_union"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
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
            <Label htmlFor="aktivitaet_frequenz">Aktivitätsfrequenz (pro Woche)</Label>
            <Select
              value={lookupKey(fields.aktivitaet_frequenz) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, aktivitaet_frequenz: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="aktivitaet_frequenz"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="taeglich">Täglich</SelectItem>
                <SelectItem value="vier_sechs_mal">4–6 Mal</SelectItem>
                <SelectItem value="zwei_drei_mal">2–3 Mal</SelectItem>
                <SelectItem value="einmal">1 Mal</SelectItem>
                <SelectItem value="seltener">Seltener</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ausgaben_monatlich">Monatliche Ausgaben in diesem Bereich (€)</Label>
            <Select
              value={lookupKey(fields.ausgaben_monatlich) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, ausgaben_monatlich: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="ausgaben_monatlich"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="unter_20">Unter 20 €</SelectItem>
                <SelectItem value="zwanzig_fuenfzig">20–50 €</SelectItem>
                <SelectItem value="fuenfzig_hundert">50–100 €</SelectItem>
                <SelectItem value="hundert_zweihundert">100–200 €</SelectItem>
                <SelectItem value="zweihundert_fuenfhundert">200–500 €</SelectItem>
                <SelectItem value="ueber_fuenfhundert">Über 500 €</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="geraete_nutzung">Genutzte Geräte</Label>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="geraete_nutzung_smartphone"
                  checked={lookupKeys(fields.geraete_nutzung).includes('smartphone')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.geraete_nutzung);
                      const next = checked ? [...current, 'smartphone'] : current.filter(k => k !== 'smartphone');
                      return { ...f, geraete_nutzung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="geraete_nutzung_smartphone" className="font-normal">Smartphone</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="geraete_nutzung_tablet"
                  checked={lookupKeys(fields.geraete_nutzung).includes('tablet')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.geraete_nutzung);
                      const next = checked ? [...current, 'tablet'] : current.filter(k => k !== 'tablet');
                      return { ...f, geraete_nutzung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="geraete_nutzung_tablet" className="font-normal">Tablet</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="geraete_nutzung_laptop_pc"
                  checked={lookupKeys(fields.geraete_nutzung).includes('laptop_pc')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.geraete_nutzung);
                      const next = checked ? [...current, 'laptop_pc'] : current.filter(k => k !== 'laptop_pc');
                      return { ...f, geraete_nutzung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="geraete_nutzung_laptop_pc" className="font-normal">Laptop/PC</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="geraete_nutzung_smartwatch"
                  checked={lookupKeys(fields.geraete_nutzung).includes('smartwatch')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.geraete_nutzung);
                      const next = checked ? [...current, 'smartwatch'] : current.filter(k => k !== 'smartwatch');
                      return { ...f, geraete_nutzung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="geraete_nutzung_smartwatch" className="font-normal">Smartwatch</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="geraete_nutzung_fitness_tracker"
                  checked={lookupKeys(fields.geraete_nutzung).includes('fitness_tracker')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.geraete_nutzung);
                      const next = checked ? [...current, 'fitness_tracker'] : current.filter(k => k !== 'fitness_tracker');
                      return { ...f, geraete_nutzung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="geraete_nutzung_fitness_tracker" className="font-normal">Fitness-Tracker</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="geraete_nutzung_smart_tv"
                  checked={lookupKeys(fields.geraete_nutzung).includes('smart_tv')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.geraete_nutzung);
                      const next = checked ? [...current, 'smart_tv'] : current.filter(k => k !== 'smart_tv');
                      return { ...f, geraete_nutzung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="geraete_nutzung_smart_tv" className="font-normal">Smart-TV</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="geraete_nutzung_spielkonsole"
                  checked={lookupKeys(fields.geraete_nutzung).includes('spielkonsole')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.geraete_nutzung);
                      const next = checked ? [...current, 'spielkonsole'] : current.filter(k => k !== 'spielkonsole');
                      return { ...f, geraete_nutzung: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="geraete_nutzung_spielkonsole" className="font-normal">Spielkonsole</Label>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bevorzugte_marken">Bevorzugte Marken/Produkte (Kategorien)</Label>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="bevorzugte_marken_premium_luxus"
                  checked={lookupKeys(fields.bevorzugte_marken).includes('premium_luxus')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.bevorzugte_marken);
                      const next = checked ? [...current, 'premium_luxus'] : current.filter(k => k !== 'premium_luxus');
                      return { ...f, bevorzugte_marken: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="bevorzugte_marken_premium_luxus" className="font-normal">Premium-/Luxusmarken</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="bevorzugte_marken_mittelklasse"
                  checked={lookupKeys(fields.bevorzugte_marken).includes('mittelklasse')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.bevorzugte_marken);
                      const next = checked ? [...current, 'mittelklasse'] : current.filter(k => k !== 'mittelklasse');
                      return { ...f, bevorzugte_marken: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="bevorzugte_marken_mittelklasse" className="font-normal">Mittelklasse-Marken</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="bevorzugte_marken_budget_discount"
                  checked={lookupKeys(fields.bevorzugte_marken).includes('budget_discount')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.bevorzugte_marken);
                      const next = checked ? [...current, 'budget_discount'] : current.filter(k => k !== 'budget_discount');
                      return { ...f, bevorzugte_marken: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="bevorzugte_marken_budget_discount" className="font-normal">Budget-/Discountmarken</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="bevorzugte_marken_nachhaltig_oeko"
                  checked={lookupKeys(fields.bevorzugte_marken).includes('nachhaltig_oeko')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.bevorzugte_marken);
                      const next = checked ? [...current, 'nachhaltig_oeko'] : current.filter(k => k !== 'nachhaltig_oeko');
                      return { ...f, bevorzugte_marken: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="bevorzugte_marken_nachhaltig_oeko" className="font-normal">Nachhaltige/Öko-Marken</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="bevorzugte_marken_regionalprodukte"
                  checked={lookupKeys(fields.bevorzugte_marken).includes('regionalprodukte')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.bevorzugte_marken);
                      const next = checked ? [...current, 'regionalprodukte'] : current.filter(k => k !== 'regionalprodukte');
                      return { ...f, bevorzugte_marken: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="bevorzugte_marken_regionalprodukte" className="font-normal">Regionalprodukte</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="bevorzugte_marken_eigenmarken"
                  checked={lookupKeys(fields.bevorzugte_marken).includes('eigenmarken')}
                  onCheckedChange={(checked) => {
                    setFields(f => {
                      const current = lookupKeys(f.bevorzugte_marken);
                      const next = checked ? [...current, 'eigenmarken'] : current.filter(k => k !== 'eigenmarken');
                      return { ...f, bevorzugte_marken: next.length ? next as any : undefined };
                    });
                  }}
                />
                <Label htmlFor="bevorzugte_marken_eigenmarken" className="font-normal">Eigenmarken (Supermarkt)</Label>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="kaufbereitschaft">Kaufbereitschaft für neue Produkte</Label>
            <Select
              value={lookupKey(fields.kaufbereitschaft) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, kaufbereitschaft: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="kaufbereitschaft"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="early_adopter">Early Adopter (kaufe sofort)</SelectItem>
                <SelectItem value="abwartend">Abwartend (kaufe nach Reviews)</SelectItem>
                <SelectItem value="konservativ">Konservativ (kaufe bewährte Produkte)</SelectItem>
                <SelectItem value="preisgetrieben">Preisgetrieben (kaufe bei Angeboten)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="online_kauf_anteil">Anteil Online-Käufe</Label>
            <Select
              value={lookupKey(fields.online_kauf_anteil) ?? 'none'}
              onValueChange={v => setFields(f => ({ ...f, online_kauf_anteil: v === 'none' ? undefined : v as any }))}
            >
              <SelectTrigger id="online_kauf_anteil"><SelectValue placeholder="Auswählen..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                <SelectItem value="fast_alles_online">Fast alles online</SelectItem>
                <SelectItem value="ueberwiegend_online">Überwiegend online</SelectItem>
                <SelectItem value="gemischt">Gemischt</SelectItem>
                <SelectItem value="ueberwiegend_stationaer">Überwiegend stationär</SelectItem>
                <SelectItem value="fast_alles_stationaer">Fast alles stationär</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="daten_zeitraum_von">Datenzeitraum von</Label>
            <Input
              id="daten_zeitraum_von"
              type="date"
              value={fields.daten_zeitraum_von ?? ''}
              onChange={e => setFields(f => ({ ...f, daten_zeitraum_von: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="daten_zeitraum_bis">Datenzeitraum bis</Label>
            <Input
              id="daten_zeitraum_bis"
              type="date"
              value={fields.daten_zeitraum_bis ?? ''}
              onChange={e => setFields(f => ({ ...f, daten_zeitraum_bis: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="zusatzangaben">Weitere relevante Angaben</Label>
            <Textarea
              id="zusatzangaben"
              value={fields.zusatzangaben ?? ''}
              onChange={e => setFields(f => ({ ...f, zusatzangaben: e.target.value }))}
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