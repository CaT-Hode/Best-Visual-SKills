import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = fileURLToPath(new URL('../assets/controls/', import.meta.url));
const { chromium } = createRequire(join(resolve(process.argv[2] || '.'), 'package.json'))('playwright');
const installed = [
  process.env.GLASS_CHROMIUM_PATH,
  chromium.executablePath(),
  process.env.ProgramFiles && join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
  process.env['ProgramFiles(x86)'] &&
    join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
].find((p) => p && existsSync(p));
const dir = await mkdtemp(join(tmpdir(), 'glass-controls-'));
let browser,
  passed = 0;
async function check(name, test) {
  await test();
  passed++;
  console.log('PASS ' + name);
}
try {
  for (const name of ['controls.css', 'controls.js', 'preview.html'])
    await copyFile(join(source, name), join(dir, name));
  const guide = await readFile(new URL('../references/controls.md', import.meta.url), 'utf8');
  const example = guide.match(/```html\r?\n([\s\S]*?)\r?\n```/);
  assert.ok(example);
  await writeFile(join(dir, 'minimal.html'), example[1]);
  browser = await chromium.launch({ headless: true, executablePath: installed });
  const page = await browser.newPage({ viewport: { width: 1024, height: 780 }, deviceScaleFactor: 1 });
  const errors = [],
    remote = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(/^https?:/i, (route) => {
    remote.push(route.request().url());
    return route.abort();
  });
  const wait = (fn) => page.waitForFunction(fn, undefined, { timeout: 20000 });
  await check('Unmodified guide example runs from file:// with the two published assets', async () => {
    await page.goto(pathToFileURL(join(dir, 'minimal.html')).href);
    await page.getByRole('button', { name: '保存' }).click();
    assert.equal(await page.locator('output').textContent(), '已保存');
    const toggle = page.getByRole('switch', { name: '自动保存' });
    await toggle.focus();
    await toggle.press('Space');
    assert.equal(await toggle.isChecked(), false);
    await wait(() => document.querySelector('.lg-switch-knob')?.dataset.lgOptics === 'ready');
  });
  await page.goto(pathToFileURL(join(dir, 'preview.html')).href);
  await wait(() => document.querySelector('#static-bar')?.dataset.lgOptics === 'ready');
  await page.evaluate(() => {
    window.changes = { switch: 0, radio: 0 };
    document.addEventListener('change', (e) => {
      if (e.target.id === 'autosave') window.changes.switch++;
      if (e.target.name === 'view') window.changes.radio++;
    });
  });
  await check('Native buttons, pressed state, disabled state and one material per toolbar', async () => {
    await page.locator('#save').click();
    assert.equal(await page.locator('#actions').textContent(), '保存 1 次');
    await page.locator('#pin').click();
    assert.equal(await page.locator('#pin').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByRole('button', { name: '只读' }).isDisabled(), true);
    await page.getByRole('button', { name: '添加书签' }).click();
    assert.equal(await page.locator('#actions').textContent(), '已添加书签');
    assert.equal(await page.locator('#static-bar .lg-material').count(), 1);
    await page.getByRole('button', { name: '粗体' }).focus();
    await page.keyboard.press('End');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), '下划线');
  });
  await check(
    'Spring press and release, immediate reduced motion, moving an action into a shared bar',
    async () => {
      const center = await page.locator('#save').boundingBox();
      await page.mouse.move(center.x + center.width / 2, center.y + center.height / 2);
      await page.mouse.down();
      await wait(() => Number(getComputedStyle(document.querySelector('#save')).scale) < 0.98);
      await page.mouse.up();
      await wait(() => Number(getComputedStyle(document.querySelector('#save')).scale) > 0.999);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.mouse.down();
      assert.ok(
        Math.abs((await page.locator('#save').evaluate((el) => Number(getComputedStyle(el).scale))) - 0.9) <
          0.001
      );
      await page.mouse.up();
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.evaluate(() => {
        const container = document.createElement('div'),
          b = document.createElement('button'),
          bar = document.createElement('div');
        b.className = 'lg-button';
        b.textContent = '移动';
        bar.className = 'lg-bar';
        container.append(b, bar);
        document.body.append(container);
        const kit = LiquidGlassControls.mount(container);
        if (container.querySelectorAll('.lg-material').length !== 2)
          throw Error('Standalone actions own exactly one material');
        bar.append(b);
        kit.refresh();
        if (container.querySelectorAll('.lg-material').length !== 1)
          throw Error('Nested bar action double-sampled its parent');
        container.append(b);
        kit.refresh();
        if (!b.querySelector('.lg-material')) throw Error('Moved action lost its standalone material');
        kit.destroy();
        container.remove();
      });
    }
  );
  await check('Binary switch click, keyboard, drag-once and pointer cancellation', async () => {
    const box = await page.locator('.lg-track').boundingBox(),
      x = box.x + 8,
      y = box.y + box.height / 2;
    const input = page.locator('#autosave');
    await page.locator('.lg-track').click();
    assert.equal(await input.isChecked(), false);
    await input.focus();
    await page.keyboard.press('Space');
    assert.equal(await input.isChecked(), true);
    assert.equal(await page.evaluate(() => window.changes.switch), 2);
    await page.mouse.move(x + box.width - 14, y);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 5 });
    await page.mouse.up();
    assert.equal(await input.isChecked(), false);
    assert.equal(await page.evaluate(() => window.changes.switch), 3);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 28, y, { steps: 4 });
    await page.evaluate(() =>
      window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }))
    );
    await page.mouse.up();
    assert.equal(await input.isChecked(), false);
    assert.equal(await page.evaluate(() => window.changes.switch), 3);
  });
  await check('Unequal segment widths, disabled option, keyboard traversal and one drag commit', async () => {
    const read = page.locator('input[value=read]'),
      source = page.locator('input[value=source]'),
      split = page.locator('input[value=split]');
    await read.focus();
    await page.keyboard.press('End');
    assert.equal(await split.isChecked(), true);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await source.isChecked(), true);
    await page.keyboard.press('Home');
    assert.equal(await read.isChecked(), true);
    const n = await page.evaluate(() => window.changes.radio);
    const a = await page.locator('.lg-segments label').first().boundingBox(),
      b = await page.locator('.lg-segments label').nth(2).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
    assert.equal(await split.isChecked(), true);
    assert.equal(await page.evaluate(() => window.changes.radio), n + 1);
    await page.locator('.lg-segments label').nth(1).click();
    assert.equal(await source.isChecked(), true);
  });
  await check('Native slider preserves its step, input value and thumb position', async () => {
    const range = page.locator('#strength');
    await range.focus();
    await range.press('ArrowRight');
    assert.equal(await range.inputValue(), '45');
    assert.match(await page.locator('#settings').textContent(), /45%/);
    await range.press('End');
    assert.equal(await range.inputValue(), '100');
    assert.equal(
      await page.locator('.lg-range').evaluate((el) => el.style.getPropertyValue('--lg-progress')),
      '1'
    );
  });
  await check('Hover handoff, keyboard entry, Escape and immediate inert on exit', async () => {
    const trigger = page.locator('#anchor'),
      layer = page.locator('#hover-bar');
    await trigger.hover();
    await wait(() => document.querySelector('#hover-bar').dataset.lgState === 'open');
    await layer.locator('button').first().hover();
    await page.waitForTimeout(160);
    assert.equal(await layer.isVisible(), true);
    await trigger.focus();
    await trigger.press('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '标记段落');
    await page.keyboard.press('Escape');
    assert.equal(await layer.evaluate((el) => el.inert), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'anchor');
  });
  await check('Range anchoring, viewport flip, obstacle occlusion and geometry during exit', async () => {
    const range = await page.evaluate(() => {
      const r = document.createRange(),
        t = document.querySelector('#excerpt').firstChild;
      r.setStart(t, 0);
      r.setEnd(t, 3);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      return r.getBoundingClientRect().toJSON();
    });
    await wait(() => document.querySelector('#selection-bar').dataset.lgState === 'open');
    const bar = await page.locator('#selection-bar').boundingBox();
    assert.ok(
      bar.y + bar.height <= range.top + 1 ||
        bar.y >= range.bottom - 1 ||
        bar.x + bar.width <= range.left + 1 ||
        bar.x >= range.right - 1
    );
    await page.evaluate(() => {
      const shell = document.createElement('div');
      shell.className = 'lg-float';
      shell.innerHTML =
        '<div class="lg-bar" role="toolbar" aria-label="测试"><button class="lg-button">测试</button></div>';
      document.body.append(shell);
      const kit = LiquidGlassControls.mount(shell);
      let blocked = false;
      const controller = LiquidGlassControls.floatingBar(shell, {
        obstacles: () => (blocked ? [new DOMRect(0, 0, innerWidth, innerHeight)] : []),
      });
      controller.show(new DOMRect(12, 0, 60, 18));
      if (shell.getBoundingClientRect().top < 24 || shell.inert)
        throw Error('Expected below-anchor placement at viewport edge');
      blocked = true;
      controller.refresh();
      window.floatingTrial = { shell, controller, kit };
    });
    await wait(
      () => window.floatingTrial.shell.hasAttribute('data-lg-occluded') && window.floatingTrial.shell.inert
    );
    await page.evaluate(() => {
      const { controller, kit, shell } = window.floatingTrial;
      controller.hide();
      controller.refresh();
      if (!shell.inert) throw Error('Exit lock lost');
      controller.destroy();
      kit.destroy();
      shell.remove();
      getSelection().removeAllRanges();
    });
  });
  await check('Reduced motion, solid fallback, external state, form reset and clean remount', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => {
      const form = document.createElement('form');
      form.innerHTML = '<label class="lg-switch">同步<input type="checkbox" checked></label>';
      document.body.append(form);
      const kit = LiquidGlassControls.mount(form);
      kit.refresh();
      const input = form.querySelector('input');
      input.checked = false;
      kit.refresh();
      if (parseFloat(form.querySelector('.lg-switch-knob').style.getPropertyValue('--lg-x')) !== 0)
        throw Error('External value not synchronized');
      form.reset();
      window.formTrial = { form, kit };
    });
    await wait(
      () =>
        parseFloat(window.formTrial.form.querySelector('.lg-switch-knob').style.getPropertyValue('--lg-x')) >
        0
    );
    await page.evaluate(() => {
      document.documentElement.dataset.reduceTransparency = 'true';
    });
    await wait(() => document.querySelector('#static-bar').dataset.lgOptics === 'flat');
    assert.equal(await page.locator('#static-bar feDisplacementMap').count(), 0);
    await page.evaluate(() => {
      delete document.documentElement.dataset.reduceTransparency;
      const { form, kit } = window.formTrial;
      kit.destroy();
      if (form.querySelector('.lg-material,.lg-track') || !form.querySelector('input').checked)
        throw Error('Native control did not survive destroy');
      const other = LiquidGlassControls.mount(form);
      other.destroy();
      form.remove();
    });
    await wait(() => document.querySelector('#static-bar').dataset.lgOptics === 'ready');
  });
  await check('True displacement changes pixels with the same tint, highlight and foreground', async () => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.mouse.move(4, 4);
    const bar = page.locator('#static-bar');
    await bar.scrollIntoViewIfNeeded();
    const frame = () =>
      page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const value = await bar.locator('feDisplacementMap').getAttribute('scale');
    assert.ok(Number(value) > 0);
    await frame();
    const normal = await bar.screenshot();
    await bar.locator('feDisplacementMap').evaluate((el) => el.setAttribute('scale', '0'));
    await frame();
    const neutral = await bar.screenshot();
    await bar.locator('feDisplacementMap').evaluate((el, v) => el.setAttribute('scale', v), value);
    const changed = await page.evaluate(
      async (data) => {
        async function pixels(encoded) {
          const img = new Image();
          img.src = 'data:image/png;base64,' + encoded;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.width;
          c.height = img.height;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, c.width, c.height).data;
        }
        const [a, b] = await Promise.all(data.map(pixels));
        let changed = 0;
        for (let i = 0; i < a.length; i += 4)
          if (
            Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) >= 5
          )
            changed++;
        return changed;
      },
      [normal.toString('base64'), neutral.toString('base64')]
    );
    assert.ok(changed > 8, 'Displacement did not move visible background detail: ' + changed);
    console.log('  pixels differing by at least 5 RGB levels: ' + changed);
  });
  await check('Dark theme, idle material reuse, no remote dependencies or page errors', async () => {
    await page.selectOption('#theme', 'dark');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await wait(() => document.querySelector('#static-bar').dataset.lgOptics === 'ready');
    const snapshot = await page.evaluate(async () => {
      const b = document.querySelector('#static-bar'),
        stats = LiquidGlassControls.opticsStats();
      let writes = 0;
      const observer = new MutationObserver((rs) => (writes += rs.length));
      observer.observe(b, { attributes: true, attributeFilter: ['style'], subtree: true });
      for (let i = 0; i < 100; i++) await new Promise(requestAnimationFrame);
      observer.disconnect();
      return { writes, builds: LiquidGlassControls.opticsStats().builds - stats.builds };
    });
    assert.deepEqual(snapshot, { writes: 0, builds: 0 });
    assert.deepEqual(remote, []);
    assert.deepEqual(errors, []);
  });
  await check('Original AgentViewer React controls also decode and accept input from file://', async () => {
    await copyFile(join(source, '../buttons.html'), join(dir, 'original.html'));
    await page.goto(pathToFileURL(join(dir, 'original.html')).href);
    await wait(() => document.querySelector('.button-preview')?.dataset.previewReady === 'true');
    assert.ok(await page.locator('.preview-designs feDisplacementMap').count() >= 2);
    const mark = page.getByRole('button', {name: '标记选区'});
    await mark.click();
    assert.equal(await mark.getAttribute('aria-pressed'), 'true');
    await page.getByRole('radio', {name: '源码',exact: true}).click();
    assert.equal(await page.locator('[data-selection-value]').getAttribute('data-selection-value'), 'source');
    assert.equal(await page.locator('[data-change-count]').getAttribute('data-change-count'), '1');
    assert.deepEqual(remote, []);
    assert.deepEqual(errors, []);
  });
  console.log(passed + ' checks passed in headless Chromium ' + browser.version());
} finally {
  await browser?.close();
  await rm(dir, { recursive: true, force: true });
}
