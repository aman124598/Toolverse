const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const slugs = [
  ...fs
    .readFileSync('src/config/tools.ts', 'utf8')
    .matchAll(/slug: '([^']+)'/g),
].map((m) => m[1]);
async function run() {
  const server = spawn(
    process.execPath,
    [
      'node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      '32771',
    ],
    { stdio: 'inherit' }
  );
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const base = 'http://127.0.0.1:32771';
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(base)).ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    const queue = process.argv.length > 2 ? process.argv.slice(2) : [...slugs];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        const page = await browser.newPage();
        await page.addInitScript(() => {
          if (window === window.top && location.protocol === 'http:') {
            localStorage.setItem('dismissedAppPopup', 'true');
          }
        });
        page.setDefaultTimeout(10000);
        page.on('pageerror', (error) => {
          console.error(page.url(), error.message);
          process.exitCode = 1;
        });
        while (queue.length) {
          const slug = queue.shift();
          try {
            await page.goto(base + '/' + slug, { timeout: 30000 });
            await page.waitForTimeout(400);
            await upload(page, slug);
            await verify(page, slug);
            console.log('PASS', slug);
          } catch (e) {
            console.error(
              'FAIL',
              slug,
              e.message.slice(0, 280),
              (await page.locator('body').innerText()).slice(-350)
            );
            process.exitCode = 1;
          }
        }
      })
    );
  } finally {
    await browser?.close();
    server.kill();
  }
}

const { PDFDocument } = require('pdf-lib');
const sharp = require('sharp');
async function upload(page, slug) {
  const pdf = await PDFDocument.create();
  for (const word of ['Apple', 'Pear', 'Cherry'])
    pdf.addPage().drawText(word, { x: 50, y: 500 });
  if (slug === 'flatten-pdf') {
    const field = pdf.getForm().createTextField('name');
    field.addToPage(pdf.getPage(0), { x: 10, y: 100, width: 150, height: 30 });
    field.setText('Sample Form');
  }
  const sample = {
    name: 'sample.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await pdf.save({ useObjectStreams: false })),
  };
  if (slug === 'unlock-pdf') {
    const { encryptPDF } = require('cryptpdf');
    sample.buffer = Buffer.from(
      await encryptPDF(sample.buffer, 'Example123', 'Example123')
    );
  }
  const file = page.locator('input[type=file]');
  if (!(await file.count())) return;
  const kind = slug.split('-')[0];
  if (['jpg', 'png'].includes(kind)) {
    const format = kind === 'jpg' ? 'jpeg' : 'png';
    const buffer = await sharp({
      create: { width: 40, height: 80, channels: 3, background: 'red' },
    })
      .toFormat(format)
      .toBuffer();
    await file
      .first()
      .setInputFiles({
        name: 'image.' + kind,
        mimeType: 'image/' + format,
        buffer,
      });
  } else
    await file
      .first()
      .setInputFiles(
        slug === 'merge-pdf'
          ? [sample, { ...sample, name: 'more.pdf' }]
          : sample
      );
  await page.waitForTimeout(700);
}

const assert = require('node:assert/strict');
const JSZip = require('jszip');
const { PDFParse } = require('pdf-parse');

