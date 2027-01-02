const { after, before, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const origin = 'https://jonathancapalbo.me';
const activity = 'sales-activity-tracker.html';
const routing = 'report-distribution.html';
const dataset = 'assets/data/fictional-activities.json';
let browser;

before(async () => {
  browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || undefined});
});
after(async () => browser?.close());

// Exercise the real production URLs against local files only, including analytics tests.
async function visit(t, file, {width = 1366, height = 840, intercept, javaScriptEnabled = true} = {}) {
  const context = await browser.newContext({
    viewport: {width, height}, reducedMotion: 'reduce', serviceWorkers: 'block', javaScriptEnabled,
  });
  t.after(() => context.close());
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
    const local = path.resolve(root, name);
    if (!local.startsWith(root + path.sep) || !fs.existsSync(local)) return route.fulfill({status:404});
    if (intercept && await intercept(route, name)) return;
    return route.fulfill({path:local});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(origin + '/' + file);
  return page;
}

const profileResume = origin + '/resume.pdf';
const roleResumes = ['Business_Analyst', 'Reporting_Operations', 'Data_Analyst', 'Project_Coordination'].map(
  role => origin + '/downloads/Jonathan_Capalbo_' + role + '_Resume.pdf');

test('the homepage offers the main résumé first and four role choices without JavaScript', async t => {
  const page = await visit(t, '', {width: 320, javaScriptEnabled: false});
  const mainLinks = page.locator('.portfolio-header .nav-resume, .portrait-introduction a[download]');
  assert.deepEqual(await mainLinks.allTextContents(), ['Résumé', 'Download résumé (PDF)']);
  for (const link of await mainLinks.all()) {
    assert.ok(await link.isVisible());
    assert.equal(await link.evaluate(a => a.href), profileResume);
    assert.equal(await link.getAttribute('download'), 'Jonathan_Capalbo_Resume.pdf');
  }
  await page.getByRole('link', {name: 'Résumés by role', exact: true}).click();
  assert.equal(new URL(page.url()).hash, '#resumes');
  const choices = page.locator('#resumes a[download]:visible');
  assert.deepEqual(await choices.evaluateAll(links => links.map(a => a.href)), [profileResume, ...roleResumes]);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  for (const width of [320, 768, 1366]) {
    await page.setViewportSize({width, height: 840});
    const targets = page.locator('.portfolio-header .nav-resume, .resume-actions a, #resumes a');
    assert.ok(await targets.evaluateAll(links => links.every(a => {
      const box = a.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth && box.width >= 44 && box.height >= 44 &&
        a.scrollWidth <= a.clientWidth + 1;
    })), 'Enlarged résumé links at ' + width);
  }
});

test('the role link leads keyboard users to the résumé choices without marking Contact current', async t => {
  const page = await visit(t, '', {height: 1080});
  const jump = page.getByRole('link', {name: 'Résumés by role', exact: true});
  await jump.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(origin + '/#resumes');
  await page.keyboard.press('Tab');
  const first = page.locator('#resumes a[download]').first();
  assert.ok(await first.evaluate(a => a.matches(':focus-visible') && getComputedStyle(a).outlineStyle !== 'none'));
  assert.ok((await first.boundingBox()).y >= (await page.locator('.portfolio-header').boundingBox()).height);
  assert.equal(await page.locator('nav a[aria-current="location"]').count(), 0);
  await page.getByRole('link', {name: 'Contact', exact: true}).click();
  await page.locator('nav a[href="#contact"][aria-current="location"]').waitFor();
});

test('résumé clicks distinguish all five files and retain their source and role', async t => {
  const page = await visit(t, '');
  const actions = ['resume-consolidated', 'resume-business-systems', 'resume-reporting-operations',
    'resume-data-analyst', 'resume-project-coordination'];
  const choices = page.locator('#resumes a[download]');
  const labels = await choices.evaluateAll(links => links.map(a => a.dataset.goatcounterClick));
  assert.deepEqual(labels, actions.map(action => 'click/' + action + '/from/home'));
  const titles = await choices.evaluateAll(links => links.map(a => a.dataset.goatcounterTitle));
  assert.match(titles[0], /Consolidated/);
  assert.match(titles[1], /Business systems/);
  assert.equal(new Set(titles).size, 5);
  for (const link of await page.locator('a[href="/resume.pdf"]').all()) {
    assert.equal(await link.getAttribute('data-goatcounter-click'), labels[0]);
    assert.equal(await link.getAttribute('data-goatcounter-no-session'), '1');
  }
  await page.locator('.role-links a[href="#business-analyst"]').click();
  const suffix = '/from/home/role/business-analyst';
  await page.locator('#business-analyst a[data-goatcounter-click="click/resume-business-systems' + suffix + '"]').waitFor();
  assert.equal(await page.locator('.nav-resume').getAttribute('data-goatcounter-click'), 'click/resume-consolidated' + suffix);
  assert.equal(await page.locator('.nav-resume').getAttribute('href'), '/resume.pdf');
  await page.goto(origin + '/servicenow-njit-registrar.html?role=systems-operations');
  assert.equal(await page.locator('.nav-resume').getAttribute('data-goatcounter-click'),
    'click/resume-business-systems/from/servicenow-njit-registrar/role/systems-operations');
});

