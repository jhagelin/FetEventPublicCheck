// Runs on https://fetlife.com/events* pages.
// Fetches the current URL without credentials to determine if it's publicly accessible.

(async () => {
  const url = window.location.href;
  let isPublic = false;

  try {
    const response = await fetch(url, {
      credentials: 'omit',   // no cookies → simulates a logged-out request
      redirect: 'follow',
      cache: 'no-store',
    });

    // If the server redirected away from an events URL (e.g. to /login),
    // or returned a non-OK status, the event is not publicly accessible.
    isPublic = response.ok && response.url.startsWith('https://fetlife.com/events');

    // Secondary check: if the response body contains a login form,
    // treat it as private even if the URL looks right.
    if (isPublic) {
      const html = await response.text();
      const lower = html.toLowerCase();
      if (lower.includes('sign in') || lower.includes('log in') || lower.includes('/login')) {
        isPublic = false;
      }
    }
  } catch (err) {
    console.warn('[FetLife Checker] fetch failed:', err);
    showToast('Could not check event visibility', '#888');
    return;
  }

  showToast(
    isPublic ? 'Visible to non logged in users' : 'Visible to logged in users only',
    isPublic ? '#c0392b' : '#2a9d5c'
  );
})();

function showToast(message, bgColor) {
  const toast = document.createElement('div');
  toast.textContent = message;
  Object.assign(toast.style, {
    position:     'fixed',
    top:          '20px',
    right:        '20px',
    background:   bgColor,
    color:        '#fff',
    padding:      '12px 20px',
    borderRadius: '8px',
    fontFamily:   'system-ui, sans-serif',
    fontSize:     '14px',
    fontWeight:   'bold',
    zIndex:       '2147483647',
    boxShadow:    '0 4px 14px rgba(0,0,0,0.35)',
    transition:   'opacity 0.5s ease',
    opacity:      '1',
  });

  toast.style.cursor = 'pointer';
  toast.addEventListener('click', () => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 500);
  });

  document.body.appendChild(toast);
}
