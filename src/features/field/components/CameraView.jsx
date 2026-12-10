import React, { useState, useEffect, useRef } from 'react';
import { Camera, CameraOff, RotateCw, X, AlertTriangle } from 'lucide-react';
import { PH } from '../lib/time';
import { camError, getPos } from '../lib/errors';
import { Spinner, Btn, Overlay } from './ui';

// ---------------------------------------------------------------- camera
const CameraView = ({ onDone, onCancel }) => {
    const vref = useRef(null);
    const sref = useRef(null);
    const [facing, setFacing] = useState('user');
    const [ready, setReady] = useState(false);
    const [stage, setStage] = useState('');
    const [err, setErr] = useState('');
    const [hint, setHint] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [camOn, setCamOn] = useState(true);

    useEffect(() => {
        let gone = false;
        setReady(false); setErr('');
        if (!camOn) {
            if (sref.current) { sref.current.getTracks().forEach(t => t.stop()); sref.current = null; }
            if (vref.current) vref.current.srcObject = null;
            return undefined;
        }
        (async () => {
            try {
                if (sref.current) sref.current.getTracks().forEach(t => t.stop());
                const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 } }, audio: false });
                if (gone) { s.getTracks().forEach(t => t.stop()); return; }
                sref.current = s;
                vref.current.srcObject = s;
                await vref.current.play().catch(() => { });
                if (!gone) setReady(true);
            } catch (e) { if (!gone) setErr(camError(e)); }
        })();
        return () => { gone = true; if (sref.current) sref.current.getTracks().forEach(t => t.stop()); };
    }, [facing, attempt, camOn]);

    const snap = async () => {
        if (stage || !ready) return;
        setHint('');
        try {
            setStage('Getting your location...');
            const pos = await getPos();
            setStage('Capturing photo...');
            const v = vref.current;
            if (!v || !v.videoWidth) throw new Error('The camera is not ready yet. Wait a moment and try again.');
            const c = document.createElement('canvas');
            c.width = v.videoWidth; c.height = v.videoHeight;
            const g = c.getContext('2d');
            g.drawImage(v, 0, 0);
            const stamp = `${new Date().toLocaleString('en-PH', { timeZone: PH })}  ${pos.latitude.toFixed(6)}, ${pos.longitude.toFixed(6)}`;
            g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, c.height - 48, c.width, 48);
            g.fillStyle = '#fff'; g.font = '24px sans-serif'; g.fillText(stamp, 12, c.height - 16);
            const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
            if (!blob) throw new Error('The photo could not be saved. Try again.');
            onDone({ blob, ...pos, capturedAt: new Date().toISOString() });
        } catch (e) { setStage(''); setHint(e.message || 'The photo could not be captured. Try again.'); }
    };

    return (
        <div className="fixed inset-0 z-50 bg-black flex flex-col">
            <div className="flex-1 relative overflow-hidden">
                <video ref={vref} playsInline muted className="w-full h-full object-cover" />
                {!camOn && (
                    <div className="absolute inset-0 bg-stone-900 flex flex-col items-center justify-center gap-4 p-8 text-center text-white">
                        <CameraOff size={36} className="text-stone-400" />
                        <p className="text-lg font-semibold">Camera is off</p>
                        <Btn onClick={() => setCamOn(true)}><Camera size={20} /> Turn on camera</Btn>
                    </div>
                )}
                {camOn && !ready && !err && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
                        <Spinner size={28} /><span>Starting camera...</span>
                    </div>
                )}
                {err && (
                    <div className="absolute inset-0 bg-stone-900 flex flex-col items-center justify-center gap-4 p-8 text-center text-white">
                        <AlertTriangle size={32} className="text-orange-400" />
                        <p>{err}</p>
                        <Btn onClick={() => setAttempt(a => a + 1)}>Try again</Btn>
                    </div>
                )}
                <div className="absolute top-0 inset-x-0 flex justify-between p-4" style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top))' }}>
                    <button type="button" onClick={onCancel} disabled={!!stage} aria-label="Close" className="p-2.5 bg-black/50 text-white rounded-full"><X size={22} /></button>
                    <button type="button" onClick={() => setCamOn(c => !c)} disabled={!!stage} aria-label={camOn ? 'Turn camera off' : 'Turn camera on'} className={`p-2.5 text-white rounded-full ${camOn ? 'bg-black/50' : 'bg-orange-600'}`}>{camOn ? <Camera size={22} /> : <CameraOff size={22} />}</button>
                    <button type="button" onClick={() => setFacing(f => (f === 'user' ? 'environment' : 'user'))} disabled={!!stage || !camOn} aria-label="Switch camera" className="p-2.5 bg-black/50 text-white rounded-full disabled:opacity-40"><RotateCw size={22} /></button>
                </div>
                {stage && <Overlay text={stage} />}
            </div>
            <div className="bg-black px-6 pt-4 text-center" style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }}>
                <p className={`text-sm mb-3 ${hint ? 'text-orange-300' : 'text-stone-400'}`}>{hint || 'The date, time, and location are added to the photo.'}</p>
                <button type="button" onClick={snap} disabled={!ready || !!stage || !!err} aria-label="Take photo"
                    className="w-20 h-20 rounded-full border-4 border-white inline-flex items-center justify-center disabled:opacity-50">
                    <span className="w-14 h-14 rounded-full bg-orange-500" />
                </button>
            </div>
        </div>
    );
};

export default CameraView;
