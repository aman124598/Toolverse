import { selectedPages } from '@/lib/pdf-pages';
import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument, degrees } from 'pdf-lib';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const rotation = parseInt(formData.get('rotation') as string || '90');
    const pages = String(formData.get('pages') ?? 'all').trim();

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

    // Validate rotation angle - must be a multiple of 90
    if (rotation % 90 !== 0) {
      return NextResponse.json(
        { error: 'Rotation must be a multiple of 90 degrees (0, 90, 180, 270, -90, etc.)' },
        { status: 400 }
      );
    }

    // Normalize rotation to 0-360 range
    const normalizedRotation = ((rotation % 360) + 360) % 360;

    if (normalizedRotation === 0) {
      return NextResponse.json(
        { error: 'Rotation of 0 degrees has no effect' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(arrayBuffer);
    const allPages = pdfDoc.getPages();
    const totalPages = allPages.length;

    // Parse page selection with range support
    const pageIndices = pages === 'all' ? pdfDoc.getPageIndices()
      : selectedPages(pages, totalPages, true).map(page => page - 1);

    if (pageIndices.length === 0) {
      return NextResponse.json(
        { error: 'No valid pages specified for rotation' },
        { status: 400 }
      );
    }

    // Apply rotation
    let rotatedCount = 0;
    for (const index of pageIndices) {
      if (index >= 0 && index < allPages.length) {
        const page = allPages[index];
        const currentRotation = page.getRotation().angle;
        page.setRotation(degrees((currentRotation + normalizedRotation) % 360));
        rotatedCount++;
      }
    }

    pdfDoc.setModificationDate(new Date());

    const pdfBytes = await pdfDoc.save();

    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="rotated_${file.name}"`,
        'X-Total-Pages': totalPages.toString(),
        'X-Rotated-Pages': rotatedCount.toString(),
        'X-Rotation-Degrees': normalizedRotation.toString(),
      },
    });

  } catch (error) {
    console.error('PDF rotate error:', error);
    return NextResponse.json(
      { error: 'Failed to rotate PDF. Please try again.' },
      { status: 500 }
    );
  }
}
