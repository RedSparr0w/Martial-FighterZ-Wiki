// Dismiss the browse menu when leaving it or pressing Escape.
const directory = document.querySelector('.browse');
function dismissDirectory(event) {
  if (!directory.contains(event.target)) directory.open = false;
}
document.addEventListener('click', dismissDirectory);
document.addEventListener('focusin', dismissDirectory);
directory.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && directory.open) {
    directory.open = false;
    directory.querySelector('summary').focus();
  }
});

// Search, table filtering and sorting. Pages work without it.
const search = document.getElementById('search');
const results = document.getElementById('results');
const status = document.getElementById('search-status');
let selected = -1;
const base = document.querySelector('base').href;
const searchText = (value) => value.normalize('NFKD').toLowerCase()
  .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
let searchEntries;

function show() {
  const query = searchText(search.value);
  results.hidden = !query;
  selected = -1;
  status.textContent = '';
  if (!query) {
    results.replaceChildren();
    return;
  }
  const words = query.split(/\s+/);
  searchEntries ??= window.WIKI_INDEX.map(([title, group, url, aliases = []]) => {
    const name = searchText(title);
    const alternate = aliases.map(searchText);
    return { title, group, url, name, alternate, keywords: [name, searchText(group), ...alternate].join(' ') };
  });
  const rank = ({ name, alternate }) => {
    if (name === query) return 0;
    if (alternate.includes(query)) return 1;
    return name.startsWith(query) ? 2 : 3;
  };
  const matches = searchEntries.filter(({ keywords }) => words.every((word) => keywords.includes(word)))
    .sort((a, b) => rank(a) - rank(b));
  const found = matches.slice(0, 20);
  results.replaceChildren(
    ...found.map(({ title, group, url }) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const kind = document.createElement('small');
      link.href = base + url;
      link.textContent = title;
      kind.textContent = group;
      link.append(kind);
      item.append(link);
      return item;
    }),
  );
  status.textContent = matches.length > found.length ? `Showing ${found.length} of ${matches.length} results`
    : matches.length ? `${matches.length} results` : 'No results';
  if (!found.length) results.innerHTML = '<li>Nothing found</li>';
}
search.addEventListener('input', show);
function closeSearch() {
  results.hidden = true;
}
search.addEventListener('focus', () => { if (search.value.trim()) show(); });
search.addEventListener('keydown', (event) => {
  if (results.hidden && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) show();
  const links = [...results.querySelectorAll('a')];
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    selected = Math.max(0, Math.min(links.length - 1, selected + (event.key === 'ArrowDown' ? 1 : -1)));
    links.forEach((link, i) => link.classList.toggle('selected', i === selected));
    links[selected]?.scrollIntoView({ block: 'nearest' });
  }
  if (event.key === 'Enter' && !results.hidden) {
    event.preventDefault();
    (links[selected] ?? links[0])?.click();
  }
  if (event.key === 'Escape') closeSearch();
});
document.addEventListener('keydown', (event) => {
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey &&
      !event.target.closest('input, textarea, select, [contenteditable]')) {
    event.preventDefault();
    search.focus();
  }
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.search')) closeSearch();
});
document.addEventListener('focusin', (event) => {
  if (!event.target.closest('.search')) closeSearch();
});

function updateTableOverflow(scroll) {
  const overflow = scroll.scrollWidth > scroll.clientWidth;
  scroll.previousElementSibling.hidden = !overflow;
  if (overflow) scroll.tabIndex = 0;
  else scroll.removeAttribute('tabindex');
}

const tableObserver = new ResizeObserver((entries) => {
  for (const { target } of entries) updateTableOverflow(target.closest('.scroll'));
});
for (const scroll of document.querySelectorAll('.scroll')) {
  updateTableOverflow(scroll);
  tableObserver.observe(scroll);
  tableObserver.observe(scroll.querySelector('table'));
}

// A lone list is the page's main content. Leave secondary lists on multi-section pages alone.
const pageLists = document.querySelectorAll('main details.group');
const primaryList = pageLists.length === 1 && document.querySelectorAll('main .page-section[id]').length <= 1
  ? pageLists[0] : null;
if (primaryList) primaryList.open = true;