test('résumé downloads match the role choices and project pages', async t => {
  const page = await visit(t, '#resumes', {width: 320});
  const destinations = selector => page.locator(selector).evaluateAll(links => links.map(link => link.href));
  assert.deepEqual(await destinations('#resumes a[download]:visible'), [profileResume, ...roleResumes]);
  const roleLabels = ['Business systems', 'Reporting & operations', 'Data analyst', 'Project coordination']
    .map(role => role + ' résumé (PDF)');
  const labels = selector => page.locator(selector).evaluateAll(
    links => links.map(a => a.textContent.replace(/\s+/g, ' ').trim())
  );
  assert.deepEqual(await labels('#resumes a[href$="_Resume.pdf"]'), roleLabels);
  const files = [profileResume, ...roleResumes].map(url => new URL(url).pathname);
  const local = await downloadPage(t, 'index.html', files);
  for (const [index, file] of files.entries()) {
    const expected = fs.readFileSync(path.join(root, file));
    const [response] = await Promise.all([
      page.waitForResponse(origin + file),
      page.evaluate(async path => { await (await fetch(path)).arrayBuffer(); }, file),
    ]);
    assert.equal(response.status(), 200, file);
    assert.ok((await response.body()).equals(expected), 'Unexpected response bytes for ' + file);
    const link = local.locator('#resumes a[download]').nth(index);
    assert.equal(await link.evaluate(a => a.href), new URL(file, local.url()).href);
    const [download] = await Promise.all([local.waitForEvent('download'), link.click()]);
    assert.equal(download.suggestedFilename(), index === 0 ? 'Jonathan_Capalbo_Resume.pdf' : path.basename(file));
    const bytes = fs.readFileSync(await download.path());
    assert.ok(bytes.equals(expected), 'Unexpected download bytes for ' + file);
  }
  await page.locator('.role-links a[href="#reporting-analyst"]').click();
  assert.deepEqual(await destinations('#reporting-analyst a[download]:visible'), roleResumes.slice(1, 3));
  const event = 'click/resume-data-analyst/from/home/role/reporting-analyst';
  await page.locator(`#reporting-analyst a[href$="Data_Analyst_Resume.pdf"][data-goatcounter-click="${event}"]`).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('.role-links a[href="#project-coordinator"]').click();
  const project = page.locator('#project-coordinator a[download]:visible');
  assert.deepEqual(await destinations('#project-coordinator a[download]:visible'), [roleResumes[3]]);
  assert.match(await project.innerText(), /Project coordination résumé/);
  await page.locator('#project-coordinator a[data-goatcounter-click="click/resume-project-coordination/from/home/role/project-coordinator"]').waitFor();
  await project.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  assert.ok(await project.evaluate(link => link.matches(':focus-visible')));
  for (const [name, nav] of [
    ['bike-sharing', 2], ['sql-movie-rental', 2], ['chicago-food-inspections', 1],
    ['report-distribution', 1], ['sales-activity-tracker', 1], ['job-search-operations', 1],
    ['qualification-analysis', 0], ['visit-close', 1],
    ['arcade-ticketing-modernization', 0], ['servicenow-njit-registrar', 0], ['arcade-ticketing-evidence', null],
  ]) {
    await page.goto(origin + '/' + name + '.html');
    const container = nav === null ? 'footer' : '.contact-actions';
    assert.deepEqual(await destinations(container + ' a[href$="_Resume.pdf"]:visible'), roleResumes, name);
    assert.deepEqual(await labels(container + ' a[href$="_Resume.pdf"]'), roleLabels, name);
    if (nav !== null) {
      assert.deepEqual(await destinations('nav .nav-resume'), [roleResumes[nav]], name);
      assert.equal(await page.locator('nav .nav-resume').innerText(), roleLabels[nav].split(' (PDF)')[0], name);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
  }
});

test('SQL sample tables fit a narrow screen with enlarged text', async t => {
  const page = await visit(t, 'sql-movie-rental.html', {width: 320});
  await page.addStyleTag({content: '.sql-results { font-size: 1.5rem; }'});
  const tables = page.locator('.sql-results:visible');
  assert.equal(await tables.count(), 2);
  const samples = tables.first();
  assert.deepEqual(await samples.getByRole('columnheader').allInnerTexts(), ['Table', 'Purpose', 'Rows']);
  assert.deepEqual(await samples.getByRole('rowheader').allInnerTexts(),
    ['Customers', 'Movies', 'Media', 'Actors', 'Star billings', 'Rental history']);
  assert.equal(await samples.getByRole('cell').count(), 12);
  assert.deepEqual(await samples.locator('tbody td:nth-child(3)').allInnerTexts(), ['6', '6', '8', '4', '4', '4']);
  assert.deepEqual(await tables.last().getByRole('columnheader').allInnerTexts(), ['Title', 'Copy ID']);
  assert.deepEqual(await tables.last().getByRole('cell').allInnerTexts(), ['The Shawshank Redemption', '94']);
  for (const table of await tables.all()) {
    assert.ok(await table.evaluate(el => el.offsetWidth <= el.parentElement.clientWidth));
    assert.ok(await table.locator('th, td').evaluateAll(cells =>
      cells.every(cell => cell.clientWidth > 0 && cell.scrollWidth <= cell.clientWidth + 1)));
  }
});

test('featured work puts Job matching second and cycles through all five tabs by keyboard', async t => {
  const page = await visit(t, '', {width:390});
  const tabs = page.getByRole('tablist', {name:'Featured projects'}).getByRole('tab');
  assert.deepEqual(await tabs.allTextContents(),
    ['Excel tracker', 'Job matching', 'Report routing', 'Bike sharing', 'Chicago inspections']);
  await tabs.first().press('ArrowRight');
  const qualifications = page.getByRole('tabpanel', {name:'Job matching'});
  assert.ok(await qualifications.isVisible());
  assert.equal(await qualifications.getAttribute('id'), 'gallery-qualifications');
  assert.match(await qualifications.innerText(), /20 fictional candidates and 165 job postings/);
  assert.match(await qualifications.innerText(), /Simulated replies added 12 shortlist entries for seven candidates/);
  assert.deepEqual(await qualifications.locator('dt, dd').allTextContents(),
    ['Before follow-up', '23', 'With simulated answers', '35']);
  await page.keyboard.press('ArrowRight');
  assert.ok(await page.getByRole('tabpanel', {name:'Report routing'}).isVisible());
  await page.keyboard.press('ArrowRight');
  const bike = page.getByRole('tabpanel', {name:'Bike sharing'});
  assert.ok(await bike.isVisible());
  assert.match(await bike.innerText(), /91\.4%.*204 busy hours.*95 false alarms/);
  assert.ok(await bike.getByRole('img', {name:/477 at 8 a\.m\..*525 at 5 p\.m\./}).isVisible());
  await page.keyboard.press('ArrowRight');
  assert.ok(await page.getByRole('tabpanel', {name:'Chicago inspections'}).isVisible());
  await page.keyboard.press('ArrowRight');
  assert.ok(await page.getByRole('tabpanel', {name:'Excel tracker'}).isVisible());
  await page.goto(origin + '/#gallery-bike');
  assert.ok(await bike.isVisible());
  await bike.getByRole('link', {name:'Try the cost calculator'}).click();
  await page.waitForURL('**/bike-sharing.html#costs');
  assert.ok(await page.getByLabel('Cost per missed busy hour').isVisible());
});

test('the homepage lists all ten projects and links to the qualification demo without scripts', async t => {
  const page = await visit(t, '', {javaScriptEnabled:false, width:320});
  const destinations = selector => page.locator(selector).evaluateAll(links => links.map(link => link.getAttribute('href')));
  assert.deepEqual(await destinations('.gallery-panel h3 a:visible'),
    ['sales-activity-tracker.html', 'qualification-analysis.html', 'report-distribution.html',
      'bike-sharing.html', 'chicago-food-inspections.html']);
  assert.deepEqual(await destinations('.gallery-list a:visible'),
    ['visit-close.html', 'servicenow-njit-registrar.html', 'arcade-ticketing-modernization.html', 'sql-movie-rental.html',
      'job-search-operations.html']);
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole('link', {name:'See how one answer changes a shortlist', exact:true}).click();
  assert.equal(page.url(), origin + '/qualification-analysis.html#demo');
  assert.ok(await page.locator('#demo').isVisible());
  assert.match(await page.locator('.case-lede').innerText(), /distinguishes missing evidence from unmet job requirements/);
});

test('opening a project immediately after selecting a role preserves its role and section', async t => {
  const page = await visit(t, '');
  await page.evaluate(() => {
    location.hash = 'reporting-analyst';
    document.querySelector('#reporting-analyst a[href*="visit-close.html"]').click();
  });
  await page.waitForURL('**/visit-close.html*');
  assert.equal(page.url(), origin + '/visit-close.html?role=reporting-analyst#join');
});

test('reporting visitors can inspect both ledger entries and follow the corrected proposal', async t => {
  const page = await visit(t, '', {width:390});
  await page.locator('.role-links a[href="#reporting-analyst"]').click();
  await page.locator('#reporting-analyst').getByRole('link', {name:/SQL join/}).press('Enter');
  await page.waitForURL('**/visit-close.html?role=reporting-analyst#join');
  assert.deepEqual(await page.locator('.visit-ledger dd').allTextContents(), ['$450', '−$150', '−$50', '$250']);
  await page.locator('#join summary').press('Enter');
  assert.match(await page.locator('#join pre:visible').innerText(), /SUM\(posted_cents\)[\s\S]*GROUP BY visit_id/);
  const menu = page.locator('.case-contents');
  await menu.locator('summary').press('Enter');
  await menu.getByRole('link', {name:'Sponsor corrections'}).press('Enter');
  assert.ok(await page.locator('#recheck h2').evaluate(h => h === document.activeElement));
  assert.deepEqual(await page.locator('#recheck tr').evaluateAll(rows =>
    rows.map(row => [...row.cells].map(cell => cell.textContent))), [
    ['Status', 'Initial', 'Revised'], ['Ready to bill', '87', '89'], ['Settled', '23', '23'],
    ['On hold', '10', '8'], ['Proposed', '$38,925', '$40,035'],
  ]);
  await page.locator('#recheck summary').press('Space');
  assert.match(await page.locator('#recheck details p:visible').innerText(), /\$50 difference/);
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  for (const width of [320, 390, 820, 1366]) {
    await page.setViewportSize({width, height:810});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + 'px');
    assert.ok(await page.locator('#recheck td, #recheck th, #join pre').evaluateAll(
      elements => elements.every(el => el.scrollWidth <= el.clientWidth + 1)));
    assert.ok(await page.locator('#recheck caption').evaluate(caption =>
      caption.clientWidth >= caption.closest('table').clientWidth - 2));
    assert.ok(await page.locator('#recheck td').evaluateAll(cells => cells.every(cell => {
      const amount = document.createRange();
      amount.selectNodeContents(cell);
      return amount.getClientRects().length === 1;
    })), 'Keep each billing figure on one line at ' + width + 'px');
  }
});

