let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/**
 * Unlocks Web Audio on user interaction so mobile browsers
 * (Android Chrome & iOS Safari) allow real-time order notification chimes.
 */
export function unlockOrderNotificationAudio(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  } catch {
    // ignore audio errors
  }
}

function scheduleMessageChime(ctx: AudioContext): void {
  const now = ctx.currentTime + 0.01;
  const notes = [
    { freq: 783.99, overtone: 1567.98, start: 0, dur: 0.16, gain: 0.28 }, // G5
    { freq: 1046.5, overtone: 2093.0, start: 0.13, dur: 0.3, gain: 0.3 }, // C6
    { freq: 1318.51, overtone: 2637.02, start: 0.25, dur: 0.42, gain: 0.22 }, // E6
  ];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gainNode = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note.freq, now + note.start);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(note.overtone, now + note.start);

    gainNode.gain.setValueAtTime(0.0001, now + note.start);
    gainNode.gain.linearRampToValueAtTime(note.gain, now + note.start + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

    overtoneGain.gain.setValueAtTime(0.0001, now + note.start);
    overtoneGain.gain.linearRampToValueAtTime(note.gain * 0.25, now + note.start + 0.015);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur * 0.85);

    osc.connect(gainNode);
    overtone.connect(overtoneGain);
    gainNode.connect(ctx.destination);
    overtoneGain.connect(ctx.destination);

    osc.start(now + note.start);
    overtone.start(now + note.start);
    osc.stop(now + note.start + note.dur + 0.03);
    overtone.stop(now + note.start + note.dur + 0.03);
  }
}

/**
 * Plays a clear, audible messaging notification chime when a new customer order arrives.
 */
export function playOrderNotificationSound(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 60, 180]);
    }
  } catch {
    // ignore vibration errors
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          scheduleMessageChime(ctx);
        })
        .catch(() => undefined);
      return;
    }

    scheduleMessageChime(ctx);
  } catch {
    // ignore audio playback restrictions gracefully
  }
}
