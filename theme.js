{
  const root = document.documentElement;
  const key = `super-saga:theme:${new URL(document.baseURI).pathname}`;
  const themes = new Set(['classic', 'arcade', 'manga', 'bloom', 'game']);
  let current = 'game';

  function apply(theme) {
    current = themes.has(theme) ? theme : 'game';
    root.dataset.theme = current;
  }

  function restore() {
    try {
      apply(localStorage.getItem(key));
    } catch {
      // The switcher still works for this page when storage is unavailable.
    }
  }

  restore();
  document.addEventListener('DOMContentLoaded', () => {
    const select = document.querySelector('#wiki-theme');
    const meta = document.querySelector('meta[name="theme-color"]');
    const sync = () => {
      select.value = current;
      meta.content = getComputedStyle(root).getPropertyValue('--mast').trim();
      const icon = document.querySelector('link[rel="icon"]');
      icon.href = ['arcade', 'manga'].includes(current) ? icon.dataset.vegeta : icon.dataset.goku;
    };
    sync();
    select.hidden = false;
    select.addEventListener('change', () => {
      apply(select.value);
      try {
        localStorage.setItem(key, current);
      } catch {
        // Storage is optional.
      }
      sync();
    });
    window.addEventListener('pageshow', () => { restore(); sync(); });
    window.addEventListener('storage', (event) => {
      if (event.key === key || event.key === null) { restore(); sync(); }
    });
  });
}