async function verify(page, slug) {
  const button = (name) =>
    page.getByRole('button', { name, exact: true }).first().click();
  const fill = async (...values) => {
    const inputs = page.locator(
      'input:not([type=file]):not([type=checkbox]),textarea'
    );
    for (const [i, value] of values.entries()) await inputs.nth(i).fill(value);
  };
  const see = (text) =>
    page.getByText(text).first().waitFor({ state: 'visible' });
  const tools = {
    'case-converter': ['hello\nWORLD', 'Title Case', 'Hello\nWorld'],
    'remove-extra-spaces': [' a    b \n  c ', 'Remove Extra Spaces', 'a b\nc'],
    'reverse-text': ['A👩‍💻B', 'Reverse Characters', 'B👩‍💻A'],
  };
  if (tools[slug]) {
    const [value, action, expected] = tools[slug];
    await fill(value);
    await button(action);
    assert.equal(await page.locator('textarea').inputValue(), expected);
    return;
  }
  switch (slug) {
    case 'word-counter':
      await fill('A 👩‍💻 B');
      return see('5');
    case 'text-to-slug':
      await fill('Héllo/World!');
      await button('Generate Slug');
      return see('héllo-world');
    case 'find-replace-text':
      await fill('cat', '$&', 'cat catnap');
      await page.locator('input[type=checkbox]').last().check();
      return see('$& catnap');
    case 'json-formatter':
      await fill('{"a":2}');
      await button('Format & Validate');
      return see('"a": 2');
    case 'simple-calculator':
      for (const n of ['7', '×', '6', '=']) await button(n);
      return see('42');
    case 'percentage-calculator':
      await fill('25', '200');
      await button('Calculate');
      return see('50');
    case 'age-calculator':
      await fill('2024-01-31', '2024-03-01');
      await button('Calculate Age');
      return see('30');
    case 'bmi-calculator':
      await fill('70', '175');
      await button('Calculate BMI');
      return see('22.9');
    case 'discount-calculator':
      await fill('200', '25');
      return see('150.00');
    case 'gst-calculator':
      await fill('1000');
      return see(/1,?180/);
    case 'sip-calculator':
      await fill('1000', '0', '1');
      return see('12,000');
    case 'emi-calculator': {
      const ranges = page.locator('input[type=range]');
      await ranges.nth(1).fill('0');
      await see('4,167');
      await button('months');
      await ranges.last().fill('13');
      await button('years');
      await button('months');
      assert.equal(await ranges.last().inputValue(), '13');
      return;
    }
    case 'data-generator':
      await fill('2');
      await button('Generate Data');
      return see(/@/);
    case 'unit-converter':
      await fill('2.5');
      return see('250 cm');
    case 'color-picker':
      await fill('#ff0000');
      return see('rgb(255, 0, 0)');
    case 'password-generator': {
      await button('Generate New Password');
      const value = await page.locator('input[type=text]').inputValue();
      assert.equal(value.length, 16);
      for (const group of [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/])
        assert.match(value, group);
      return;
    }
    case 'pdf-to-text':
      await button('Extract Text');
      await page.locator('textarea').waitFor();
      assert.match(
        await page.locator('textarea').inputValue(),
        /Apple[\s\S]+Cherry/
      );
      return;
  }
  const actions = {
    'merge-pdf': 'Merge 2 PDFs',
    'split-pdf': 'Split PDF',
    'rotate-pdf': 'Rotate PDF',
    'compress-pdf': 'Compress PDF',
    'flatten-pdf': 'Flatten Form Fields',
    'delete-pdf-pages': 'Delete 1 Page',
    'reorder-pdf-pages': 'Apply New Order',
    'pdf-metadata-editor': 'Save Metadata Updates',
    'add-page-number-to-pdf': 'Add Page Numbers',
    'add-watermark-to-pdf': 'Stamp Watermark',
    'repair-pdf': 'Run Recovery Diagnostics',
    'lock-pdf': 'Lock PDF Now',
    'unlock-pdf': 'Unlock Document',
    'pdf-to-word': 'Convert to DOCX',
    'png-to-pdf': 'Convert 1 Images to PDF',
    'jpg-to-pdf': 'Convert to PDF',
    'text-to-pdf': 'Convert to PDF',
    'html-to-pdf': 'Convert to PDF',
    'markdown-to-pdf': 'Convert to PDF',
  };
  assert.ok(actions[slug], slug);
  if (slug === 'delete-pdf-pages') await button('2');
  if (slug === 'split-pdf') await fill('2-3');
  if (slug === 'reorder-pdf-pages') await button('Reverse Order');
  if (slug === 'pdf-metadata-editor') await fill('New Title');
  if (slug === 'lock-pdf') await fill('Example123', 'Example123');
  if (slug === 'unlock-pdf') await fill('Example123');
  if (['text-to-pdf', 'html-to-pdf', 'markdown-to-pdf'].includes(slug))
    await page.locator('textarea').fill('Sample text');
  const manual = [
    'png-to-pdf',
    'reorder-pdf-pages',
    'lock-pdf',
    'unlock-pdf',
  ].includes(slug);
  if (manual) await button(actions[slug]);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    manual
      ? page.locator('a[download]').first().click()
      : button(actions[slug]),
  ]);
  const bytes = fs.readFileSync(await download.path());
  if (slug === 'pdf-to-word') {
    const zip = await JSZip.loadAsync(bytes);
    assert.match(await zip.file('word/document.xml').async('string'), /Apple/);
    return;
  }
  if (slug === 'lock-pdf') {
    await assert.rejects(PDFDocument.load(bytes), /encrypted/i);
    return;
  }
  const pdf = await PDFDocument.load(bytes);
  const expected = { 'merge-pdf': 6, 'split-pdf': 2, 'delete-pdf-pages': 2 };
  assert.equal(
    pdf.getPageCount(),
    expected[slug] ??
      (slug.endsWith('-to-pdf') && !slug.startsWith('add-') ? 1 : 3)
  );
  if (slug === 'rotate-pdf')
    assert.equal(pdf.getPage(0).getRotation().angle, 90);
  if (slug === 'pdf-metadata-editor') assert.equal(pdf.getTitle(), 'New Title');
  if (slug === 'flatten-pdf') assert.equal(pdf.getForm().getFields().length, 0);
  const content = {
    'reorder-pdf-pages': /Cherry[\s\S]+Pear[\s\S]+Apple/,
    'add-watermark-to-pdf': /CONFIDENTIAL/,
    'add-page-number-to-pdf': /1/,
    'unlock-pdf': /Apple/,
    'flatten-pdf': /Sample Form/,
    'text-to-pdf': /Sample text/,
    'html-to-pdf': /Sample text/,
    'markdown-to-pdf': /Sample text/,
  };
  if (content[slug]) {
    const parser = new PDFParse({ data: bytes });
    try {
      assert.match(
        (await parser.getText()).pages.map((p) => p.text).join(' '),
        content[slug]
      );
    } finally {
      await parser.destroy();
    }
  }
}
run();
