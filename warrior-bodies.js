import { animateWarriorBodies, warriorActionEntries } from './warrior-body.js';

const resolveImage = (path) => `art/${path.replace(/^artwork\//, '')}`;

void animateWarriorBodies({
  manifestUrl: new URL('warrior-loops.json', document.baseURI),
  resolveImage,
  selectors: '.hero-art img, .warrior-portrait:not(.portrait-icon) img',
});

export async function addAnimationTabs() {
  const portraits = document.querySelectorAll('.warrior-portrait[data-warrior-id]');
  if (!portraits.length) return;
  let actions;
  try {
    const response = await fetch(new URL('warrior-animations.json', document.baseURI));
    if (!response.ok) return;
    actions = warriorActionEntries(await response.json());
  } catch { return; }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  for (const portrait of portraits) {
    const clips = actions.filter((row) => String(row.id) === portrait.dataset.warriorId);
    if (!clips.length) continue;
    const image = portrait.querySelector('img');
    if (!image) continue;
    const still = image.dataset.warriorStill ?? image.getAttribute('src');
    const idle = image.dataset.warriorIdle ?? still;
    const originalAnimation = image.style.animation;
    const panel = document.createElement('div');
    panel.id = `warrior-animation-${portrait.dataset.warriorId}`;
    panel.setAttribute('role', 'tabpanel');
    image.before(panel);
    panel.append(image);
    const tabs = document.createElement('div');
    tabs.className = 'warrior-animation-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Warrior animation');
    const note = document.createElement('p');
    note.className = 'warrior-animation-note';
    note.setAttribute('role', 'status');
    portrait.parentElement.append(tabs, note);
    const choices = [{ key: 'idle', label: 'Idle' }, ...clips];
    let selected = choices[0];
    let visible = true;
    function show() {
      if (selected.key === 'idle') {
        delete image.dataset.warriorManual;
        image.style.animation = originalAnimation;
        const target = motion.matches || image.dataset.warriorFailed === 'true' ? still : idle;
        if (image.src !== new URL(target, document.baseURI).href) image.src = target;
        note.textContent = '';
      } else {
        image.dataset.warriorManual = 'true';
        image.style.animation = 'none';
        image.src = motion.matches || !visible ? still : resolveImage(selected.image);
        note.textContent = motion.matches ? 'Reduced motion enabled: showing the still image.' : '';
      }
    }
    function select(index, focus = false) {
      selected = choices[index];
      [...tabs.children].forEach((button, i) => {
        button.setAttribute('aria-selected', String(i === index));
        button.tabIndex = i === index ? 0 : -1;
      });
      panel.setAttribute('aria-labelledby', tabs.children[index].id);
      if (focus) tabs.children[index].focus();
      show();
    }
    choices.forEach((clip, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = `${panel.id}-${index}`;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', panel.id);
      button.textContent = clip.label.replace(/ · hero\d+_a(\d+)\.ani$/i, ' · Attack $1');
      button.addEventListener('click', () => select(index));
      button.addEventListener('keydown', (event) => {
        const next = event.key === 'ArrowRight' ? (index + 1) % choices.length :
          event.key === 'ArrowLeft' ? (index + choices.length - 1) % choices.length :
            event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1 : undefined;
        if (next === undefined) return;
        event.preventDefault();
        select(next, true);
      });
      tabs.append(button);
    });
    image.addEventListener('error', () => {
      if (selected.key === 'idle' || image.src === new URL(still, document.baseURI).href) return;
      select(0);
      note.textContent = 'This preview could not load. Showing Idle.';
    });
    motion.addEventListener('change', show);
    if (typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(([entry]) => {
        if (visible === entry.isIntersecting) return;
        visible = entry.isIntersecting;
        if (selected.key !== 'idle') show();
      });
      observer.observe(portrait);
    }
    select(0);
  }
}

void addAnimationTabs();
