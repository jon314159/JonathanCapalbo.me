(() => {
  const comparison = document.querySelector('#comparison');
  const counts = document.querySelector('#counts');
  const bars = document.querySelector('#hour-bars');
  const measure = document.querySelector('#measure');
  const hours = [...counts.querySelectorAll('tbody tr')].map(row => {
    const [time, total, busy, missed, alarms] = [...row.cells].map(cell => cell.textContent);
    const identified = busy - missed;
    const flagged = identified + Number(alarms);
    return {
      time,
      accuracy: 100 * (total - missed - alarms) / total,
      precision: flagged ? 100 * identified / flagged : null,
      recall: Number(busy) ? 100 * identified / busy : null,
    };
  });

  function draw() {
    const metric = comparison.querySelector('input:checked').value;
    const description = {
      accuracy: 'Accuracy shows the share of all hours the model classified correctly.',
      precision: 'Precision shows the share of busy-hour alerts that were correct.',
      recall: 'Recall shows the share of actual busy hours the model identified.',
    };
    measure.textContent = description[metric];
    bars.replaceChildren(...hours.map(hour => {
      const item = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = hour.time;
      item.append(label);
      const value = hour[metric];
      if (value === null) {
        item.append(metric === 'precision' ? 'No alerts' : 'No busy hours');
        return item;
      }
      const track = document.createElement('span');
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('span');
      fill.style.width = `${value}%`;
      track.append(fill);
      item.append(track, value.toFixed(1) + '%');
      return item;
    }));
  }

  draw();
  comparison.addEventListener('change', draw);
  comparison.hidden = false;
  counts.open = false;

  const models = [...document.querySelectorAll('#models tbody tr')].map(row => ({
    name: row.cells[0].textContent,
    misses: Number(row.cells[5].textContent),
    alarms: Number(row.cells[6].textContent),
  }));
  const calculator = document.querySelector('#calculator');
  const fields = [...calculator.querySelectorAll('input')];
  const summary = document.querySelector('#cost-summary');
  const totals = document.querySelector('#cost-totals');
  const currency = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
  const money = cents => currency.format(cents / 100);
  const names = new Intl.ListFormat('en-US');

  function readCents(field) {
    const value = field.value.trim();
    const valid = /^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(value);
    field.setAttribute('aria-invalid', String(!valid));
    if (!valid) return null;
    // Keep totals in integer cents so exact ties survive decimal input.
    const [whole, fraction = ''] = value.split('.');
    return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  }

  function updateCosts() {
    const [miss, alarm] = fields.map(readCents);
    totals.replaceChildren();
    if (miss === null || alarm === null) {
      const label = miss === null ? 'missed busy hour' : 'false alarm';
      summary.textContent = `Enter a cost per ${label} from 0 to 999999999.99. Use up to two decimal places without a dollar sign or commas.`;
      return;
    }

    const results = models.map(model => ({
      ...model,
      cost: model.misses * miss + model.alarms * alarm,
    }));
    const lowest = Math.min(...results.map(result => result.cost));
    const highest = Math.max(...results.map(result => result.cost));
    const winners = results.filter(result => result.cost === lowest);
    if (winners.length === results.length) {
      summary.textContent = 'All four models tie at $0.00 when both errors cost nothing.';
    } else if (winners.length > 1) {
      summary.textContent = `${names.format(winners.map(model => model.name))} tie for lowest cost at ${money(lowest)} each.`;
    } else {
      const next = Math.min(...results.filter(result => result.cost > lowest).map(result => result.cost));
      summary.textContent = `${winners[0].name} costs the least at ${money(lowest)}, ${money(next - lowest)} less than the next lowest total.`;
    }
    for (const result of results) {
      const row = document.createElement('div');
      const name = document.createElement('dt');
      const amount = document.createElement('dd');
      name.textContent = result.name;
      amount.textContent = money(result.cost);
      row.style.setProperty('--share', highest ? 100 * result.cost / highest + '%' : '0%');
      row.append(name, amount);
      totals.append(row);
    }
  }

  calculator.addEventListener('input', updateCosts);
  calculator.querySelector('button').addEventListener('click', () => {
    for (const field of fields) field.value = field.defaultValue;
    updateCosts();
  });
  updateCosts();
  document.querySelector('#cost-example').hidden = true;
  calculator.hidden = false;
})();
