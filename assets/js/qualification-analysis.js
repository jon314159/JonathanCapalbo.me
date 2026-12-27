(() => {
  const choices = document.querySelector('.example-choices');
  const examples = [...document.querySelectorAll('.examples .candidate')];
  const buttons = examples.map(example => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = example.querySelector('h3').textContent;
    button.setAttribute('aria-controls', example.id);
    button.addEventListener('click', () => select(example));
    choices.append(button);
    return button;
  });

  function select(current) {
    examples.forEach((example, i) => {
      example.hidden = example !== current;
      buttons[i].setAttribute('aria-pressed', String(example === current));
    });
  }

  select(examples.find(example => '#' + example.id === location.hash) || examples[0]);
  choices.hidden = false;
})();
