import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { NextRequest } from 'next/server';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { allTools } from '../src/config/tools';
import { POST as extract } from '../src/app/api/pdf-extract/route';
import { POST as split } from '../src/app/api/pdf-split/route';
import { POST as merge } from '../src/app/api/pdf-merge/route';
import { POST as rotate } from '../src/app/api/pdf-rotate/route';
import { POST as fromText } from '../src/app/api/text-to-pdf/route';

test('unlisted routes do not publish placeholder pages', () => {
  for (const folder of readdirSync('src/app')) {
    const file = 'src/app/' + folder + '/page.tsx';
    if (existsSync(file)) {
      assert.doesNotMatch(
        readFileSync(file, 'utf8'),
        /functionality coming soon|being migrated from PHP/i,
        file
      );
    }
  }
});

for (const category of Object.values(allTools)) {
  for (const { slug } of category.tools) {
    test(slug + ' has a published page', () => {
      const source = readFileSync('src/app/' + slug + '/page.tsx', 'utf8');
      assert.doesNotMatch(source, /functionality coming soon/i);
      assert.match(source, /export default/);
    });
  }
}

async function fixture(...lines: string[]) {
  const pdf = await PDFDocument.create();
  for (const line of lines) {
    const page = pdf.addPage();
    if (line) page.drawText(line);
  }
  return new File([Uint8Array.from(await pdf.save())], 'sample.pdf', {
    type: 'application/pdf',
  });
}

function request(fields: Record<string, string | File | File[]>) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    for (const item of Array.isArray(value) ? value : [value])
      body.append(key, item);
  }
  return new NextRequest('http://localhost/test', { method: 'POST', body });
}

test('extract selected text and reject invalid or scanned input', async () => {
  const file = await fixture('Apple', 'Pear');
  const result = await extract(request({ file, pageRange: '2' }));
  assert.equal((await result.json()).text, 'Pear');
  assert.equal(
    (await extract(request({ file, pageRange: '1-3' }))).status,
    400
  );
  assert.equal(
    (await extract(request({ file: await fixture('') }))).status,
    422
  );
});

test('split includes all pages and the final partial group', async () => {
  const file = await fixture('A', 'B', 'C');
  const response = await split(request({ file, mode: 'every-n', everyN: '2' }));
  const zip = await JSZip.loadAsync(await response.arrayBuffer());
  const counts = await Promise.all(
    Object.values(zip.files).map(async (part) =>
      (await PDFDocument.load(await part.async('uint8array'))).getPageCount()
    )
  );
  assert.deepEqual(counts, [2, 1]);
  const range = await split(request({ file, ranges: '1,3' }));
  assert.equal(
    (await PDFDocument.load(await range.arrayBuffer())).getPageCount(),
    2
  );
});

test('merge and rotate', async () => {
  const file = await fixture('One');
  const merged = await merge(request({ files: [file, file] }));
  assert.equal(
    (await PDFDocument.load(await merged.arrayBuffer())).getPageCount(),
    2
  );
  const rotated = await rotate(request({ file, rotation: '90' }));
  assert.equal(
    (await PDFDocument.load(await rotated.arrayBuffer()))
      .getPage(0)
      .getRotation().angle,
    90
  );
});

test('text to PDF round trip', async () => {
  const response = await fromText(request({ text: 'Toolverse sample' }));
  const file = new File([await response.blob()], 'sample.pdf', {
    type: 'application/pdf',
  });
  const result = await extract(request({ file }));
  assert.match((await result.json()).text, /Toolverse sample/);
});

import { POST as flatten } from '../src/app/api/pdf-flatten/route';
import { POST as compress } from '../src/app/api/pdf-compress/route';
import { POST as lock } from '../src/app/api/pdf-lock/route';
import { POST as unlock } from '../src/app/api/pdf-unlock/route';
import { POST as fromHtml } from '../src/app/api/html-to-pdf/route';
import { POST as fromMarkdown } from '../src/app/api/markdown-to-pdf/route';
import { GET as generate } from '../src/app/api/data/generate/route';

test('rotation and extraction reject partially invalid selections', async () => {
  const file = await fixture('A', 'B', 'C');
  for (const pages of ['1,5', '1-4', '2oops', '3-1', '']) {
    assert.equal((await rotate(request({ file, pages }))).status, 400);
    assert.equal((await split(request({ file, ranges: pages }))).status, 400);
  }
  const rotated = await rotate(
    request({ file, pages: 'odd', rotation: '-90' })
  );
  const pdf = await PDFDocument.load(await rotated.arrayBuffer());
  assert.deepEqual(
    pdf.getPages().map((p) => p.getRotation().angle),
    [270, 0, 270]
  );
});

test('flatten removes editable widgets and preserves visible content', async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  const field = pdf.getForm().createTextField('name');
  field.addToPage(page, { x: 20, y: 50, width: 200, height: 35 });
  field.setText('Test Person');
  const file = new File([Uint8Array.from(await pdf.save())], 'form.pdf', {
    type: 'application/pdf',
  });
  const response = await flatten(request({ file }));
  assert.equal(response.status, 200);
  const bytes = await response.arrayBuffer();
  const flat = await PDFDocument.load(bytes);
  assert.equal(flat.getForm().getFields().length, 0);
  const result = await extract(
    request({
      file: new File([bytes], 'flat.pdf', { type: 'application/pdf' }),
    })
  );
  assert.match((await result.json()).text, /Test Person/);
  assert.equal(
    (await flatten(request({ file: await fixture('plain') }))).status,
    422
  );
});

test('compression never grows the file and preserves all pages', async () => {
  const file = await fixture('A', 'B');
  for (const quality of ['low', 'medium', 'high']) {
    const result = await compress(request({ file, quality }));
    const bytes = await result.arrayBuffer();
    assert.ok(bytes.byteLength <= file.size);
    assert.equal((await PDFDocument.load(bytes)).getPageCount(), 2);
  }
});

test('protected file round trip with the supplied password', async () => {
  const file = await fixture('Apple', 'Pear');
  const password = 'Example-Test-1234';
  const encrypted = await lock(request({ file, userPassword: password }));
  assert.equal(encrypted.status, 200);
  const protectedFile = new File([await encrypted.blob()], 'locked.pdf', {
    type: 'application/pdf',
  });
  const result = await unlock(request({ file: protectedFile, password }));
  assert.equal(result.status, 200);
  const restored = await extract(
    request({
      file: new File([await result.blob()], 'restored.pdf', {
        type: 'application/pdf',
      }),
    })
  );
  assert.match((await restored.json()).text, /Apple[\s\S]+Pear/);
});

test('HTML and Markdown preserve headings and body text', async () => {
  for (const response of [
    await fromHtml(request({ html: '<h1>Title</h1><p>Body content</p>' })),
    await fromMarkdown(request({ markdown: '# Title\n\nBody content' })),
  ]) {
    assert.equal(response.status, 200);
    const file = new File([await response.blob()], 'out.pdf', {
      type: 'application/pdf',
    });
    const result = await extract(request({ file }));
    assert.match((await result.json()).text, /Title[\s\S]+Body content/i);
  }
});

test('generated data respects count and rejects invalid input', async () => {
  const response = await generate(new NextRequest('http://localhost/?count=3'));
  assert.equal((await response.json()).data.length, 3);
  assert.equal(
    (await generate(new NextRequest('http://localhost/?count=oops'))).status,
    400
  );
});
