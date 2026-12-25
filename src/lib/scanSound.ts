// Unlock from the Scan button's user gesture, before camera permission prompts.
let context: AudioContext | undefined;
export function prepareScanSound() {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
  } catch { /* Device audio restrictions must not block barcode capture. */ }
}
export function playScanSound() {
  prepareScanSound();
  if (!context) return;
  const current = context;
  const beep = () => {
    try {
      const oscillator = current.createOscillator();
      const gain = current.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.15, current.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, current.currentTime + 0.12);
      oscillator.connect(gain);
      gain.connect(current.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start();
      oscillator.stop(current.currentTime + 0.12);
    } catch { /* Muted or unsupported devices can still scan. */ }
  };
  if (current.state === 'suspended') void current.resume().then(beep).catch(() => {});
  else beep();
}