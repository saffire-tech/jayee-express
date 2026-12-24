import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createScanGuard } from '@/lib/barcode';

interface Props { open: boolean; onOpenChange: (open: boolean) => void; onScan: (code: string) => string | void; continuous?: boolean; }
export default function BarcodeScanner({ open, onOpenChange, onScan, continuous = false }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onScan); callback.current = onScan;
  const [message, setMessage] = useState('Point the camera at a barcode.');
  const [error, setError] = useState(''); const [manual, setManual] = useState('');
  const guard = useRef(createScanGuard());
  const audio = useRef<AudioContext | null>(null);
  const accepted = (code: string) => {
    const result = callback.current(code);
    setMessage(result || `Scanned: ${code}`);
    if (typeof result === 'string' && result.startsWith('Added:')) {
      navigator.vibrate?.(60);
      if (audio.current) { const osc = audio.current.createOscillator(); const gain = audio.current.createGain(); gain.gain.value = .06; osc.connect(gain); gain.connect(audio.current.destination); osc.frequency.value = 880; osc.start(); osc.stop(audio.current.currentTime + .08); }
    }
    if (!continuous) onOpenChange(false);
  };
  const acceptRef = useRef(accepted); acceptRef.current = accepted;
  useEffect(() => {
    if (!open) return;
    let cancelled = false; let stream: MediaStream | undefined; let timer: ReturnType<typeof setTimeout>;
    guard.current = createScanGuard(); setError(''); setMessage('Point the camera at a barcode.');
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera is unavailable. Open the secure published app, or enter the barcode below.');
        const { BarcodeDetector } = await import('barcode-detector/ponyfill');
        const native = (window as unknown as { BarcodeDetector?: typeof BarcodeDetector }).BarcodeDetector;
        const wanted = ['ean_13','ean_8','upc_a','upc_e','code_128','code_39','qr_code'] as const;
        let Detector = BarcodeDetector;
        if (native) { const supported = await native.getSupportedFormats(); if (wanted.every(f => supported.includes(f))) Detector = native; }
        const detector = new Detector({ formats: [...wanted] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        video.current!.srcObject = stream; await video.current!.play();
        async function tick() {
          if (cancelled) return;
          try {
            if (video.current && video.current.readyState >= 2) {
              const codes = await detector.detect(video.current);
              if (!cancelled && codes[0]?.rawValue && guard.current(codes[0].rawValue, performance.now())) acceptRef.current(codes[0].rawValue);
            }
          } catch { /* Retry a frame, never leak camera images. */ }
          if (!cancelled) timer = setTimeout(tick, 200);
        }
        void tick();
      } catch (e) {
        if (!cancelled) setError(e instanceof Error && e.message.startsWith('Camera is') ? e.message : 'Camera could not open. Allow camera access in your browser settings, or enter the barcode below.');
      }
    }
    void start();
    return () => { cancelled = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); if (video.current) video.current.srcObject = null; audio.current?.close(); audio.current = null; };
  }, [open]);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-md">
    <DialogHeader><DialogTitle>Scan barcode</DialogTitle><DialogDescription>{continuous ? 'Scan items to add them to your sale. Scan again to increase quantity.' : 'Scan the barcode printed on this item.'}</DialogDescription></DialogHeader>
    <div className="relative overflow-hidden rounded-lg bg-black aspect-[4/3]"><video ref={video} autoPlay muted playsInline className="h-full w-full object-cover" /><div className="absolute inset-8 border-2 border-white/70 rounded pointer-events-none" /></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p role="status" className="text-sm font-medium">{message}</p>
    {continuous && <Button variant="outline" type="button" onClick={() => { audio.current ??= new AudioContext(); void audio.current.resume(); setMessage('Sound enabled. Point the camera at a barcode.'); }}>Enable scan sound</Button>}
    <div className="flex gap-2"><Input aria-label="Enter barcode manually" placeholder="Enter barcode manually" value={manual} maxLength={64} onChange={e => setManual(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (manual.trim()) { accepted(manual.trim()); setManual(''); } } }} /><Button type="button" disabled={!manual.trim()} onClick={() => { accepted(manual.trim()); setManual(''); }}>Use code</Button></div>
    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Done scanning</Button>
  </DialogContent></Dialog>;
}
