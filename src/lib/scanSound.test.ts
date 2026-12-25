import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
describe('mandatory scan sound', () => {
 it('unlocks audio when opening the scanner and beeps for every capture', async () => {
   const start = vi.fn();
   const stop = vi.fn();
   const resume = vi.fn().mockResolvedValue(undefined);
   let state = 'suspended';
   const context = {
     get state() { return state; }, currentTime: 1, destination: {},
     resume: () => { state = 'running'; return resume(); },
     createOscillator: () => ({frequency: {value: 0}, connect: vi.fn(), disconnect: vi.fn(), start, stop}),
     createGain: () => ({gain: {setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn()}, connect: vi.fn(), disconnect: vi.fn()}),
   };
   vi.stubGlobal('AudioContext', vi.fn(function () { return context; }));
   const {prepareScanSound, playScanSound} = await import('./scanSound');
   prepareScanSound();
   expect(resume).toHaveBeenCalledTimes(1);
   playScanSound(); playScanSound();
   expect(start).toHaveBeenCalledTimes(2);
   expect(stop).toHaveBeenCalledWith(1.12);
 });
 it('does not block scanning on devices without audio support', async () => {
   vi.stubGlobal('AudioContext', undefined);
   const {prepareScanSound, playScanSound} = await import('./scanSound');
   expect(() => { prepareScanSound(); playScanSound(); }).not.toThrow();
 });
});