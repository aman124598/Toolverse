import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument } from 'pdf-lib';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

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
    const originalSize = arrayBuffer.byteLength;

    const pdf = await PDFDocument.load(arrayBuffer);
    const form = pdf.getForm();
    if (!form.getFields().length) {
      return NextResponse.json({ error: 'No interactive form fields found.' }, { status: 422 });
    }
    form.flatten();
    const pdfBytes = await pdf.save();

    const newSize = pdfBytes.byteLength;

    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="flattened_${file.name}"`,
        'X-Original-Size': originalSize.toString(),
        'X-Flattened-Size': newSize.toString(),
        'X-Page-Count': pdf.getPageCount().toString(),
      },
    });

  } catch (error) {
    console.error('PDF flatten error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: `Failed to flatten PDF: ${message}` },
      { status: 500 }
    );
  }
}
