import { readFile, mkdir, realpath } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

// The capture spec lives in the film project. Selectors describe visible product controls.
function locate(page, target) {
  if (target.role) return page.getByRole(target.role, { name: target.name, exact: true });
  if (target.label) return page.getByLabel(target.label, { exact: true });
  if (target.text) return page.getByText(target.text, { exact: true });
  if (target.selector) return page.locator(target.selector);
  throw new Error('Each action or crop needs a role, label, text or CSS selector.');
}

async function capture(specFile) {
  if (!specFile) throw new Error('Usage: node tools/capture-ui.mjs capture.json');
  const root = path.dirname(await realpath(specFile));
  const spec = JSON.parse(await readFile(specFile, 'utf8'));
  if (!spec.url || !Array.isArray(spec.states) || !spec.states.length) throw new Error('Provide url and states in the capture spec.');
  const load = createRequire(path.join(process.env.LAUNCH_PLAYWRIGHT_ROOT || root, 'package.json'));
  let chromium;
  try { ({ chromium } = load('playwright')); }
  catch { throw new Error('Install Playwright in the film project or set LAUNCH_PLAYWRIGHT_ROOT to the product project that supplies it.'); }
  const browser = await chromium.launch({ headless: true, executablePath: process.env.LAUNCH_CHROMIUM || undefined });
  try {
    const page = await browser.newPage({ viewport: spec.viewport || { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(spec.url, { waitUntil: 'domcontentloaded' });
    for (const state of spec.states) {
      const output = path.resolve(root, state.file);
      const withinAssets = path.relative(path.join(root, 'assets'), output);
      if (!withinAssets || withinAssets.startsWith('..' + path.sep) || path.isAbsolute(withinAssets) || !/\.png$/i.test(output)) {
        throw new Error('Set state.file to a PNG under the project assets/ directory.');
      }
      for (const act of state.actions || []) {
        const control = locate(page, act);
        switch (act.type) {
          case 'click': await control.click(); break;
          case 'fill': await control.fill(act.value); break;
          case 'select': await control.selectOption(act.value); break;
          case 'wait': await control.waitFor({ state: 'visible' }); break;
          default: throw new Error('Unknown action ' + act.type);
        }
      }
      await page.evaluate(() => document.fonts.ready);
      await mkdir(path.dirname(output), { recursive: true });
      const target = state.crop ? locate(page, state.crop) : page;
      await target.screenshot({ path: output, animations: 'disabled', caret: 'hide' });
      console.log(state.file);
    }
  } finally { await browser.close(); }
}

capture(process.argv[2]).catch(error => { console.error(error.message); process.exitCode = 1; });
