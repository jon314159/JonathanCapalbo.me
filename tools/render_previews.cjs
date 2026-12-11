const { chromium } = require('playwright');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function render() {
  const browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || undefined});
  try {
    const page = await browser.newPage({viewport: {width: 1200, height: 630}});
    await page.goto(pathToFileURL(path.join(__dirname, 'preview-sheets.html')).href);
    const output = path.resolve(__dirname, '../assets/previews');
    const previews = new Map();
    for (const sheet of await page.locator('article').all()) {
      const id = await sheet.getAttribute('id');
      const fits = await sheet.evaluate(el =>
        el.scrollWidth === 1200 && el.scrollHeight === 630 &&
        [...el.querySelectorAll('header, h1, section, dd, p')].every(box =>
          box.scrollWidth <= box.clientWidth));
      if (!fits) throw new Error('Preview content overflows in ' + id);
      previews.set(id, await sheet.screenshot({type:'png'}));
    }
    await mkdir(output, {recursive:true});
    for (const [id, png] of previews) {
      await writeFile(path.join(output, id + '.png'), png);
      console.log('Rendered', id);
    }
  } finally {
    await browser.close();
  }
}

render().catch(error => { console.error(error); process.exitCode = 1; });
