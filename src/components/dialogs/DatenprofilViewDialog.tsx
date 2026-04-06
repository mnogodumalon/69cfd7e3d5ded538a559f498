import type { Datenprofil, DataUnion } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function formatDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

interface DatenprofilViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Datenprofil | null;
  onEdit: (record: Datenprofil) => void;
  data_unionList: DataUnion[];
}

export function DatenprofilViewDialog({ open, onClose, record, onEdit, data_unionList }: DatenprofilViewDialogProps) {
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
          <DialogTitle>Datenprofil anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zugehörige Data Union</Label>
            <p className="text-sm">{getDataUnionDisplayName(record.fields.profil_union)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Aktivitätsfrequenz (pro Woche)</Label>
            <Badge variant="secondary">{record.fields.aktivitaet_frequenz?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Monatliche Ausgaben in diesem Bereich (€)</Label>
            <Badge variant="secondary">{record.fields.ausgaben_monatlich?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Genutzte Geräte</Label>
            <p className="text-sm">{Array.isArray(record.fields.geraete_nutzung) ? record.fields.geraete_nutzung.map((v: any) => v?.label ?? v).join(', ') : '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bevorzugte Marken/Produkte (Kategorien)</Label>
            <p className="text-sm">{Array.isArray(record.fields.bevorzugte_marken) ? record.fields.bevorzugte_marken.map((v: any) => v?.label ?? v).join(', ') : '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kaufbereitschaft für neue Produkte</Label>
            <Badge variant="secondary">{record.fields.kaufbereitschaft?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Anteil Online-Käufe</Label>
            <Badge variant="secondary">{record.fields.online_kauf_anteil?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Datenzeitraum von</Label>
            <p className="text-sm">{formatDate(record.fields.daten_zeitraum_von)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Datenzeitraum bis</Label>
            <p className="text-sm">{formatDate(record.fields.daten_zeitraum_bis)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Weitere relevante Angaben</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.zusatzangaben ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}