test('the billing example and the acceptance results download unchanged without scripts', async t => {
  const files = ['Visit_Close.sql', 'Visit_Close_Checks.csv'];
  const page = await downloadPage(t, 'visit-close.html', files.map(name => '/downloads/' + name));
  for (const name of files) {
    const link = page.locator('a[download][href="downloads/' + name + '"]');
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    assert.equal(download.suggestedFilename(), name);
    assert.deepEqual(fs.readFileSync(await download.path()), fs.readFileSync(path.join(root, 'downloads', name)));
  }
});

test('enlarged role links keep projects and résumé downloads separate', async t => {
  const page = await visit(t, '#systems-operations', {width: 821, height: 800});
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
    document.body.style.fontSize = '1rem';
  });
  for (const width of [320, 821, 1366]) {
    await page.setViewportSize({width, height: 800});
    for (const role of await page.locator('.role-links a').all()) {
      await role.click();
      const panel = page.locator('.role-work:target');
      assert.ok(await panel.locator('a').evaluateAll(links => {
        const boxes = links.map(a => a.getBoundingClientRect());
        return boxes.every((a, i) => a.left >= 0 && a.right <= innerWidth &&
          boxes.slice(i + 1).every(b => a.right <= b.left || b.right <= a.left ||
            a.bottom <= b.top || b.bottom <= a.top));
      }), 'Overlapping or offscreen links for ' + page.url() + ' at ' + width);
    }
  }
});

test('systems and implementation visitors can find the portal, test plan and both relevant résumés', async t => {
  const page = await visit(t, '', {width: 390});
  const choices = page.getByRole('navigation', {name: 'Projects by role'});
  await choices.getByRole('link', {name: /implementation support/i}).press('Enter');
  const panel = page.locator('#systems-operations');
  assert.ok(await panel.isVisible());
  assert.deepEqual(await panel.locator('a[download]').evaluateAll(links => links.map(a => a.href)), roleResumes.slice(0, 2));
  assert.ok(await panel.getByRole('link', {name: /ServiceNow/}).isVisible());
  await panel.getByRole('link', {name: /acceptance tests/}).press('Enter');
  assert.equal(page.url(), origin + '/arcade-ticketing-evidence.html?role=systems-operations#traceability');
  assert.ok(await page.locator('#traceability').isVisible());
  await page.goto(origin + '/#resumes');
  assert.match(await page.locator('#resumes').innerText(), /business analysis.*implementation support/i);
});

test('the business analyst path opens the qualification demo with its role intact', async t => {
  const page = await visit(t, '', {width:390});
  await page.getByRole('link', {name:'Business analyst', exact:true}).click();
  await page.locator('#business-analyst').getByRole('link', {name:/analyst trainee/}).click();
  assert.equal(page.url(), origin + '/qualification-analysis.html?role=business-analyst#demo');
  assert.ok(await page.locator('#demo').isVisible());
});

test('bike opening shows the model result and observed rental peaks without JavaScript', async t => {
  const page = await visit(t, 'bike-sharing.html', {javaScriptEnabled:false});
  assert.match(await page.locator('.case-lede').innerText(), /91\.4% accuracy.*92\.95%/);
  const plot = page.locator('.rental-plot');
  const series = await plot.locator('polyline').evaluateAll(lines =>
    lines.map(line => Array.from(line.points, point => [point.x, Math.round(point.y)])));
  assert.deepEqual(series.map(line => line.length), [24, 24]);
  assert.deepEqual(series[0][8], [8, 477]);
  assert.deepEqual(series.map(line => line.reduce((a, b) => a[1] > b[1] ? a : b)), [[17, 525], [13, 373]]);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({width, height:850});
    const ticks = plot.locator('.tick:visible');
    assert.deepEqual(await ticks.allInnerTexts(), ['600', '400', '200', '0']);
    assert.ok(await ticks.evaluateAll(ticks =>
      ticks.every(tick => tick.clientHeight < 2 * parseFloat(getComputedStyle(tick).lineHeight))));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
});

