import { quietRequest } from '../../../services/api';

export const LABEL = { in: 'Time in', out: 'Time out', lunch: 'Lunch break' };

export const sendItem = (item) => {
    if (item.type === 'lunch') return quietRequest('/dtr/my/lunch', { method: 'POST', json: { capturedAt: item.capturedAt } });
    const fd = new FormData();
    if (item.type === 'in') {
        ['clientId', 'capturedAt', 'latitude', 'longitude', 'accuracy', 'place', 'purpose', 'validatedBy']
            .forEach(k => item[k] != null && fd.append(k, item[k]));
        fd.append('photo', item.photo, 'photo.jpg');
        return quietRequest('/dtr/my/time-in', { method: 'POST', formData: fd });
    }
    fd.append('capturedAt', item.capturedAt);
    if (item.validatedBy) fd.append('validatedBy', item.validatedBy);
    if (item.latitude != null) { fd.append('latitude', item.latitude); fd.append('longitude', item.longitude); }
    fd.append('signature', item.signature, 'signature.png');
    return quietRequest(`/dtr/my/visits/${item.clientId}/time-out`, { method: 'POST', formData: fd });
};
