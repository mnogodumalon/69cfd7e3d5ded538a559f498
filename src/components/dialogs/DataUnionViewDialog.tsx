import type { DataUnion } from '@/types/app';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';

interface DataUnionViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: DataUnion | null;
  onEdit: (record: DataUnion) => void;
}

export function DataUnionViewDialog({ open, onClose, record, onEdit }: DataUnionViewDialogProps) {
  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Data Union anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Name der Data Union</Label>
            <p className="text-sm">{record.fields.union_name ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Beschreibung der Union</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.union_beschreibung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kategorie</Label>
            <Badge variant="secondary">{record.fields.union_kategorie?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zielregion</Label>
            <Badge variant="secondary">{record.fields.union_zielregion?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gesammelte Datenkategorien</Label>
            <p className="text-sm">{Array.isArray(record.fields.union_datenkategorien) ? record.fields.union_datenkategorien.map((v: any) => v?.label ?? v).join(', ') : '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Mindestanzahl Mitglieder</Label>
            <p className="text-sm">{record.fields.union_mindestmitglieder ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Status der Union</Label>
            <Badge variant="secondary">{record.fields.union_status?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Kontakt-E-Mail der Union</Label>
            <p className="text-sm">{record.fields.union_kontakt_email ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}