for (const tools of document.querySelectorAll('.table-tools')) {
  const block = tools.closest('.table-block');
  const search = tools.querySelector('input.filter');
  const filters = [...tools.querySelectorAll('select:not([data-order]), .tabs, .picks')];
  const press = (tabs, value) => {
    tabs.value = value;
    for (const button of tabs.children) button.setAttribute('aria-pressed', String(button.dataset.value === value));
  };
  const groups = [...block.querySelectorAll('details.group')];
  const startsOpen = groups.map((group) => group.open);
  const update = () => {
    const query = search?.value.trim().toLowerCase() ?? '';
    const rows = [...block.querySelectorAll('tbody tr, .filter-rows > *')];
    for (const row of rows) {
      const matchesOptions = filters.every((filter) => !filter.value || filter.value ===
        (filter.dataset.filter ? row.dataset[filter.dataset.filter] : row.cells[filter.dataset.filterColumn].textContent.trim()));
      row.hidden = !matchesOptions || !row.textContent.toLowerCase().includes(query);
    }
    const count = rows.filter((row) => !row.hidden).length;
    block.querySelector('.row-count').textContent = `${count} of ${rows.length} ${tools.dataset.countLabel || 'rows'}`;
    block.querySelector('.table-empty').hidden = count !== 0;
    const filtering = Boolean(query) || filters.some((filter) => filter.value);
    groups.forEach((group, index) => {
      const shown = group.querySelectorAll('.filter-rows > :not([hidden])').length;
      group.hidden = !shown;
      group.querySelector('summary small').textContent = shown;
      // Keep the main list visible even when many entries match.
      const chosen = filters.some((filter) => filter.dataset.filter === 'currency' && filter.value);
      group.open = filtering ? startsOpen[index] || group === primaryList || chosen || shown <= 12 : startsOpen[index];
    });
  };
  search?.addEventListener('input', update);
  for (const filter of filters) {
    if (!filter.matches('.tabs, .picks')) {
      filter.addEventListener('change', update);
      continue;
    }
    press(filter, filter.dataset.start);
    filter.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      press(filter, button.dataset.value);
      update();
    });
  }
  if (search?.value || filters.some((filter) => filter.value)) update();
}

for (const list of document.querySelectorAll('.card-list')) {
  const grid = list.querySelector('.card-grid');
  const original = [...grid.children];
  const order = list.querySelector('[data-order]');
  const direction = list.querySelector('.direction');
  const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  let descending = false;
  function sort() {
    const field = order.value;
    direction.disabled = !field;
    direction.textContent = descending ? 'Descending' : 'Ascending';
    if (!field) return grid.append(...original);
    const rows = original.map((card) => {
      const selector = field === 'Name' ? 'strong' : `[data-stat="${field}"]`;
      const value = card.dataset[field.toLowerCase()] ?? card.querySelector(selector)?.textContent ?? '';
      return { card, value: value === '—' ? '' : value.replace(/(\d),(?=\d)/g, '$1') };
    });
    rows.sort((a, b) => Number(!a.value) - Number(!b.value) ||
      (descending ? -1 : 1) * collator.compare(a.value, b.value));
    grid.append(...rows.map((row) => row.card));
  }
  order.addEventListener('change', () => {
    descending = /^(Rarity|Max |Base )/.test(order.value);
    sort();
  });
  direction.addEventListener('click', () => { descending = !descending; sort(); });
  if (order.value) sort();
}

const value = (row, column) => row.cells[column].textContent.trim();
for (const table of document.querySelectorAll('table.sortable'))
  table.tHead.addEventListener('click', (event) => {
    const heading = event.target.closest('th');
    if (!heading) return;
    const up = heading.getAttribute('aria-sort') !== 'ascending';
    for (const other of heading.parentNode.cells) other.removeAttribute('aria-sort');
    heading.setAttribute('aria-sort', up ? 'ascending' : 'descending');
    const rows = [...table.tBodies[0].rows].sort((a, b) => {
      const [x, y] = [a, b].map((row) => value(row, heading.cellIndex).replace(/,/g, ''));
      return (up ? 1 : -1) * x.localeCompare(y, 'en', { numeric: true });
    });
    table.tBodies[0].append(...rows);
  });

// A skill page shows one warrior using the skill at a time.
const preview = document.querySelector('.skill-preview');
preview?.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-moving]');
  if (!button) return;
  const image = preview.querySelector('picture img');
  const name = preview.querySelector('.skill-preview-name');
  const source = preview.querySelector('source');
  if (source) source.srcset = button.dataset.still;
  image.src = button.dataset.moving;
  image.alt = image.alt.replace(name.textContent, button.title);
  name.textContent = button.title;
  name.href = button.dataset.page;
  for (const other of preview.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
});
