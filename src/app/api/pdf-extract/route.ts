import { selectedPages } from '@/lib/pdf-pages';
import { PDFParse } from 'pdf-parse';
import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument } from 'pdf-lib';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const pageRange = formData.get('pageRange') as string || '';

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

    let numPages = 0;
    let info: Record<string, string> = {};
    let text = '';
    let wordCount = 0;
    let charCount = 0;

    try {
      // Load PDF with pdf-lib to get metadata
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      numPages = pdfDoc.getPageCount();

      // Gather page dimensions
      const pages = pdfDoc.getPages();
      const pageSizes = pages.map((page, idx) => {
        const { width, height } = page.getSize();
        return {
          page: idx + 1,
          width: Math.round(width * 100) / 100,
          height: Math.round(height * 100) / 100,
          orientation: width > height ? 'landscape' : 'portrait',
        };
      });

      info = {
        Title: pdfDoc.getTitle() || file.name.replace('.pdf', ''),
        Author: pdfDoc.getAuthor() || '',
        Subject: pdfDoc.getSubject() || '',
        Creator: pdfDoc.getCreator() || '',
        Producer: pdfDoc.getProducer() || '',
        CreationDate: pdfDoc.getCreationDate()?.toISOString() || '',
        ModificationDate: pdfDoc.getModificationDate()?.toISOString() || '',
      };

      const partial = pageRange.trim() && pageRange.trim() !== 'all'
        ? selectedPages(pageRange, numPages) : undefined;
      if (partial && !partial.length) {
        return NextResponse.json({ error: 'Invalid page range.' }, { status: 400 });
      }
      const parser = new PDFParse({ data: new Uint8Array(arrayBuffer) });
      try {
        const result = await parser.getText({ partial });
        text = result.pages.map(page => page.text.trim()).join('\n\n');
      } finally {
        await parser.destroy();
      }
      if (!text.trim()) {
        return NextResponse.json({
          error: 'No selectable text found. Scanned pages need OCR before conversion.',
        }, { status: 422 });
      }

      // Calculate statistics
      const trimmedText = text.trim();
      wordCount = trimmedText ? trimmedText.split(/\s+/).filter(w => w.length > 0).length : 0;
      charCount = trimmedText.length;

      return NextResponse.json({
        success: true,
        text: trimmedText,
        numPages,
        info,
        stats: {
          wordCount,
          characterCount: charCount,
          lineCount: trimmedText.split('\n').length,
          fileSize: file.size,
          fileSizeFormatted: formatFileSize(file.size),
        },
        pageSizes,
      });

    } catch (loadError) {
      console.error('PDF load error:', loadError);
      return NextResponse.json(
        { error: 'Failed to load PDF. The file may be corrupted or password-protected.' },
        { status: 400 }
      );
    }

  } catch (error) {
    console.error('PDF extraction error:', error);
    return NextResponse.json(
      { error: 'Failed to process PDF. Please try again.' },
      { status: 500 }
    );
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
