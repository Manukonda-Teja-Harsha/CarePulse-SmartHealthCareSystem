export function openConsultationWindow(appointmentId, role = 'patient') {
  const path = `/consultation/${appointmentId}?role=${role}`;
  const url = `${window.location.origin}${path}`;

  const screenW = window.screen?.availWidth || 1366;
  const screenH = window.screen?.availHeight || 768;
  const winW = Math.min(660, Math.floor((screenW - 60) / 2));
  const winH = Math.min(560, Math.max(460, screenH - 120));
  const left = role === 'doctor' ? 20 : Math.min(screenW - winW - 20, winW + 40);
  const top = Math.max(40, Math.floor((screenH - winH) / 2));

  const features = `popup=yes,width=${winW},height=${winH},left=${left},top=${top},resizable=yes,scrollbars=no`;
  const popup = window.open(url, `carepulse-call-${role}-${appointmentId}`, features);

  if (!popup) {
    // Popup blocked fallback: open in same tab so user is never stuck
    window.location.href = path;
    return null;
  }
  popup.focus?.();
  return popup;
}