test('reporting path opens the hourly bike comparison and keyboard controls change the measure', async t => {
  const page = await visit(t, '', {width:390});
  await page.locator('.role-links a[href="#reporting-analyst"]').click();
  await page.getByRole('link', {name:'Bike-sharing demand by hour in Python'}).click();
  await page.waitForURL('**/bike-sharing.html*#hourly');
  const bars = page.locator('#hour-bars li');
  assert.equal(await bars.count(), 24);
  assert.match(await bars.nth(1).innerText(), /94\.4%/);
  assert.match(await bars.nth(3).innerText(), /100\.0%/);
  assert.match(await bars.nth(17).innerText(), /92\.5%/);
  await page.getByRole('radio', {name:'Accuracy'}).press('ArrowRight');
  assert.match(await page.locator('#hourly').getByRole('status').innerText(), /Precision/);
  assert.match(await bars.nth(1).innerText(), /No alerts/);
  assert.match(await bars.nth(17).innerText(), /93\.1%/);
  await page.keyboard.press('ArrowRight');
  assert.match(await bars.nth(3).innerText(), /No busy hours/);
  assert.match(await bars.nth(17).innerText(), /99\.3%/);
  await page.keyboard.press('ArrowRight');
  assert.match(await bars.nth(19).innerText(), /91\.8%/);
  await page.locator('#counts summary').click();
  assert.ok(await page.locator('#hourly').getByRole('table').isVisible());
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('bike cost calculator compares all four team models, including exact ties', async t => {
  const page = await visit(t, 'bike-sharing.html');
  await page.getByRole('link', {name:'Try the cost calculator'}).click();
  const miss = page.getByLabel('Cost per missed busy hour');
  const alarm = page.getByLabel('Cost per false alarm');
  const totals = page.locator('#cost-totals dd');
  const summary = page.locator('#costs').getByRole('status');
  assert.deepEqual(await page.locator('#cost-totals dt').allTextContents(),
    ['Random Forest', 'K-Nearest Neighbors', 'Decision Tree', 'Logistic Regression']);
  assert.deepEqual(await totals.allTextContents(), ['$7,475.00', '$9,725.00', '$8,825.00', '$8,500.00']);
  assert.match(await summary.innerText(), /Random Forest.*\$1,025\.00/);
  await miss.fill('50');
  assert.deepEqual(await totals.allTextContents(), ['$12,575.00', '$17,650.00', '$13,250.00', '$10,775.00']);
  assert.match(await summary.innerText(), /Logistic Regression.*\$1,800\.00/);
  await miss.fill('5');
  assert.match(await summary.innerText(), /K-Nearest Neighbors.*\$3,385\.00/);
  await miss.fill('1.54');
  await alarm.fill('1.13');
  assert.match(await summary.innerText(), /Random Forest and Logistic Regression tie.*\$421\.51/);
  await alarm.fill('0');
  assert.match(await summary.innerText(), /Logistic Regression.*\$140\.14/);
  await miss.fill('0');
  assert.match(await summary.innerText(), /All four models tie/);
  assert.deepEqual(await totals.allTextContents(), Array(4).fill('$0.00'));
});

test('bike costs recover from invalid amounts and reset by keyboard on a narrow screen', async t => {
  const page = await visit(t, 'bike-sharing.html#costs', {width:320});
  const miss = page.getByLabel('Cost per missed busy hour');
  const alarm = page.getByLabel('Cost per false alarm');
  const summary = page.locator('#costs').getByRole('status');
  for (const bad of ['', '-1', '0.005', 'NaN', '1e6', '1000000000']) {
    await alarm.fill(bad);
    assert.equal(await alarm.getAttribute('aria-invalid'), 'true');
    assert.match(await summary.innerText(), /Enter a cost per false alarm/);
    assert.equal(await page.locator('#cost-totals dd').count(), 0);
  }
  await alarm.fill('.50');
  assert.match(await summary.innerText(), /Logistic Regression.*\$2,399\.50/);
  await miss.fill('');
  assert.match(await summary.innerText(), /Enter a cost per missed busy hour/);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  assert.ok(await page.getByRole('button', {name:'Reset to $25 each'}).evaluate(el => el.matches(':focus-visible')));
  await page.keyboard.press('Enter');
  assert.equal(await miss.inputValue(), '25');
  assert.equal(await alarm.inputValue(), '25');
  assert.match(await summary.innerText(), /Random Forest.*\$7,475\.00/);
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

async function downloadPage(t, file, downloads) {
  // Chromium can hand downloads to the network stack outside Playwright's page routes.
  const server = require('node:http').createServer((request, response) => {
    if (request.url !== '/' + file && !downloads.includes(request.url)) return response.writeHead(404).end();
    const type = request.url.endsWith('.pdf') ? 'application/pdf' : 'text/plain';
    response.setHeader('Content-Type', request.url.endsWith('.html') ? 'text/html; charset=utf-8' : type);
    response.end(fs.readFileSync(path.join(root, request.url)));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const local = 'http://127.0.0.1:' + server.address().port;
  const page = await browser.newPage({javaScriptEnabled:false, viewport:{width:320, height:800}});
  t.after(() => page.close());
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== local) return route.abort();
    if (url.pathname.startsWith('/assets/css/')) return route.fulfill({path:path.join(root, url.pathname)});
    return route.continue();
  });
  await page.goto(local + '/' + file);
  return page;
}

test('bike counts and original Python downloads work without JavaScript', async t => {
  const page = await downloadPage(t, 'bike-sharing.html',
    ['/downloads/bike_sharing_random_forest.py', '/downloads/bike_requirements.txt']);
  assert.ok(await page.locator('#hourly').getByRole('table').isVisible());
  assert.ok(await page.locator('#models').getByRole('table').isVisible());
  assert.match(await page.locator('#cost-example').innerText(), /\$7,475/);
  assert.equal(await page.getByRole('textbox').count(), 0);
  const models = await page.locator('#models tbody tr').evaluateAll(rows =>
    rows.map(row => [...row.cells].map(cell => cell.textContent)));
  assert.deepEqual(models, [
    ['Random Forest', '91.40%', '95.40%', '90.62%', '92.95%', '204', '95'],
    ['K-Nearest Neighbors', '88.81%', '96.27%', '85.42%', '90.52%', '317', '72'],
    ['Decision Tree', '89.84%', '91.90%', '91.86%', '91.88%', '177', '176'],
    ['Logistic Regression', '90.22%', '89.32%', '95.81%', '92.45%', '91', '249'],
  ]);
  assert.equal(await page.getByRole('radio').count(), 0);
  const rows = await page.locator('#counts tbody tr').evaluateAll(rows =>
    rows.map(row => [...row.cells].slice(1).map(cell => Number(cell.textContent))));
  assert.equal(rows.length, 24);
  assert.deepEqual(rows[6], [144, 64, 33, 0]);
  assert.deepEqual(rows[7], [144, 92, 2, 8]);
  assert.deepEqual(rows[0].map((_, col) => rows.reduce((sum, row) => sum + row[col], 0)),
    [3476, 2174, 204, 95]);
  for (const [file, digest] of [
    ['bike_sharing_random_forest.py', 'a9075504862d10cd44dace1e0100ffb15144369ce5a818d8922d90db4228036f'],
    ['bike_requirements.txt', '3e12ccfeaf65db08c6da106d50d3dd0d957342f03de1961c5d31f3a04698d40c'],
  ]) {
    const pending = page.waitForEvent('download');
    await page.locator('a[download][href="downloads/' + file + '"]').click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), file);
    const bytes = fs.readFileSync(await download.path());
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), digest);
  }
});

test('local links, images, scripts and fragments resolve', async t => {
  const pages = fs.readdirSync(root).filter(name => name.endsWith('.html'));
  const ids = new Map();
  const links = [];
  const page = await visit(t, '', {javaScriptEnabled:false});
  for (const file of pages) {
    await page.goto(origin + '/' + file);
    const found = await page.locator('[id]').evaluateAll(nodes => nodes.map(n => n.id));
    ids.set(file, new Set(found));
    assert.equal(found.length, ids.get(file).size, 'Duplicate ID in ' + file);
    const urls = await page.locator('a[href], link[href], img[src], script[src]').evaluateAll(
      nodes => nodes.map(n => n.href || n.src)
    );
    for (const url of urls) links.push([file, new URL(url)]);
  }
  for (const [file, url] of links) {
    if (url.hostname === 'github.com' && url.pathname.startsWith('/jon314159/JonathanCapalbo.me/blob/main/')) {
      const target = decodeURIComponent(url.pathname.split('/blob/main/')[1]);
      assert.ok(fs.statSync(path.join(root, target), {throwIfNoEntry:false})?.isFile(), file + ' links to ' + url);
    }
    if (url.origin !== origin) continue;
    const target = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
    const message = file + ' links to ' + url;
    assert.ok(fs.statSync(path.join(root, target), {throwIfNoEntry:false})?.isFile(), message);
    if (url.hash) assert.ok(ids.get(target)?.has(decodeURIComponent(url.hash.slice(1))), message);
  }
});

test('each public page has a distinct, loadable sharing image and a canonical URL', async t => {
  const page = await visit(t, '');
  const images = new Set();
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  for (const file of fs.readdirSync(root).filter(name => name.endsWith('.html'))) {
    const url = origin + '/' + (file === 'index.html' ? '' : file);
    await page.goto(url);
    const preview = await page.evaluate(async () => {
      const value = name => document.querySelector(`meta[property="${name}"],meta[name="${name}"]`)?.content;
      const image = new Image();
      image.src = value('og:image');
      await image.decode();
      return {
        canonical:document.querySelector('link[rel="canonical"]').href,
        url:value('og:url'), src:value('og:image'), twitter:value('twitter:image'),
        alt:value('og:image:alt'), twitterAlt:value('twitter:image:alt'),
        declared:[Number(value('og:image:width')), Number(value('og:image:height'))],
        actual:[image.naturalWidth, image.naturalHeight],
      };
    });
    assert.ok(sitemap.includes('<loc>' + url + '</loc>'), file);
    assert.equal(preview.canonical, url);
    assert.equal(preview.url, url);
    assert.equal(new URL(preview.src).origin, origin);
    assert.equal(preview.src, preview.twitter);
    assert.ok(preview.alt && preview.twitterAlt, file);
    assert.deepEqual(preview.declared, preview.actual, file);
    assert.ok(!images.has(preview.src), file + ' has a duplicate preview');
    images.add(preview.src);
  }
});

