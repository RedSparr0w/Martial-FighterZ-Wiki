// Runs on generated warrior pages with enough catalog data for the estimate.
{
  const simulator = document.querySelector('.warrior-simulator');
  const stats = JSON.parse(simulator.dataset.stats);
  const { level, potential, trainFor, starred } = simulator.elements;
  const target = simulator.querySelector('.simulator-target');
  const karmas = [...simulator.querySelectorAll('input[name="karma"]')];
  const outputs = new Map([...simulator.querySelectorAll('output')].map((output) => [output.dataset.result, output]));
  const integer = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
  // Rounded down; the addition keeps a whole total from rounding down by one.
  const format = (value) => integer.format(Math.floor(value + 1e-6));

  function update() {
    const selectedLevel = level.valueAsNumber;
    const levelsGained = selectedLevel - 1;
    const wished = selectedLevel >= stats.wishLevel ? stats.wishPoints : 0;
    // The addition keeps a whole total from rounding down a point.
    const capacity = Math.floor(stats.basePotential + stats.pointsPerLevel * selectedLevel + wished + 1e-6);
    potential.max = capacity;
    potential.disabled = capacity === 0;
    const trained = potential.valueAsNumber;

    const gains = starred?.checked ? stats.starred : stats;
    const leveledAttack = stats.baseAttack + gains.attackPerLevel * levelsGained;
    const leveledDefense = stats.baseDefense + gains.defensePerLevel * levelsGained;
    const tied = leveledAttack === leveledDefense;
    const trainAttack = tied ? trainFor.value === 'attack' : leveledAttack > leveledDefense;
    target.hidden = !tied;
    target.disabled = !tied;
    const attack = leveledAttack + (trainAttack ? trained : 0);
    const defense = leveledDefense + (trainAttack ? 0 : trained);
    const karmaBonus = karmas.reduce((total, input) => total + (input.checked ? Number(input.value) / 100 : 0), 0);
    const attackFactor = stats.baseAttack >= stats.baseDefense ? 1 + karmaBonus : 1;
    const defenseFactor = stats.baseDefense >= stats.baseAttack ? 1 + karmaBonus : 1;

    outputs.get('level').value = `${selectedLevel} of ${stats.maxLevel}`;
    outputs.get('potential').value = `${format(trained)} of ${format(capacity)} points`;
    outputs.get('target').value = trainAttack ? 'Attack' : 'Defense';
    outputs.get('attack').value = format(attack * attackFactor);
    outputs.get('defense').value = format(defense * defenseFactor);
  }

  simulator.addEventListener('input', update);
  simulator.addEventListener('submit', (event) => event.preventDefault());
  update();
  simulator.hidden = false;
}
