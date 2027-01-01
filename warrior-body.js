/** Validate the public animation index before using paths from it as image URLs. */
export function warriorLoopEntries(manifest) {
  if (manifest?.version !== 1 || !manifest.warriors || typeof manifest.warriors !== 'object' || Array.isArray(manifest.warriors)) return [];
  return Object.entries(manifest.warriors).flatMap(([id, row]) => {
    if (!/^\d+$/.test(id) || !row || typeof row !== 'object') return [];
    if (typeof row.image !== 'string' || typeof row.stillImage !== 'string') return [];
    if (!/^artwork\/warriors\/(?:loops|custom)\/\d+-[a-f0-9]{64}\.webp$/.test(row.image)) return [];
    if (!/^artwork\/(?:[a-z]+\/)+(?:\d+-)?[a-f0-9]{64}\.(?:png|webp)$/.test(row.stillImage)) return [];
    if (![row.width, row.height, row.frames, row.durationMs].every((value) => Number.isInteger(value) && value > 0)) return [];
    return row.frames > 1 ? [{ ...row, id: Number(id) }] : [];
  });
}

/** Resolve the same shared artwork index against either app's public asset paths. */
export function warriorLoopMap(manifest, resolveImage, base) {
  return new Map(warriorLoopEntries(manifest).map((row) => [
    new URL(resolveImage(row.stillImage), base).href,
    new URL(resolveImage(row.image), base).href,
  ]));
}

/** Additional verified body previews, separate from each warrior's default idle. */
export function warriorActionEntries(manifest) {
  if (manifest?.version !== 1 || !manifest.warriors || typeof manifest.warriors !== 'object' || Array.isArray(manifest.warriors)) return [];
  return Object.entries(manifest.warriors).flatMap(([id, clips]) => {
    if (!/^\d+$/.test(id) || !clips || typeof clips !== 'object' || Array.isArray(clips)) return [];
    return Object.entries(clips).flatMap(([key, row]) => {
      if (!/^[a-z0-9_+-]+$/.test(key) || !row || typeof row.label !== 'string' || typeof row.image !== 'string') return [];
      if (!/^artwork\/warriors\/(?:actions|loops|custom)\/\d+-[a-f0-9]{64}\.webp$/.test(row.image)) return [];
      if (![row.width, row.height, row.frames, row.durationMs].every((value) => Number.isInteger(value) && value > 0) || row.frames < 2 || typeof row.loop !== 'boolean') return [];
      return [{ ...row, id: Number(id), key }];
    });
  });
}

/** Animate only full-body illustrations; icons and other inventory art are untouched. */
export async function animateWarriorBodies({ manifestUrl, resolveImage, selectors }) {
  let animations;
  try {
    const response = await fetch(manifestUrl);
    if (!response.ok) return;
    animations = warriorLoopMap(await response.json(), resolveImage, document.baseURI);
  } catch {
    return; // A missing index leaves the existing still images in place.
  }
  if (!animations.size) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const states = new Map();
  const visibility = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const state = states.get(entry.target);
      if (!state) continue;
      state.visible = entry.isIntersecting;
      show(entry.target, state);
    }
  });

  function show(image, state) {
    const animate = state.visible && !motion.matches && !state.failed && image.dataset.warriorFailed !== 'true';
    const target = animate ? state.animation : state.still;
    if (image.src !== new URL(target, document.baseURI).href) image.src = target;
    image.style.animation = animate ? 'none' : state.originalAnimation;
    if (animate) image.dataset.animatedBody = 'true';
    else delete image.dataset.animatedBody;
  }

  function forget(image, state) {
    visibility?.unobserve(image);
    image.removeEventListener('error', state.onError);
    image.style.animation = state.originalAnimation;
    if (!image.dataset.warriorIdle) delete image.dataset.warriorStill;
    delete image.dataset.animatedBody;
    states.delete(image);
  }

  function scan() {
    for (const [image, state] of states) if (!image.isConnected) forget(image, state);
    for (const image of document.querySelectorAll(selectors)) {
      const state = states.get(image);
      if (image.dataset.warriorManual === 'true') {
        if (state) forget(image, state);
        continue;
      }
      if (!image.getAttribute('src')) continue;
      if (state && (image.src === state.animation || image.src === new URL(state.still, document.baseURI).href)) {
        show(image, state);
        continue;
      }
      if (state) forget(image, state);
      const initialStill = image.dataset.warriorIdle && image.dataset.warriorStill;
      const animation = animations.get(initialStill ? new URL(initialStill, document.baseURI).href : image.src);
      if (!animation) continue;
      const next = {
        still: initialStill || image.getAttribute('src'), animation, visible: !!initialStill || !visibility,
        originalAnimation: image.style.animation, failed: image.dataset.warriorFailed === 'true',
      };
      next.onError = () => {
        if (image.src !== animation) return;
        next.failed = true;
        show(image, next);
      };
      image.dataset.warriorStill = next.still;
      image.addEventListener('error', next.onError);
      states.set(image, next);
      visibility?.observe(image);
      show(image, next);
    }
  }
  let scheduled = false;
  const changes = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => { scheduled = false; scan(); });
  });
  changes.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  motion.addEventListener('change', () => {
    for (const [image, state] of states) show(image, state);
  });
  scan();
}