test('tabbing out of the contents menu reveals the next focused link', async t => {
  const page = await visit(t, activity, {width:390, height:730});
  const menu = page.locator('.case-contents');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.equal(await menu.evaluate(el => el.open), true);
  const count = await menu.locator('a').count();
  for (let i = 0; i <= count; i++) await page.keyboard.press('Tab');
  await page.waitForFunction(() => !document.querySelector('.case-contents').open);
  const focused = page.locator(':focus');
  assert.equal(await focused.getAttribute('href'), 'downloads/July_Formula_Demo.xlsx');
  await page.waitForFunction(() => {
    const r = document.activeElement.getBoundingClientRect();
    return r.top >= document.querySelector('.case-contents').getBoundingClientRect().bottom &&
      r.bottom <= innerHeight;
  });
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  assert.equal(await menu.evaluate(el => el.open), false);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await menu.evaluate(el => el.open), false);
});

test('the last visible contents destination stays current at the end of a short page', async t => {
  const page = await visit(t, routing, {width:1440, height:960});
  await page.locator('.case-contents summary').click();
  await page.locator('.case-contents a[href="#related-work"]').click();
  assert.equal(await page.locator('.case-contents [aria-current]').getAttribute('href'), '#related-work');
  assert.equal(await page.locator(':focus').innerText(), 'Related workbook');
});

test('role attribution ends when the panel closes and preserves the original fragment', async t => {
  const page = await visit(t, '');
  const link = page.locator('.gallery-links a[href*="#walkthrough"]');
  const url = () => link.evaluate(el => new URL(el.href));
  const original = (await url()).href;
  await page.locator('.role-links a[href="#business-analyst"]').click();
  await page.waitForFunction(() => document.querySelector('.gallery-links a').search.includes('business-analyst'));
  assert.equal((await url()).hash, '#walkthrough');
  await page.locator('#business-analyst .role-return').click();
  await page.waitForFunction(() => !document.querySelector('.gallery-links a').search);
  assert.equal((await url()).href, original);
  assert.doesNotMatch(await link.getAttribute('data-goatcounter-click'), /\/role\//);
  await page.goto(origin + '/' + activity + '?role=reporting-analyst#walkthrough');
  const download = page.locator('a[href="downloads/July_Formula_Demo.xlsx"]').first();
  assert.match(await download.getAttribute('data-goatcounter-click'), /\/role\/reporting-analyst$/);
});

test('Escape with no chart selection keeps the current records page and focused details', async t => {
  const page = await visit(t, activity + '?page=2#activity-records-title');
  const details = page.locator('.activity-record-table summary').first();
  await details.press('Enter');
  assert.ok(await page.getByRole('button', {name:'Clear chart selection'}).isDisabled());
  const url = page.url();
  await page.keyboard.press('Escape');
  assert.match(await page.locator('.activity-record-table caption').innerText(), /Records 11.*20 of 465/);
  assert.equal(page.url(), url);
  assert.ok(await details.evaluate(el => el.matches(':focus')));
});

test('Escape clears a day or count while keeping filters and a usable focus target', async t => {
  const page = await visit(t, activity + '?product=Core+Package&outcome=Follow-up&day=2026-07-01');
  await page.getByRole('button', {name:'Clear day and count'}).press('Escape');
  assert.match(await page.getByTestId('record-count').innerText(), /^22 matching/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'activity-records-title');
  assert.equal(await page.locator('#activity-day').inputValue(), 'All days');
  assert.equal(await page.locator('#activity-product').inputValue(), 'Core Package');
  assert.equal(await page.locator('#activity-outcome').inputValue(), 'Follow-up');

  const count = page.getByRole('button', {name:/Inspect Core Follow-up/});
  await count.press('Enter');
  assert.equal(await count.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await count.getAttribute('aria-pressed'), 'false');
  assert.ok(await count.evaluate(el => el.matches(':focus')));
});

test('Escape keeps surviving records in view and redirects focus if a control vanishes or becomes disabled', async t => {
  const page = await visit(t, activity + '?countProduct=Plus+Package&countOutcome=No+sale#activity-records-title',
    {width:320, height:680});
  const details = page.getByLabel('Details for FAKE-01-009');
  await details.press('Enter');
  await page.keyboard.press('Escape');
  assert.match(await page.getByTestId('record-count').innerText(), /^465 matching/);
  assert.ok(await details.evaluate(el => el.matches('details[open] > summary:focus')));
  const box = await details.boundingBox();
  assert.ok(box.y >= 7 && box.y + box.height + 7 <= page.viewportSize().height);

  await page.locator('#activity-day').selectOption('2026-07-03');
  await page.locator('.activity-record-table summary').first().press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'activity-records-title');

  await page.getByRole('button', {name:/Inspect Core Follow-up/}).click();
  await page.getByRole('button', {name:'Next records'}).click();
  const previous = page.getByRole('button', {name:'Previous records'});
  await previous.press('Escape');
  assert.ok(await previous.isDisabled());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'activity-records-title');
});

test('walkthrough keeps keyboard focus at both ends with and without reduced motion', async t => {
  const page = await visit(t, activity);
  const next = page.getByRole('button', {name:'Next step'});
  const previous = page.getByRole('button', {name:'Previous step'});
  for (const reducedMotion of ['reduce', 'no-preference']) {
    await page.emulateMedia({reducedMotion});
    for (const [control, reverse, end] of [[next, previous, 3], [previous, next, 1]]) {
      await control.press('Enter');
      assert.match(await page.locator('.walkthrough-status').innerText(), /^Step 2 of 3/);
      await page.keyboard.press('Enter');
      assert.ok((await page.locator('.walkthrough-status').innerText()).startsWith(`Step ${end} of 3`));
      assert.ok(await control.isDisabled());
      assert.ok(await reverse.evaluate(el => el.matches(':enabled:focus-visible')));
    }
  }
});

function contrastRatio(first, second) {
  function luminance(rgb) {
    assert.match(rgb, /^rgb\(\d+, \d+, \d+\)$/, 'Expected an opaque color');
    const [r, g, b] = rgb.match(/\d+/g).map(channel => {
      const c = Number(channel) / 255;
      return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
    });
    return .2126 * r + .7152 * g + .0722 * b;
  }
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

test('forced colors leave a visible inset keyboard outline on the dashboard link', async t => {
  const page = await visit(t, activity);
  const dashboard = page.locator('.sales-dashboard-crop');
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({forcedColors:'active', colorScheme});
    await dashboard.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const ring = await dashboard.evaluate(el => {
      const style = getComputedStyle(el);
      const edge = getComputedStyle(el, '::after');
      return {focused:el.matches(':focus-visible'), width:parseFloat(style.outlineWidth),
        offset:parseFloat(style.outlineOffset),
        edge:edge.content === 'none' || edge.display === 'none' ? 0 : parseFloat(edge.borderTopWidth),
        colors:[style.outlineColor, edge.borderTopColor]};
    });
    assert.ok(ring.focused);
    assert.ok(ring.width >= 2 && ring.edge >= 2 && ring.offset === -(ring.width + ring.edge));
    assert.ok(contrastRatio(...ring.colors) >= 3, colorScheme);
  }
});

test('the reporting résumé link stays legible on hover', async t => {
  const page = await visit(t, routing);
  const resume = page.locator('.nav-resume');
  await resume.hover();
  const colors = await resume.evaluate(link => {
    let background = link;
    while (getComputedStyle(background).backgroundColor === 'rgba(0, 0, 0, 0)') background = background.parentElement;
    return [getComputedStyle(link).color, getComputedStyle(background).backgroundColor];
  });
  const contrast = contrastRatio(...colors);
  assert.ok(contrast >= 4.5, `Hover contrast was ${contrast}:1`);
});

