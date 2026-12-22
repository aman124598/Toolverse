import { NextRequest, NextResponse } from 'next/server';
import { decryptPDF } from 'cryptpdf';
import { PDFDocument } from 'pdf-lib';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const password = formData.get('password') as string || '';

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
    let sourceBytes = new Uint8Array(arrayBuffer);

    // Strategy: Try AES-256 decryption first, then fall back to prior pdf-lib behavior
    let sourcePdf: PDFDocument | null = null;
    let unlockMethod = 'none';

    // Step 1: Try decrypting Toolverse-encrypted PDFs
    if (password) {
      try {
        const decryptedBytes = await decryptPDF(sourceBytes, password);
        sourceBytes = new Uint8Array(decryptedBytes);
        sourcePdf = await PDFDocument.load(sourceBytes, {
          ignoreEncryption: false,
        });
        unlockMethod = 'aes-256-password';
      } catch {
        // Password didn't work or file is not in this encryption format
        sourcePdf = null;
      }
    }

    // Step 2: Try loading without any password (might not be encrypted, or permissions-only lock)
    if (!sourcePdf) {
      try {
        sourcePdf = await PDFDocument.load(sourceBytes, {
          ignoreEncryption: false,
        });
        unlockMethod = 'no-encryption';
      } catch {
        sourcePdf = null;
      }
    }

    if (!sourcePdf) {
      return NextResponse.json({
        error: 'Check your password. This PDF may also use an unsupported format.',
      }, { status: 400 });
    }

    const pdfBytes = sourceBytes;
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="unlocked_${file.name}"`,
        'X-Page-Count': sourcePdf.getPageCount().toString(),
        'X-Unlock-Method': unlockMethod,
        'X-Original-Size': arrayBuffer.byteLength.toString(),
        'X-Unlocked-Size': pdfBytes.byteLength.toString(),
      },
    });

  } catch (error) {
    console.error('PDF unlock error:', error);
    return NextResponse.json(
      { error: 'Failed to unlock PDF. Please try again.' },
      { status: 500 }
    );
  }
}
