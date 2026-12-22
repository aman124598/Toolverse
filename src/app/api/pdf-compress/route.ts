import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument, PDFDict } from 'pdf-lib';

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB for compress (larger files benefit more)

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const quality = formData.get('quality') as string || 'medium';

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

    // Preserve document-level structures such as outlines and AcroForms.
    const pdf = await PDFDocument.load(arrayBuffer, { updateMetadata: false });
    const totalPages = pdf.getPageCount();
    if (quality !== 'high') {
      const info = pdf.context.lookup(pdf.context.trailerInfo.Info);
      if (info instanceof PDFDict) {
        for (const key of info.keys()) {
          if (quality === 'low' || !['/Title', '/Author'].includes(key.toString())) {
            info.delete(key);
          }
        }
      }
    }
    const optimized = await pdf.save({ useObjectStreams: true, updateFieldAppearances: false });
    const pdfBytes = optimized.length < originalSize ? optimized : new Uint8Array(arrayBuffer);
    const compressedSize = pdfBytes.byteLength;
    const savings = originalSize > 0 ? Math.round((1 - compressedSize / originalSize) * 100) : 0;
    const compressionRatio = originalSize > 0 ? (originalSize / compressedSize).toFixed(2) : '1.00';

    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="compressed_${file.name}"`,
        'X-Original-Size': originalSize.toString(),
        'X-Compressed-Size': compressedSize.toString(),
        'X-Savings-Percent': savings.toString(),
        'X-Compression-Ratio': compressionRatio,
        'X-Page-Count': totalPages.toString(),
        'X-Quality': quality,
      },
    });

  } catch (error) {
    console.error('PDF compress error:', error);
    return NextResponse.json(
      { error: 'Failed to compress PDF. Please try again.' },
      { status: 500 }
    );
  }
}