test('count selection, conflicting filters, daily scope, pagination and reset', async t => {
  const page = await visit(t, activity, {width:320, height:820});
  const summary = page.getByTestId('month-summary');
  const records = page.getByTestId('record-count');
  const daily = page.getByTestId('target-summary');
  await summary.waitFor();
  assert.deepEqual(await summary.locator('strong').allTextContents().then(v => v.slice(0, 4)),
    ['465', '282', '324', '402.5']);
  for (const [target, met] of [[0,31], [1,31], [10,19], [11,14], [12,12], [13,3], [25,0]]) {
    await page.locator('#activity-target').selectOption(String(target));
    const wording = await daily.innerText();
    assert.ok(wording.startsWith(`${met} of 31 days met the daily target`));
    assert.ok(wording.includes(`${target} ${target === 1 ? 'unit' : 'units'}.`));
    assert.ok(wording.includes(`${target * 31} units`));
    assert.ok(wording.includes('310 units'));
    assert.ok((await page.locator('.activity-chart-note').innerText()).includes(`${31 - met} of 31 days`));
  }
  await page.getByRole('button', {name:/Inspect Core Completed/}).click();
  await page.getByRole('link', {name:'View 73 records'}).click();
  assert.match(await records.innerText(), /^73 matching/);
  await page.getByText('Next records', {exact:true}).click();
  assert.match(await page.locator(':focus').innerText(), /Records 11.*20 of 73/);
  await page.locator('#activity-target').selectOption('12');
  assert.match(await page.locator('.activity-record-table caption').innerText(), /Records 11.*20 of 73/);
  await page.locator('#activity-product').selectOption('Plus Package');
  assert.match(await records.innerText(), /^117 matching/);
  await page.locator('#activity-product').selectOption('Core Package');
  await page.getByRole('button', {name:/Inspect Core Completed/}).click();
  await page.locator('#activity-day').selectOption('2026-07-01');
  await page.locator('#activity-outcome').selectOption('Follow-up');
  assert.equal(await page.locator('#activity-day').inputValue(), '2026-07-01');
  assert.equal(await page.locator('.activity-outcome-table [aria-pressed=true]').count(), 0);
  await page.locator('.activity-empty').waitFor();
  await page.getByText('Clear chart selection', {exact:true}).click();
  assert.match(await records.innerText(), /^22 matching/);
  await page.getByText('Reset all controls', {exact:true}).click();
  assert.match(await records.innerText(), /^465 matching/);
  assert.equal(await page.locator('#activity-target').inputValue(), '11');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
});

test('a shared record link restores the selected count, target, filters and result page', async t => {
  const page = await visit(t, activity + '?role=reporting-analyst&ref=sample#browser-explorer');
  const initialLength = await page.evaluate(() => history.length);
  await page.locator('#activity-target').selectOption('0');
  await page.locator('#activity-product').selectOption('Core Package');
  await page.getByRole('button', {name:/Inspect Core Completed/}).click();
  assert.equal(await page.evaluate(() => history.length), initialLength);
  assert.equal(new URL(page.url()).hash, '#browser-explorer');
  const view = page.getByRole('link', {name:'View 73 records'});
  await view.click();
  await page.getByRole('button', {name:'Next records'}).click();
  const shared = await view.evaluate(link => link.href);
  assert.equal(shared, page.url());
  assert.equal(await page.evaluate(() => history.length), initialLength + 1);
  const ids = page.locator('.activity-record-table tbody th');
  const expected = await ids.allTextContents();
  assert.equal(expected.length, 10);
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('.activity-record-table caption')?.innerText.startsWith('Records 1–10 of 73'));
  assert.equal(new URL(page.url()).hash, '#browser-explorer');
  await page.goForward();
  await page.waitForFunction(() => document.querySelector('.activity-record-table caption')?.innerText.startsWith('Records 11–20 of 73'));
  assert.equal(page.url(), shared);
  await page.reload();
  await page.locator('#activity-records-title:focus').waitFor();
  assert.equal(await page.locator('#activity-target').inputValue(), '0');
  assert.equal(await page.locator('#activity-product').inputValue(), 'Core Package');
  assert.equal(await page.locator('#activity-outcome').inputValue(), 'All outcomes');
  assert.equal(await page.locator('.activity-outcome-table [aria-pressed=true]').innerText(), '73');
  assert.match(await page.locator('.activity-record-table caption').innerText(), /Records 11.*20 of 73/);
  assert.deepEqual(await ids.allTextContents(), expected);
  await page.getByRole('button', {name:'Reset all controls'}).click();
  assert.equal(page.url(), origin + '/' + activity + '?role=reporting-analyst&ref=sample#activity-records-title');
  assert.match(await page.getByTestId('record-count').innerText(), /^465 matching/);
});

test('a shared empty selection recovers by keyboard without losing focus or filters', async t => {
  const page = await visit(t, activity, {width:320, height:820});
  await page.locator('#activity-product').selectOption('Core Package');
  await page.locator('#activity-outcome').selectOption('Follow-up');
  await page.locator('#activity-day').selectOption('2026-07-01');
  await page.reload();
  assert.equal(await page.locator('#activity-day').inputValue(), '2026-07-01');
  await page.locator('.activity-empty').waitFor();
  const clear = page.getByRole('button', {name:'Clear chart selection'});
  await clear.focus();
  await page.evaluate(() => {
    document.querySelector('.activity-selection a').addEventListener('focus', event => {
      window.focusedRecordLink = event.target.textContent;
    }, {once:true});
  });
  await page.keyboard.press('Enter');
  assert.equal(await page.locator(':focus').innerText(), 'View 22 records');
  assert.equal(await page.evaluate(() => window.focusedRecordLink), 'View 22 records');
  assert.ok(await clear.isDisabled());
  assert.equal(await page.locator('#activity-outcome').inputValue(), 'Follow-up');
  assert.equal(new URL(page.url()).searchParams.has('day'), false);
  await page.keyboard.press('Enter');
  await page.locator('#activity-records-title:focus').waitFor();
  assert.match(await page.getByTestId('record-count').innerText(), /^22 matching/);
});

test('invalid explorer settings cannot hide rows or override a valid filter', async t => {
  const query = '?role=business-analyst&product=Plus+Package&day=2026-07-32&target=26&page=20' +
    '&outcome=bogus&countProduct=Core+Package&countOutcome=Completed';
  const page = await visit(t, activity + query + '#browser-explorer');
  assert.match(await page.locator('.activity-record-table caption').innerText(), /Records 1.*10 of 117/);
  assert.equal(await page.locator('#activity-target').inputValue(), '11');
  assert.equal(await page.locator('#activity-day').inputValue(), 'All days');
  assert.equal(await page.locator('.activity-outcome-table [aria-pressed=true]').count(), 0);
  assert.equal(page.url(), origin + '/' + activity + '?role=business-analyst&product=Plus+Package#browser-explorer');
});

test('mobile day selection and empty-state recovery keep the results in view', async t => {
  const page = await visit(t, activity + '#activity-records-title', {width:320, height:820});
  async function atResults() {
    await page.locator('#activity-records-title:focus').waitFor();
    const visible = await page.evaluate(() => {
      const heading = document.activeElement.getBoundingClientRect();
      return heading.top >= document.querySelector('.case-contents').getBoundingClientRect().bottom &&
        heading.bottom < innerHeight;
    });
    assert.ok(visible);
  }
  await atResults();
  await page.locator('#activity-product').selectOption('Core Package');
  await page.locator('#activity-outcome').selectOption('Follow-up');
  await page.locator('.activity-daily-values summary').click();
  await page.getByRole('button', {name:'Inspect records for Jul 1', exact:true}).click();
  await atResults();
  await page.getByRole('button', {name:'Clear day and count'}).click();
  await atResults();
  assert.match(await page.getByTestId('record-count').innerText(), /^22 matching/);
});

