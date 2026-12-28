import { useId, useState } from 'react';
import { ScanBarcode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import BarcodeScanner from './BarcodeScanner';
import { prepareScanSound } from '@/lib/scanSound';
export default function BarcodeField({ value, onChange, label = 'Barcode', disabled = false }: { value?: string | null | undefined; onChange: (value: string) => void; label?: string | undefined; disabled?: boolean | undefined }) {
  const [open, setOpen] = useState(false); const id = useId();
  return <div className="space-y-1"><Label htmlFor={id}>{label} (optional)</Label><div className="flex gap-2"><Input id={id} value={value ?? ''} disabled={disabled} maxLength={64} placeholder="Scan or enter barcode" onChange={e => onChange(e.target.value)} /><Button type="button" variant="outline" disabled={disabled} aria-label={`Scan ${label.toLowerCase()}`} onClick={() => { prepareScanSound(); setOpen(true); }}><ScanBarcode className="h-4 w-4 mr-1" />Scan</Button></div><BarcodeScanner open={open} onOpenChange={setOpen} onScan={code => onChange(code)} /></div>;
}
