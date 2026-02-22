// ── Helpers ───────────────────────────────────────────────────────────────────

function isListingPage() {
  const p = window.location.pathname;
  return p.startsWith('/events/near') || p.startsWith('/events/virtual');
}

// ── Shared visibility check ───────────────────────────────────────────────────

async function checkVisibility(url) {
  const response = await fetch(url, {
    credentials: 'omit',
    redirect: 'follow',
    cache: 'no-store',
  });

  if (!response.ok || !response.url.startsWith('https://fetlife.com/events')) {
    return false;
  }

  const html = await response.text();
  const lower = html.toLowerCase();
  // if (lower.includes('sorry my friend') || lower.includes('already a member?') || lower.includes('join fetlife')) {
  //   return false;
  // }

  return true;
}

// ── Individual event page ─────────────────────────────────────────────────────

async function checkAndToast(url) {
  let isPublic = false;
  try {
    isPublic = await checkVisibility(url);
  } catch (err) {
    console.warn('[FetLife Checker] fetch failed:', err);
    showToast('Could not check event visibility', '#888');
    return;
  }

  showToast(
    isPublic ? 'Visible to non logged in users' : 'Visible to logged in users only',
    isPublic ? '#c0392b' : '#e0a800'
  );
}

// ── Listing page: tag all event links ────────────────────────────────────────

// Tracks hrefs we've already fetched so we never double-fetch.
const checkedHrefs = new Map(); // href → Promise<boolean>

// Ensure the MutationObserver is only created once per content script lifetime.
let observerStarted = false;

function ensureObserver() {
  if (observerStarted) return;
  observerStarted = true;

  const observer = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        const anchors = node.matches('a[href*="/events/20"]')
          ? [node]
          : Array.from(node.querySelectorAll('a[href*="/events/20"]'));
        tagNewAnchors(anchors);
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

function tagNewAnchors(anchors) {
  for (const a of anchors) {
    if (!new URL(a.href).pathname.startsWith('/events/20')) continue;
    // Skip if this anchor already has a badge.
    if (a.nextElementSibling?.classList.contains('fl-visibility-tag')) continue;

    const href = a.href;

    // Reuse an in-flight or completed fetch for this href.
    if (!checkedHrefs.has(href)) {
      checkedHrefs.set(href, checkVisibility(href).catch(() => false));
    }

    checkedHrefs.get(href).then(isPublic => {
      // Guard again — the DOM may have changed while the fetch was in flight.
      if (a.nextElementSibling?.classList.contains('fl-visibility-tag')) return;

      const badge = document.createElement('span');
      badge.className = 'fl-visibility-tag';
      badge.textContent = isPublic ? 'Fully Public' : 'Only Logged In';
      Object.assign(badge.style, {
        display:       'inline-block',
        marginLeft:    '8px',
        padding:       '2px 7px',
        borderRadius:  '4px',
        background:    isPublic ? '#c0392b' : '#e0a800',
        color:         '#fff',
        fontSize:      '11px',
        fontWeight:    'bold',
        fontFamily:    'system-ui, sans-serif',
        verticalAlign: 'middle',
        whiteSpace:    'nowrap',
      });

      a.insertAdjacentElement('afterend', badge);
    });
  }
}

function tagListingPage() {
  ensureObserver();
  tagNewAnchors(document.querySelectorAll('a[href*="/events/20"]'));
}

// ── Navigation listeners ──────────────────────────────────────────────────────
// These are registered at the top level so they work even when the user's
// first page was an individual event (not a listing page).

// Bfcache restore — the frozen page is revived; badges added dynamically
// before caching may be stale if FetLife re-renders after resume.
window.addEventListener('pageshow', (event) => {
  if (event.persisted && isListingPage()) {
    tagListingPage();
  }
});

// SPA back/forward — popstate fires before the framework finishes re-rendering.
// Retry at multiple delays so we catch the DOM whenever it becomes ready.
window.addEventListener('popstate', () => {
  if (isListingPage()) {
    [100, 500, 1000, 2000].forEach(delay =>
      setTimeout(() => tagNewAnchors(document.querySelectorAll('a[href*="/events/20"]')), delay)
    );
  }
});

// ── Entry point ───────────────────────────────────────────────────────────────

if (isListingPage()) {
  tagListingPage();
} else if (window.location.pathname.startsWith('/events/20')) {
  checkAndToast(window.location.href);
}

// ── Toast helper ──────────────────────────────────────────────────────────────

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
    cursor:       'pointer',
    opacity:      '1',
  });

  toast.addEventListener('click', () => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 500);
  });

  document.body.appendChild(toast);
}
