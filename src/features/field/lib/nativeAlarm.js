import { LocalNotifications } from '@capacitor/local-notifications';
import { registerPlugin, CapacitorHttp } from '@capacitor/core';

// native Android plugin: exact alarm + full-screen intent. Registered once, here only.
export const isNative = () => !!window.Capacitor?.isNativePlatform?.();
export const LunchAlarm = registerPlugin('LunchAlarm');

const UPDATE_URL = 'https://erp.wisecart.ph/app/field-version.json';
// appBuild is the APP_BUILD constant that stays in FieldApp.jsx (release-apk.ps1 edits it there)
export const checkAppUpdate = async (appBuild) => {
    if (!isNative()) return null;
    try {
        const r = await CapacitorHttp.get({ url: UPDATE_URL + '?t=' + Date.now(), headers: { 'Cache-Control': 'no-cache' } });
        const d = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
        let cur = appBuild; try { const v = await LunchAlarm.version(); cur = Number(v.build) || appBuild; } catch { /* old APK */ }
        return d && Number(d.build) > cur ? d : null;
    } catch { return null; }
};
export const cancelLunchAlarm = async () => { if (!isNative()) return; try { await LunchAlarm.cancel(); } catch { /* ignore */ } };
export const stopLunchRing = async () => { if (!isNative()) return; try { await LunchAlarm.stop(); } catch { /* ignore */ } };
export const scheduleLunchAlarm = async (fireAt) => {
    if (!isNative()) return;
    try {
        if (fireAt <= Date.now()) { await LunchAlarm.cancel(); return; }
        let perm = await LocalNotifications.checkPermissions();
        if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
        await LunchAlarm.schedule({ at: fireAt });
        const s = await LunchAlarm.status();
        if (!s.overlay && !localStorage.getItem('lunchAskOverlay')) {
            localStorage.setItem('lunchAskOverlay', '1');
            if (window.confirm('To open this app by itself when your lunch break is almost over, allow "Display over other apps" for this app. Open the setting now?')) await LunchAlarm.openSettings({ type: 'overlay' });
        } else if (!s.fullScreen && !localStorage.getItem('lunchAskFull')) {
            localStorage.setItem('lunchAskFull', '1');
            if (window.confirm('Allow "Full screen notifications" for this app so the lunch alarm can open it on a locked phone. Open the setting now?')) await LunchAlarm.openSettings({ type: 'fullscreen' });
        }
    } catch { /* ignore */ }
};
