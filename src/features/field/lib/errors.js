export const UNLINKED = /not linked to an employee/i;
const TRANSIENT = [408, 429, 502, 503, 504];
export const transient = (r) => !!r.network || TRANSIENT.includes(r.status);
export const dead = (i) => !!i.rejected || (i.tries || 0) >= 5;
export const explain = (r) => {
    if (r.network) return 'No internet connection.';
    if (r.status === 401) return 'Your session expired. Please log in again.';
    if (r.status === 413) return 'The photo is too large. Retake it and try again.';
    if (r.status >= 500) return 'The server had a problem. Try again in a moment.';
    return r.error || 'Something went wrong. Try again.';
};
export const camError = (e) => {
    const n = e && e.name;
    if (n === 'NotAllowedError') return 'Camera permission is off. Allow Camera for this app in your phone settings, then try again.';
    if (n === 'NotFoundError') return 'No camera was found on this phone.';
    if (n === 'NotReadableError') return 'The camera is being used by another app. Close it and try again.';
    return 'The camera could not start. Try again, or close and reopen the app.';
};
export const getPos = () => new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Location is not supported on this phone.'));
    navigator.geolocation.getCurrentPosition(
        p => res({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy }),
        (e) => rej(new Error(e.code === 1
            ? 'Location permission is off. Allow Location for this app in your phone settings.'
            : e.code === 3 ? 'Finding your location took too long. Move to an open area and try again.'
                : 'Turn on your phone location (GPS) and try again.')),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
});
