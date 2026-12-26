(() => {
  'use strict';
  const host = document.getElementById('activity-explorer-root');
  const fallback = document.getElementById('activity-explorer-fallback');
  const status = document.getElementById('activity-explorer-status');
  const initialTarget = document.getElementById('activity-records-title');
  const retry = document.getElementById('activity-explorer-retry');
  if (!host || !fallback || !status || !retry) return;
  const products = ['Core Package', 'Plus Package', 'Premium Package', 'Optional Add-on'];
  const pointValues = {'Core Package': 1, 'Plus Package': 1.5, 'Premium Package': 2, 'Optional Add-on': .5};
  const outcomes = ['Completed', 'Follow-up', 'No sale'];
  const short = {'Core Package': 'Core', 'Plus Package': 'Plus', 'Premium Package': 'Premium', 'Optional Add-on': 'Add-on'};
  const fields = ['Date', 'Time', 'Interaction ID', 'Product', 'Outcome', 'Units', 'Points', 'Follow-up', 'Notes', 'Original row'];
  const textFields = fields.filter(field => field !== 'Units' && field !== 'Points');
  const julyDate = /^2026-07-(0[1-9]|[12]\d|3[01])$/;
  const defaults = {target:11, product:'All products', outcome:'All outcomes', day:'All days', mark:null, page:0};
  const dateLabel = date => `Jul ${Number(date.slice(8))}`;
  const pct = value => `${(value * 100).toFixed(1)}%`;
  const total = (rows, field) => rows.reduce((sum, row) => sum + row[field], 0);
  let root;

  function validate(data) {
    if (data.schemaVersion !== 1 || data.fictional !== true || !Array.isArray(data.rows) || data.rows.length !== 465) throw new Error('Unexpected dataset');
    const ids = new Set();
    const completedDays = new Set();
    for (const row of data.rows) {
      if (!textFields.every(field => typeof row[field] === 'string') || !julyDate.test(row.Date)
        || !row['Interaction ID'].startsWith(`FAKE-${row.Date.slice(8)}-`) || ids.has(row['Interaction ID'])
        || !row['Original row'].startsWith(`Day ${row.Date.slice(8)}!`) || !products.includes(row.Product)
        || !outcomes.includes(row.Outcome) || !Number.isInteger(row.Units) || row.Units < 0 || !Number.isFinite(row.Points)) throw new Error('Invalid record');
      if ((row.Outcome === 'Completed') !== (row.Units > 0) || row.Units > 10
        || row.Points !== row.Units * pointValues[row.Product]
        || row['Follow-up'] !== (row.Outcome === 'Follow-up' ? 'Yes' : 'No')) throw new Error('Inconsistent outcome');
      if (row.Outcome === 'Completed') completedDays.add(row.Date);
      ids.add(row['Interaction ID']);
    }
    // Each day in this July snapshot has a denominator for both daily ratios.
    const completed = data.rows.filter(row => row.Outcome === 'Completed');
    if (completedDays.size !== 31 || completed.length !== 282 || total(completed, 'Units') !== 324
      || total(completed, 'Points') !== 402.5) throw new Error('Totals do not reconcile');
    return data;
  }

  function readView() {
    const params = new URLSearchParams(location.search);
    const value = key => params.getAll(key).length === 1 ? params.get(key) : null;
    const view = {...defaults};
    if (/^([0-9]|1\d|2[0-5])$/.test(value('target'))) view.target = Number(value('target'));
    if (products.includes(value('product'))) view.product = value('product');
    if (outcomes.includes(value('outcome'))) view.outcome = value('outcome');
    if (julyDate.test(value('day'))) view.day = value('day');
    if (/^[1-9]\d?$/.test(value('page'))) view.page = Number(value('page')) - 1;
    const product = value('countProduct');
    const outcome = value('countOutcome');
    if (products.includes(product) && outcomes.includes(outcome)
      && (view.product === defaults.product || view.product === product)
      && (view.outcome === defaults.outcome || view.outcome === outcome)) {
      view.mark = {product, outcome};
    }
    return view;
  }

  function saveView({target, product, outcome, day, mark, page}) {
    const url = new URL(location.href);
    const settings = {
      target:target === defaults.target ? null : target,
      product:product === defaults.product ? null : product,
      outcome:outcome === defaults.outcome ? null : outcome,
      day:day === defaults.day ? null : day,
      countProduct:mark?.product,
      countOutcome:mark?.outcome,
      page:page ? page + 1 : null,
    };
    for (const [key, value] of Object.entries(settings)) {
      if (value == null) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }

  function Explorer({data}) {
    const h = React.createElement;
    const [view, setView] = React.useState(readView);
    const {target, product, outcome, day, mark, page} = view;
    const update = changes => setView(previous => ({...previous, ...changes}));
    const heading = React.useRef(null);
    const caption = React.useRef(null);
    const recordLink = React.useRef(null);
    const clearButton = React.useRef(null);
    const focusAfterUpdate = React.useRef(null);
    const rows = data.rows;
    const completed = rows.filter(row => row.Outcome === 'Completed');
    const daily = React.useMemo(() => Array.from({length:31}, (_, i) => {
      const date = `2026-07-${String(i + 1).padStart(2, '0')}`;
      const records = rows.filter(row => row.Date === date);
      const done = records.filter(row => row.Outcome === 'Completed');
      return {date, activities: records.length, completed: done.length, units:total(done, 'Units'), share:done.length / records.length, per:total(done, 'Units') / done.length};
    }), [rows]);
    const subset = rows.filter(row => (product === 'All products' || row.Product === product) && (outcome === 'All outcomes' || row.Outcome === outcome));
    const columns = outcome === 'All outcomes' ? outcomes : [outcome];
    const records = subset.filter(row => (day === 'All days' || row.Date === day) && (!mark || (row.Product === mark.product && row.Outcome === mark.outcome)));
    const pageSize = 10;
    const pages = Math.max(1, Math.ceil(records.length / pageSize));
    const currentPage = page < pages ? page : 0;
    React.useEffect(() => {
      const restore = () => setView(readView());
      window.addEventListener('popstate', restore);
      return () => window.removeEventListener('popstate', restore);
    }, []);
    const visible = records.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
    const first = currentPage * pageSize + 1;
    const range = records.length ? `Records ${first}–${first + visible.length - 1} of ${records.length}.` : '';
    function focusResults(element) {
      element.focus({preventScroll:true});
      element.scrollIntoView({block:'start'});
    }
    const focusHeading = () => focusResults(heading.current);
    React.useLayoutEffect(() => {
      if (location.hash === '#activity-records-title') focusHeading();
    }, []);
    React.useLayoutEffect(() => {
      saveView({...view, page:currentPage});
      // Wait for the new record count before exposing the focused link to a screen reader.
      const restoreFocus = focusAfterUpdate.current;
      focusAfterUpdate.current = null;
      restoreFocus?.();
    }, [view, currentPage]);
    function goToPage(next) {
      focusAfterUpdate.current = () => focusResults(caption.current);
      update({page:next});
    }
    const met = daily.filter(item => item.units >= target).length;
    const targetLabel = `${target} ${target === 1 ? 'unit' : 'units'}`;
    const changeFilter = field => event => {
      const value = event.target.value;
      const conflict = mark?.[field] && value !== defaults[field] && value !== mark[field];
      update({[field]:value, page:0, mark:conflict ? null : mark});
    };
    const hasSelection = day !== defaults.day || mark !== null;
    const clear = () => {
      if (!hasSelection) return;
      const focused = document.activeElement;
      if (focused === clearButton.current) {
        focusAfterUpdate.current = () => recordLink.current.focus();
      } else if (focused.closest('.activity-records')) {
        focusAfterUpdate.current = () => {
          if (!focused.isConnected || focused.matches(':disabled')) focusHeading();
          else focused.scrollIntoView({block:'nearest', behavior:'instant'});
        };
      }
      update({day:defaults.day, mark:null, page:0});
    };
    const reset = () => setView(defaults);
    const button = (text, action, props = {}) => h('button', {type:'button', onClick:action, ...props}, text);
    const select = (label, id, value, choices, onChange) => h('label', {htmlFor:id}, label, h('select', {id, value, onChange}, choices.map(choice => h('option', {key:choice, value:choice}, choice))));
    const scope = [mark?.product || product, mark?.outcome || outcome, day === 'All days' ? 'all dates' : dateLabel(day)].join(' · ');

    function Chart({title, measure, maximum:baseline, format, bar = false, reference = false}) {
      const maximum = Math.max(baseline, ...daily.map(item => Math.ceil(item[measure])));
      const width = 620, height = 210, left = 0, right = 0, top = 2, bottom = 2;
      const plotWidth = width - left - right, plotHeight = height - top - bottom;
      const x = index => left + (index + .5) * plotWidth / 31;
      const y = value => top + plotHeight * (1 - value / maximum);
      const path = daily.map((item, index) => `${index ? 'L' : 'M'}${x(index)},${y(item[measure])}`).join(' ');
      return h('figure', {className:'activity-chart'},
        h('figcaption', null, h('strong', null, title), h('span', null, 'All 31 days · All products and outcomes')),
        h('div', {className:'activity-chart-plot'},
          h('div', {className:'activity-y-axis', 'aria-hidden':'true'}, [maximum, maximum / 2, 0].map(value => h('span', {key:value}, format(value)))),
          h('svg', {viewBox:`0 0 ${width} ${height}`, preserveAspectRatio:'none', role:'img', 'aria-label':`${title}. July 1 through 31, 2026. Scale zero to ${format(maximum)}. Exact values and day selection are in the daily values table.`},
          [0, maximum / 2, maximum].map(value => h('line', {key:value, x1:left, x2:width-right, y1:y(value), y2:y(value), className:'activity-gridline'})),
          reference && h('line', {x1:left, x2:width-right, y1:y(target), y2:y(target), className:'activity-target-line'}),
          bar ? daily.map((item, index) => h('rect', {key:item.date, x:x(index)-6, y:y(item[measure]), width:12, height:top+plotHeight-y(item[measure]), fill:reference && item.units < target ? '#8b4f0a' : '#315eea'}))
            : h('path', {d:path, className:'activity-trend'})),
          h('div', {className:'activity-x-axis', 'aria-hidden':'true'}, [0, 15, 30].map(index => h('span', {key:index}, dateLabel(daily[index].date))))),
        reference && h('p', {className:'activity-chart-note'}, `The dashed line marks the daily target of ${targetLabel}. Sales fell short on ${31 - met} of 31 days. The table below shows each day’s result.`));
    }

    return h('div', {className:'activity-explorer', onKeyDown:event => {if (event.key === 'Escape') clear();}},
      h('div', {className:'activity-month-summary', 'data-testid':'month-summary'},
        h('p', null, h('strong', null, rows.length), ' activities'), h('p', null, h('strong', null, completed.length), ' completed interactions'),
        h('p', null, h('strong', null, total(completed, 'Units')), ' completed units'), h('p', null, h('strong', null, total(completed, 'Points')), ' points'),
        h('p', null, h('strong', null, pct(completed.length / rows.length)), ' completion rate'),
        h('p', null, h('strong', null, (total(completed, 'Units') / completed.length).toFixed(2)), ' units per completed interaction')),
      h('p', {className:'activity-scope-note'}, 'The totals and daily charts always include all 465 entries. Filter by product or outcome to narrow the counts and records. Pick a day or a count to narrow just the records. To share your selection, open the records link below the counts and copy the page address.'),
      h('div', {className:'activity-controls'},
        select('Daily unit target', 'activity-target', String(target), Array.from({length:26}, (_, i) => String(i)), event => update({target:Number(event.target.value)})),
        select('Product', 'activity-product', product, [defaults.product, ...products], changeFilter('product')),
        select('Outcome', 'activity-outcome', outcome, [defaults.outcome, ...outcomes], changeFilter('outcome')),
        h('label', {htmlFor:'activity-day'}, 'Day (records only)', h('select', {id:'activity-day', value:day, onChange:changeFilter('day')}, h('option', {value:defaults.day}, defaults.day), daily.map(item => h('option', {key:item.date, value:item.date}, dateLabel(item.date))))),
        h('div', {className:'activity-reset-controls'}, button('Reset all controls', reset))),
      h('p', {className:'activity-target-summary', role:'status', 'data-testid':'target-summary'}, `${met} of 31 days met the daily target of ${targetLabel}. At that pace, July’s target would be ${target * 31} units. The separate monthly product goals total 310 units.`),
      h('section', {className:'activity-outcomes', 'aria-labelledby':'activity-outcomes-title'},
        h('h3', {id:'activity-outcomes-title'}, 'Outcomes by product'),
        h('p', null, `${subset.length} interactions match the product and outcome filters. Select a count to see its records.`),
        h('table', {className:'activity-outcome-table'}, h('caption', null, 'Interaction counts for the selected product and outcome'),
          h('thead', null, h('tr', null, h('th', {scope:'col'}, 'Product'), ...columns.map(value => h('th', {scope:'col', key:value}, value)))),
          h('tbody', null, products.filter(value => product === 'All products' || product === value).map(value => h('tr', {key:value},
            h('th', {scope:'row'}, short[value]), ...columns.map(result => {
              const count = subset.filter(row => row.Product === value && row.Outcome === result).length;
              return h('td', {key:result, 'data-label':result}, button(String(count), () => update({mark:{product:value, outcome:result}, page:0}), {'aria-label':`Inspect ${short[value]} ${result}: ${count} interactions`, 'aria-pressed':Boolean(mark && mark.product === value && mark.outcome === result)}));
            }))))),
        h('div', {className:'activity-selection'},
          h('span', null, scope),
          h('a', {href:'#activity-records-title', ref:recordLink}, `View ${records.length} ${records.length === 1 ? 'record' : 'records'}`),
          button('Clear chart selection', clear, {ref:clearButton, disabled:!hasSelection}))),
      h(Chart, {title:'Daily completed units', measure:'units', maximum:Math.max(20, target), format:value => String(value), bar:true, reference:true}),
      h('div', {className:'activity-diagnostics'},
        h(Chart, {title:'Daily activity volume', measure:'activities', maximum:20, format:value => String(value), bar:true}),
        h(Chart, {title:'Completion rate', measure:'share', maximum:1, format:value => `${Math.round(value * 100)}%`}),
        h(Chart, {title:'Units per completed interaction', measure:'per', maximum:2, format:value => value.toFixed(1)})),
      h('details', {className:'activity-daily-values'}, h('summary', null, 'View daily results and select a date'),
        h('table', null, h('caption', null, 'Daily results for all products and outcomes in July 2026. Status uses the selected daily target.'),
          h('thead', null, h('tr', null, ...['Day', 'Activities', 'Completed', 'Units', 'Status', 'Completion rate', 'Units per sale'].map(value => h('th', {scope:'col', key:value}, value)))),
          h('tbody', null, daily.map(item => h('tr', {key:item.date}, h('th', {scope:'row'}, button(dateLabel(item.date), () => {
            focusAfterUpdate.current = focusHeading;
            update({day:item.date, page:0});
          }, {'aria-label':`Inspect records for ${dateLabel(item.date)}`, 'aria-pressed':day === item.date})),
            ...[['Activities', item.activities], ['Completed', item.completed], ['Units', item.units], ['Status', item.units >= target ? 'Met' : 'Below'], ['Completion rate', pct(item.share)], ['Units per sale', item.per.toFixed(2)]].map(([label, value]) => h('td', {key:label, 'data-label':label}, value))))))),
      h('section', {className:'activity-records', 'aria-labelledby':'activity-records-title'},
        h('h3', {id:'activity-records-title', ref:heading, tabIndex:-1}, 'Fictional records'),
        h('p', {role:'status', 'aria-atomic':'true', 'data-testid':'record-count'}, `${records.length} matching ${records.length === 1 ? 'record' : 'records'}. ${scope}.`,
          h('span', {className:'visually-hidden'}, range)),
        records.length === 0 ? h('div', {className:'activity-empty'},
          h('p', null, subset.length ? 'No records match this selection. Clear the day and count to keep your product and outcome filters.' : 'No records match these filters.'),
          button(subset.length ? 'Clear day and count' : 'Show all records', () => {
            focusAfterUpdate.current = focusHeading;
            if (subset.length) clear();
            else reset();
          })) :
          h('table', {className:'activity-record-table'}, h('caption', {ref:caption, tabIndex:-1}, `${range} Open Details for all 10 source fields.`),
            h('thead', null, h('tr', null, ...['ID', 'Date', 'Product', 'Outcome', 'Units', 'Points', 'Details'].map(value => h('th', {scope:'col', key:value}, value)))),
            h('tbody', null, visible.map(row => h('tr', {key:row['Interaction ID']}, h('th', {scope:'row'}, row['Interaction ID']),
              ...[['Date', dateLabel(row.Date)], ['Product', short[row.Product]], ['Outcome', row.Outcome], ['Units', row.Units], ['Points', row.Points]].map(([label, value]) => h('td', {key:label, 'data-label':label}, value)),
              h('td', {'data-label':'Details'}, h('details', null, h('summary', {'aria-label':`Details for ${row['Interaction ID']}`}, 'Details'), h('dl', {className:'activity-record-detail'}, fields.map(field => h('div', {key:field}, h('dt', null, field === 'Original row' ? 'Source row' : field), h('dd', null, String(row[field]))))))))))),
        pages > 1 && h('div', {className:'activity-pagination'}, button('Previous records', () => goToPage(currentPage - 1), {disabled:currentPage === 0}), h('span', null, `Page ${currentPage + 1} of ${pages}`), button('Next records', () => goToPage(currentPage + 1), {disabled:currentPage >= pages - 1}))),
      h('p', {className:'activity-scope-note'}, 'A follow-up flag means someone requested a follow-up during that interaction. The log doesn’t say what happened later.'));
  }

  function fail(needsReload = false) {
    status.textContent = needsReload
      ? 'The browser tools couldn’t start. Reload the page or use the totals and source records below.'
      : 'The July records couldn’t load or pass validation. Retry below, read the totals or download the source records.';
    retry.textContent = needsReload ? 'Reload page' : 'Retry browser view';
    retry.onclick = needsReload ? () => location.reload() : load;
    status.hidden = false;
    retry.hidden = false;
    fallback.hidden = false;
    host.hidden = true;
    if (location.hash === '#activity-records-title') {
      status.scrollIntoView({block:'start'});
      retry.focus({preventScroll:true});
    }
  }

  async function load() {
    status.hidden = false;
    status.textContent = 'Loading the fictional activity records…';
    retry.hidden = true;
    if (!window.React || !window.ReactDOM) {fail(true); return;}
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('assets/data/fictional-activities.json', {signal:controller.signal});
      if (!response.ok) throw new Error('Dataset unavailable');
      const data = validate(await response.json());
      // The static notice owns the shared fragment until the records heading can take it.
      initialTarget?.removeAttribute('id');
      if (!root) root = ReactDOM.createRoot(host);
      class Boundary extends React.Component {
        constructor(props) {super(props); this.state = {failed:false};}
        static getDerivedStateFromError() {return {failed:true};}
        componentDidCatch() {fail(true);}
        render() {return this.state.failed ? null : this.props.children;}
      }
      root.render(React.createElement(Boundary, {key:Date.now()}, React.createElement(Explorer, {data})));
      host.hidden = false;
      fallback.hidden = true;
      status.hidden = true;
    } catch {fail();} finally {clearTimeout(timeout);}
  }
  load();
})();
