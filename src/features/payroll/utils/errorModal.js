// Shared professional error modal (payroll-lock-patch)
const showErrorModal = (message, title = 'Action not allowed') => {
    const text = String(message || '').replace('\u274C', '').trim();
    if (Array.from(document.querySelectorAll('dialog[data-err-modal]')).some(x => x.dataset.msg === text)) return;
    const d = document.createElement('dialog');
    d.dataset.errModal = '1';
    d.dataset.msg = text;
    d.style.cssText = 'margin:auto;border:0;border-radius:12px;padding:24px;max-width:560px;width:92%;box-shadow:0 20px 50px rgba(0,0,0,.3)';
    const h = document.createElement('h3');
    h.textContent = title;
    h.style.cssText = 'font-size:18px;font-weight:600;color:#dc2626;margin-bottom:8px';
    const p = document.createElement('p');
    p.textContent = text;
    p.style.cssText = 'font-size:14px;color:#374151;margin-bottom:20px;white-space:pre-line;max-height:55vh;overflow:auto';
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'OK';
    b.style.cssText = 'display:block;margin-left:auto;background:#f97316;color:#fff;border-radius:8px;padding:8px 24px';
    b.onclick = () => d.close();
    d.onclose = () => d.remove();
    d.append(h, p, b);
    document.body.appendChild(d);
    d.showModal();
};
export default showErrorModal;