test('case-study references have unobstructed tap targets on small screens', async t => {
  for (const [file, names] of [
    ['bike-sharing.html', ['Bike Sharing', 'CC BY 4.0']],
    ['arcade-status-update.html', ['reporting requirement (REQ-09)', 'planned test (UAT-13)', 'acceptance criterion AC-09']],
    ['sql-movie-rental.html', ['one open rental', 'conditional unique index']],
    ['chicago-food-inspections.html', ['Python check', 'Open the four dashboards on Tableau Public']],
  ]) {
    const page = await visit(t, file);
    for (const width of [320, 390, 1366]) {
      await page.setViewportSize({width, height:840});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), file + ' at ' + width);
      for (const name of names) {
        const link = page.getByRole('link', {name, exact:true});
        assert.ok(await link.isVisible(), name);
        const targets = await link.evaluate(a => {
          a.scrollIntoView({block:'center'});
          return Array.from(a.getClientRects(), box => {
            const x = box.left + box.width / 2;
            const clear = [box.top + 2, box.bottom - 2].every(y => a.contains(document.elementFromPoint(x, y)));
            return {width:box.width, height:box.height, clear};
          });
        });
        for (const box of targets) {
          assert.ok(box.clear, name + ' obstructed at ' + width);
          if (width <= 390) assert.ok(box.width >= 44 && box.height >= 44, name + ' too small at ' + width);
        }
      }
    }
  }
});

test('workflow steps fit at 200% text and project navigation has full-size targets', async t => {
  const page = await visit(t, 'arcade-ticketing-modernization.html', {width:390});
  const links = page.locator('.nav-shell a:visible');
  assert.deepEqual(await links.evaluateAll(nodes => nodes.map(a => a.href)), [
    origin + '/index.html', origin + '/index.html#projects', origin + '/index.html#experience',
    origin + '/index.html#contact', roleResumes[0],
  ]);
  for (const link of await links.all()) {
    const box = await link.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44);
  }
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  for (const width of [320, 768, 1366]) {
    await page.setViewportSize({width, height:840});
    for (const selector of ['.current-flow', '.proposed-flow']) {
      const flow = page.locator(selector);
      assert.ok(await flow.isVisible());
      assert.ok(await flow.evaluate(list =>
        list.children[1].offsetTop > list.children[0].offsetTop &&
        [...list.querySelectorAll('li, strong, span')].every(el => el.scrollWidth <= el.clientWidth + 1)
      ));
    }
  }
});

test('the project comparisons show the rates from the data checks', async t => {
  const page = await visit(t, activity, {javaScriptEnabled:false});
  const july = await page.locator('#daily-comparison').innerText();
  assert.match(july, /14\.2 interactions.*242 interactions, 148.*61\.2%.*154 units/);
  assert.match(july, /15\.9 interactions.*223 interactions, 134.*60\.1%.*170 units/);
  await page.goto(origin + '/chicago-food-inspections.html');
  const rows = await page.locator('#routine-restaurants tbody tr').allInnerTexts();
  assert.deepEqual(rows.map(row => row.split(/\s+/)), [
    ['2023','4,607','1,293','28.1%'], ['2025','5,310','1,246','23.5%'],
  ]);
  const notes = await page.locator('#routine-restaurants').innerText();
  assert.match(notes, /913 license and address pairs.*3,390 pairs/);
  assert.match(notes, /25\.8% in 2023 \(885 of 3,429 visits\).*21\.2% in 2025 \(763 of 3,591\)/);
  const types = await page.locator('#inspection-context tbody tr').evaluateAll(rows =>
    rows.map(row => Array.from(row.cells, cell => cell.innerText.trim())));
  assert.deepEqual(types, [
    ['Complaint', '10,817', '4,048', '37.4%'],
    ['Short-form complaint', '2,503', '358', '14.3%'],
    ['Routine canvass', '51,642', '12,659', '24.5%'],
    ['Re-inspection', '24,188', '2,797', '11.6%'],
  ]);
});

const malformedActivities = {
  'missing day'(rows) {
    let last = rows.filter(row => row.Date === '2026-07-02').length;
    for (const row of rows) {
      if (row.Date !== '2026-07-01') continue;
      last++;
      row.Date = '2026-07-02';
      row['Interaction ID'] = 'FAKE-02-' + String(last).padStart(3, '0');
      row['Original row'] = `Day 02!A${last + 9}:H${last + 9}`;
    }
  },
  'inconsistent outcome'(rows) {
    // Transfer one Plus unit between completed entries so all monthly totals still agree.
    Object.assign(rows.find(row => row['Interaction ID'] === 'FAKE-01-001'), {Units:0, Points:0});
    Object.assign(rows.find(row => row['Interaction ID'] === 'FAKE-01-005'), {Units:2, Points:3});
  },
  'non-string time'([row]) { row.Time = [row.Time]; },
  'moved entry'([row]) {
    row.Date = '2026-07-02';
    row['Original row'] = 'Day 02!A25:H25';
  },
  'wrong source day'([row]) { row['Original row'] = 'Day 02!A25:H25'; },
};

for (const [damage, corrupt] of Object.entries(malformedActivities)) {
  test('malformed data recovers on retry: ' + damage, async t => {
    let broken = true;
    const page = await visit(t, activity, {intercept:async (route, name) => {
      if (!broken || name !== dataset) return false;
      const data = JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
      corrupt(data.rows);
      await route.fulfill({json:data});
      return true;
    }});
    const retry = page.getByRole('button', {name:'Retry browser view'});
    await retry.or(page.getByTestId('month-summary')).waitFor();
    assert.ok(await retry.isVisible(), 'Expected rejection of ' + damage);
    assert.ok(await page.locator('#activity-explorer-fallback').isVisible());
    broken = false;
    await retry.click();
    await page.getByTestId('month-summary').waitFor();
    assert.match(await page.getByTestId('record-count').innerText(), /^465 matching/);
  });
}

test('a shared view shows recovery controls if the data request fails', async t => {
  let broken = true;
  const shared = activity + '?product=Core+Package&outcome=Completed&page=2#activity-records-title';
  const page = await visit(t, shared, {width:320, height:620, intercept:async (route, name) => {
    if (!broken || name !== dataset) return false;
    await route.fulfill({status:500, body:'Unavailable'});
    return true;
  }});
  const retry = page.locator('#activity-explorer-retry');
  await retry.waitFor();
  assert.equal(await page.locator(':focus').getAttribute('id'), 'activity-explorer-retry');
  const box = await retry.boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= 620);
  broken = false;
  await page.keyboard.press('Enter');
  await page.locator('#activity-records-title:focus').waitFor();
  assert.equal(await page.locator('#activity-records-title').count(), 1);
  assert.match(await page.locator('.activity-record-table caption').innerText(), /Records 11.*20 of 73/);
});

test('the July results and CSV remain available if the explorer script fails', async t => {
  const page = await visit(t, activity + '#activity-records-title', {width:320, height:620, intercept:async (route, name) => {
    if (!name.endsWith('activity-explorer.js')) return false;
    await route.abort();
    return true;
  }});
  assert.match(await page.locator('#activity-explorer-status').innerText(), /reload the page/);
  const box = await page.locator('#activity-explorer-status').boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= 620);
  assert.match(await page.locator('#activity-explorer-fallback').innerText(), /324 completed units/);
  assert.ok(await page.locator('#browser-explorer a[download]').isVisible());
});

test('a missing library calls for reloading the page', async t => {
  let broken = true;
  const page = await visit(t, activity, {intercept:async (route, name) => {
    if (!broken || !name.endsWith('/react-dom.production.min.js')) return false;
    await route.abort();
    return true;
  }});
  broken = false;
  await page.getByRole('button', {name:'Reload page'}).click();
  await page.getByTestId('month-summary').waitFor();
});

test('the report cannot retain a count from another team', async t => {
  const page = await visit(t, routing);
  await page.locator('#route-date').selectOption('2026-08-31');
  assert.match(await page.locator('#route-body').innerText(), /Cedar completed 12/);
  await page.locator('#route-team').selectOption('Maple');
  assert.equal(await page.locator('#route-title').innerText(), 'No matching report');
  assert.equal(await page.locator('#route-rows .matched').count(), 0);
  assert.doesNotMatch(await page.locator('.route-result').innerText(), /Cedar|12/);
});

