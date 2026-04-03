import type { Mitgliedschaft, DataUnion } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';

interface MitgliedschaftViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Mitgliedschaft | null;
  onEdit: (record: Mitgliedschaft) => void;
  data_unionList: DataUnion[];
}

export function MitgliedschaftViewDialog({ open, onClose, record, onEdit, data_unionList }: MitgliedschaftViewDialogProps) {
  function getDataUnionDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return data_unionList.find(r => r.record_id === id)?.fields.union_name ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mitgliedschaft anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Vorname</Label>
            <p className="text-sm">{record.fields.mitglied_vorname ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Nachname</Label>
            <p className="text-sm">{record.fields.mitglied_nachname ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">E-Mail-Adresse</Label>
            <p className="text-sm">{record.fields.mitglied_email ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Geburtsjahr</Label>
            <p className="text-sm">{record.fields.mitglied_geburtsjahr ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Geschlecht</Label>
            <Badge variant="secondary">{record.fields.mitglied_geschlecht?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Wohnregion (Bundesland)</Label>
            <Badge variant="secondary">{record.fields.mitglied_bundesland?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Berufsfeld</Label>
            <Badge variant="secondary">{record.fields.mitglied_berufsfeld?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Interessen</Label>
            <p className="text-sm">{Array.isArray(record.fields.mitglied_interessen) ? record.fields.mitglied_interessen.map((v: any) => v?.label ?? v).join(', ') : '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Data Union beitreten</Label>
            <p className="text-sm">{getDataUnionDisplayName(record.fields.union_auswahl)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ich stimme zu, dass meine anonymisierten Daten als Teil der Data Union kollektiv verkauft werden dürfen.</Label>
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
              record.fields.einverstaendnis_daten ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
            }`}>
              {record.fields.einverstaendnis_daten ? 'Ja' : 'Nein'}
            </span>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ich habe die Datenschutzerklärung gelesen und stimme ihr zu.</Label>
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
              record.fields.einverstaendnis_datenschutz ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
            }`}>
              {record.fields.einverstaendnis_datenschutz ? 'Ja' : 'Nein'}
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}