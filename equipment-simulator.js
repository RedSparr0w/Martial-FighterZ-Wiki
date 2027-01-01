{
  const simulator = document.querySelector('.equipment-simulator');
  const ranks = JSON.parse(simulator.dataset.ranks);
  const { level, refine } = simulator.elements;
  const outputs = new Map([...simulator.querySelectorAll('output')].map((output) => [output.dataset.result, output]));
  const maxAttack = outputs.get('attack').defaultValue;
  const maxDefense = outputs.get('defense').defaultValue;
  const lastRank = ranks.length - 1;
  const integer = new Intl.NumberFormat('en');
  const formatStat = ({ base, gain }, level) => {
    if (level > 1 && gain === null) return '—';
    return integer.format(Math.floor(base + (gain ?? 0) * (level - 1) + 1e-6));
  };

  function showStats() {
    const rank = refine?.valueAsNumber ?? 0;
    const current = ranks[rank];
    const selected = level.valueAsNumber;
    const atMaximum = rank === lastRank && selected === Number(level.max);
    outputs.get('attack').value = atMaximum ? maxAttack : formatStat(current.attack, selected);
    outputs.get('defense').value = atMaximum ? maxDefense : formatStat(current.defense, selected);
    outputs.get('level').value = `${selected} of ${level.max}`;
    if (refine) {
      outputs.get('rank').value = rank ? `+${rank}` : 'Unrefined';
      outputs.get('cap').value = current.cap;
      refine.setAttribute('aria-valuetext', rank ? `Refine ${rank}` : 'Unrefined');
    }
  }

  level.addEventListener('input', () => {
    if (refine) {
      refine.value = level.value === level.max ? lastRank : ranks.findIndex(({ cap }) => cap >= level.valueAsNumber);
    }
    showStats();
  });
  refine?.addEventListener('input', () => {
    level.value = Math.min(level.valueAsNumber, ranks[refine.valueAsNumber].cap);
    showStats();
  });
  simulator.querySelector('[data-maximize]').addEventListener('click', () => {
    level.value = level.max;
    if (refine) refine.value = refine.max;
    showStats();
  });
  simulator.addEventListener('submit', (event) => event.preventDefault());
  showStats();
  simulator.hidden = false;
}
