// lunch alarm sound (Web Audio, no sound file needed). audioCtx must live in this one module only.
let audioCtx = null;
export const unlockAudio = () => {
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch { /* ignore */ }
};
export const ringAlarm = (rounds = 4) => {
    try {
        unlockAudio();
        if (!audioCtx) return;
        for (let r = 0; r < rounds; r++) {
            for (let b = 0; b < 3; b++) {
                const t0 = audioCtx.currentTime + r * 1.6 + b * 0.3;
                const o = audioCtx.createOscillator();
                const g = audioCtx.createGain();
                o.type = 'square'; o.frequency.value = 880;
                g.gain.setValueAtTime(0.0001, t0);
                g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02);
                g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
                o.connect(g); g.connect(audioCtx.destination);
                o.start(t0); o.stop(t0 + 0.25);
            }
        }
        if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300, 150, 300]);
    } catch { /* ignore */ }
};
