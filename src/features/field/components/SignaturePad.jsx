import React, { useRef } from 'react';

// ---------------------------------------------------------------- signature pad
const SignaturePad = ({ onChange }) => {
    const ref = useRef(null);
    const drawing = useRef(false);
    const dirty = useRef(false);
    const pos = (e) => {
        const r = ref.current.getBoundingClientRect();
        return [(e.clientX - r.left) * ref.current.width / r.width, (e.clientY - r.top) * ref.current.height / r.height];
    };
    const down = (e) => {
        drawing.current = true;
        const g = ref.current.getContext('2d');
        g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = '#1c1917';
        g.beginPath(); g.moveTo(...pos(e));
        ref.current.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
        if (!drawing.current) return;
        const g = ref.current.getContext('2d');
        g.lineTo(...pos(e)); g.stroke(); dirty.current = true;
    };
    const up = () => {
        if (!drawing.current) return;
        drawing.current = false;
        if (dirty.current) ref.current.toBlob(b => onChange(b), 'image/png');
    };
    const clear = () => {
        const c = ref.current;
        c.getContext('2d').clearRect(0, 0, c.width, c.height);
        dirty.current = false; onChange(null);
    };
    return (
        <div>
            <canvas ref={ref} width={700} height={280} style={{ touchAction: 'none' }}
                className="w-full bg-white border-2 border-dashed border-orange-300 rounded-2xl"
                onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} />
            <button type="button" onClick={clear} className="mt-2 text-sm font-medium text-orange-700">Clear signature</button>
        </div>
    );
};

export default SignaturePad;
