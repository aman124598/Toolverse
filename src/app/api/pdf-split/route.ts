import { selectedPages } from '@/lib/pdf-pages';
import JSZip from 'jszip';
import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument } from 'pdf-lib';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const ranges = formData.get('ranges') as string; // e.g., "1-5,8,10-12"
    const mode = formData.get('mode') as string || 'ranges'; // 'ranges', 'every-n', 'individual'
    const everyN = Number(formData.get('everyN') ?? 1);

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (file.type !== 'application/pdf') {
      return NextResponse.json({ error: 'File must be a PDF' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)}MB` },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const sourcePdf = await PDFDocument.load(arrayBuffer);
    const totalPages = sourcePdf.getPageCount();

    if (totalPages === 0) {
      return NextResponse.json({ error: 'PDF has no pages' }, { status: 400 });
    }

    if (mode === 'individual' || mode === 'every-n') {
      const size = mode === 'individual' ? 1 : everyN;
      if (!Number.isSafeInteger(size) || size < 1) {
        return NextResponse.json({ error: 'Invalid group size' }, { status: 400 });
      }
      const archive = new JSZip();
      for (let start = 0; start < totalPages; start += size) {
        const end = Math.min(start + size, totalPages);
        const part = await PDFDocument.create();
        const indices = Array.from({ length: end - start }, (_, i) => start + i);
        const pages = await part.copyPages(sourcePdf, indices);
        pages.forEach(page => part.addPage(page));
        copyMetadata(sourcePdf, part);
        archive.file(`pages-${start + 1}-${end}.pdf`, await part.save());
      }
      const zip = await archive.generateAsync({ type: 'arraybuffer' });
      return new NextResponse(zip, {
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': 'attachment; filename="split.zip"',
        },
      });
    }

    // Default: ranges mode
    if (!ranges) {
      return NextResponse.json({ error: 'No page ranges specified' }, { status: 400 });
    }

    const pageNumbers = selectedPages(ranges, totalPages);

    if (pageNumbers.length === 0) {
      return NextResponse.json({ error: 'No valid pages in the specified range' }, { status: 400 });
    }

    // Create new PDF with selected pages
    const newPdf = await PDFDocument.create();
    const pageIndices = pageNumbers.map(n => n - 1); // Convert to 0-based
    const pages = await newPdf.copyPages(sourcePdf, pageIndices);
    pages.forEach((page) => newPdf.addPage(page));

    // Copy metadata
    copyMetadata(sourcePdf, newPdf);
    const pdfBytes = await newPdf.save();

    // Sanitize the range string for filename
    const safeRanges = ranges.replace(/[^0-9,\-]/g, '').substring(0, 50);

    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="split_pages_${safeRanges}.pdf"`,
        'X-Original-Pages': totalPages.toString(),
        'X-Split-Pages': pageNumbers.length.toString(),
      },
    });

  } catch (error) {
    console.error('PDF split error:', error);
    return NextResponse.json(
      { error: 'Failed to split PDF. Please try again.' },
      { status: 500 }
    );
  }
}

function copyMetadata(source: PDFDocument, target: PDFDocument) {
  const title = source.getTitle();
  const author = source.getAuthor();
  const subject = source.getSubject();
  if (title) target.setTitle(title);
  if (author) target.setAuthor(author);
  if (subject) target.setSubject(subject);
  target.setProducer('Toolverse PDF Splitter');
  target.setCreator('Toolverse');
  target.setCreationDate(new Date());
}
