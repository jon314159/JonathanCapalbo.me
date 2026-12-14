(() => {
  const comparison = document.querySelector('#comparison');
  const counts = document.querySelector('#counts');
  const bars = document.querySelector('#hour-bars');
  const measure = document.querySelector('#measure');
  const hours = [...counts.querySelectorAll('tbody tr')].map(row => {
    const [time, , busy, missed, alarms] = [...row.cells].map(cell => cell.textContent);
    return {
      time,
      recall: Number(busy) ? 100 * (busy - missed) / busy : null,
      missed: Number(missed),
      alarms: Number(alarms),
    };
  });

  function draw() {
    const metric = comparison.querySelector('input:checked').value;
    const scale = metric === 'recall' ? 100 : Math.max(...hours.map(hour => hour[metric]));
    const description = {
      recall: 'Share of actual busy hours identified, from 0% to 100%.',
      missed: `Missed busy hours, from 0 to ${scale}. The model missed the most at 6 a.m.`,
      alarms: `False alarms, from 0 to ${scale}. The model raised the most at 7 p.m.`,
    };
    measure.textContent = description[metric];
    bars.replaceChildren(...hours.map(hour => {
      const item = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = hour.time;
      item.append(label);
      const value = hour[metric];
      if (value === null) {
        item.append('No busy hours');
        return item;
      }
      const track = document.createElement('span');
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('span');
      fill.style.width = `${100 * value / scale}%`;
      track.append(fill);
      item.append(track, metric === 'recall' ? value.toFixed(1) + '%' : String(value));
      return item;
    }));
  }

  draw();
  comparison.addEventListener('change', draw);
  comparison.hidden = false;
  counts.open = false;
})();
