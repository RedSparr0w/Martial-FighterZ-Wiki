{
  const root = new URL(document.baseURI);
  const storageKey = `super-saga:last-page:${root.pathname}`;

  if (document.documentElement.hasAttribute('data-wiki-launch')) {
    let destination = new URL('index.html', root);
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const page = new URL(saved, root);
        const path = page.pathname.slice(root.pathname.length);
        const known = path === 'index.html' || window.WIKI_INDEX?.some(([, , url]) => url === path);
        if (known && page.origin === root.origin && page.pathname.startsWith(root.pathname)) destination = page;
      }
    } catch {
      // Storage can be disabled, or a previous saved page may be invalid.
    }
    location.replace(destination.href);
  } else if (location.protocol === 'http:' || location.protocol === 'https:') {
    const remember = () => {
      const path = location.pathname.slice(root.pathname.length) || 'index.html';
      try {
        localStorage.setItem(storageKey, path + location.search + location.hash);
      } catch {
        // Browsing still works when storage is disabled.
      }
    };
    remember();
    addEventListener('pageshow', remember);
    addEventListener('hashchange', remember);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') remember();
    });
  }

  if ('serviceWorker' in navigator && isSecureContext) {
    const serviceWorker = navigator.serviceWorker;
    if (!serviceWorker.controller && !document.documentElement.hasAttribute('data-wiki-launch')) {
      // Keep the first visited page, even if it loaded before the worker took control.
      serviceWorker.addEventListener('controllerchange', () => fetch(location.href).catch(() => {}), { once: true });
    }
    serviceWorker.register(new URL('wiki-worker.js', root)).catch((error) => {
      console.warn('Wiki offline cache could not start:', error);
    });
  }
}