test('report previews follow the team, date and channel, including missing reports', async t => {
  const page = await visit(t, routing, {width:390});
  const reports = {Cedar:{'2026-08-31':12, '2026-09-01':18}, Maple:{'2026-09-01':15}};
  for (const team of ['Cedar', 'Maple']) {
    await page.locator('#route-team').selectOption(team);
    for (const date of ['2026-08-31', '2026-09-01', '2026-09-02', '']) {
      await page.locator('#route-date').selectOption(date);
      for (const channel of ['Email', 'Microsoft Teams']) {
        await page.locator('#route-channel').selectOption(channel);
        const count = reports[team][date];
        assert.equal(await page.locator('#route-rows .matched').count(), count ? 1 : 0);
        assert.equal(await page.locator('#route-address').isVisible(), Boolean(count));
        assert.equal(await page.locator('#route-subject').isVisible(), Boolean(count) && channel === 'Email');
        const title = await page.locator('#route-title').innerText();
        const body = await page.locator('#route-body').innerText();
        if (count) {
          assert.equal(title, channel + ' preview');
          assert.ok(body.includes(team + ' completed ' + count + ' activities'));
        } else {
          assert.equal(title, date ? 'No matching report' : 'Choose a report date');
          assert.doesNotMatch(body, /completed/);
        }
      }
    }
  }
});

test('the static report still makes sense if its script fails', async t => {
  const page = await visit(t, routing, {intercept:async (route, name) => {
    if (!name.endsWith('report-routing.js')) return false;
    await route.abort();
    return true;
  }});
  assert.equal(await page.locator('#route-controls').isVisible(), false);
  assert.match(await page.locator('.report-example-intro').innerText(), /Cedar/);
  assert.doesNotMatch(await page.locator('.report-example-intro').innerText(), /Choose a team/);
});

test('the qualification demo shows the effect of each simulated answer and restores the original evidence', async t => {
  const page = await visit(t, 'qualification-analysis.html#demo');
  const buttons = page.getByRole('group', {name:'Fictional candidate'});
  const card = page.locator('.candidate:visible');
  const states = () => card.locator('.job-results dd:visible strong').allTextContents();
  for (const [name, before, after, finding] of [
    ['Luz Rivera', ['Question', 'Match', 'Question'], ['Added', 'Match', 'Evidence gap'], /60 credits/],
    ['Priya Sethi', ['Match', 'Question', 'Question'], ['Match', 'Added', 'Evidence gap'], /licensing team/],
    ['Evan Mercer', ['Question', 'Minimum not met', 'Question'], ['Evidence gap', 'Minimum not met', 'Evidence gap'], /legislative research/],
  ]) {
    const button = buttons.getByRole('button', {name});
    await button.press('Enter');
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    await button.hover();
    const colors = await button.evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
    const contrast = contrastRatio(...colors);
    assert.ok(contrast >= 4.5, `${name} has ${contrast}:1 contrast on hover`);
    assert.equal(await card.locator('h3').innerText(), name);
    assert.deepEqual(await states(), before);
    const answer = card.locator('summary');
    await answer.press('Space');
    assert.ok(await card.locator('.answer p').isVisible());
    assert.deepEqual(await states(), after);
    assert.match(await card.locator('.job-results dl').innerText(), finding);
    assert.match(await card.locator('h4').innerText(), name === 'Evan Mercer' ? /0 matches/ : /2 matches/);
    await answer.press('Enter');
    assert.deepEqual(await states(), before);
    assert.ok(await card.locator('.answer p').isHidden());
  }
});

test('all three candidate examples work without scripts at double text size', async t => {
  const page = await visit(t, 'qualification-analysis.html#demo', {javaScriptEnabled:false, width:320});
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  assert.equal(await page.locator('.candidate:visible').count(), 3);
  assert.ok(await page.locator('.example-choices').isHidden());
  for (const panel of await page.locator('.candidate').all()) {
    await panel.locator('summary').click();
    assert.ok(await panel.locator('.answer p').isVisible());
    assert.equal(await panel.locator('dd:visible').count(), 3);
    assert.ok(await panel.locator('h4 .answered').isVisible());
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('the posting criteria identify the closed education notice without linking to the expired job', async t => {
  const page = await visit(t, 'qualification-analysis.html#demo', {javaScriptEnabled:false});
  await page.getByText('How I interpreted the three postings', {exact:true}).click();
  const notice = page.locator('dd:visible').filter({hasText:'DOE-041-26'});
  assert.match(await notice.innerText(), /DOE-041-26.*closed/i);
  assert.equal(await notice.getByRole('link').count(), 0);
});

test('the study separates minimum requirements from evidence of job duties', async t => {
  const page = await visit(t, 'qualification-analysis.html#demo', {javaScriptEnabled:false});
  const finding = await page.locator('.match-figure figcaption').innerText();
  assert.match(finding, /12 of 81 simulated answers/);
  assert.match(finding, /[Tt]en .*minimum requirements/);
  assert.match(finding, /[Tt]wo .*duties/);
  const fiscal = page.locator('#priya .job-results dl > div').filter({hasText:'Fiscal Policy and Planning'});
  assert.match(await fiscal.innerText(), /degree meets the minimum/);
  await page.locator('#priya summary').click();
  assert.match(await page.locator('#priya .job-results').innerText(), /already met the minimum.*licensing team/);
  assert.match(await fiscal.innerText(), /degree meets the minimum/);
  assert.match(await fiscal.innerText(), /my shortlist.*financial reporting/i);
  assert.match(await page.locator('#evan .job-results').innerText(), /Did Evan prepare or reconcile financial reports\?/);
  await page.locator('#evan summary').click();
  assert.match(await page.locator('#evan .job-results').innerText(), /couldn’t verify four years/);
  assert.match(await page.locator('#study').innerText(), /didn’t measure screening accuracy or hiring outcomes/);
  assert.match(await page.locator('#study').innerText(), /at least one job rose from 15 to 16/);
});

test('the title comparison stays separate from follow-up results without scripts', async t => {
  const page = await visit(t, 'qualification-analysis.html', {javaScriptEnabled:false, width:320});
  await page.evaluate(() => document.documentElement.style.fontSize = '200%');
  await page.getByRole('link', {name:'See follow-up results'}).click();
  assert.equal(new URL(page.url()).hash, '#study');
  assert.match(await page.locator('#study').innerText(), /165 U\.S\. postings.*81 simulated answers/);
  assert.deepEqual(await page.locator('.match-figure dd').allTextContents(), ['23', '35']);
  await page.getByRole('link', {name:'Compare job titles'}).click();
  assert.equal(new URL(page.url()).hash, '#title-test');
  const titles = page.locator('#title-test');
  assert.match(await titles.innerText(), /31 additional U\.S\. private-sector postings/);
  assert.deepEqual(await titles.locator('dl > div').evaluateAll(rows =>
    rows.map(row => [row.querySelector('dt').innerText, row.querySelector('dd').innerText])), [
    ['Candidates with a shortlisted job', '4 to 17'],
    ['Total shortlist entries', '6 to 36'],
    ['Distinct jobs on the lists', '5 to 28'],
  ]);
  assert.match(await titles.innerText(), /620 pairs.*4,480 findings .*stayed the same/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('the case contents menu moves keyboard focus to the job title comparison', async t => {
  const page = await visit(t, 'qualification-analysis.html', {width:390});
  const menu = page.locator('.case-contents');
  await menu.locator('summary').press('Enter');
  await menu.getByRole('link', {name:'Job titles'}).press('Enter');
  assert.equal(new URL(page.url()).hash, '#title-test');
  assert.equal(await menu.locator('[aria-current]').getAttribute('href'), '#title-test');
  assert.ok(await page.locator('#title-test h2:focus').isVisible());
});
