import fs from 'fs';
import pdf from 'pdf-parse';

export interface ExtractedPdfResult {
  text: string;
  pageCount: number;
  info: any;
}

export class PdfService {
  private static cleanExtractedText(rawText: string): string {
    return rawText
      .replace(/\r\n/g, '\n')
      .replace(/\t/g, ' ')
      .replace(/[ ]{2,}/g, ' ')
      .trim();
  }

  /**
   * Best-effort PDF text extraction for optional rawText storage; scanned/image-only PDFs return "".
   */
  static async tryExtractTextFromFile(filePath: string): Promise<string> {
    if (!fs.existsSync(filePath)) {
      throw { statusCode: 404, message: 'CV PDF dosyası diskte bulunamadı.' };
    }

    try {
      const dataBuffer = fs.readFileSync(filePath);
      const data = await pdf(dataBuffer);
      const cleanText = this.cleanExtractedText(data.text || '');
      return cleanText.length >= 50 ? cleanText : '';
    } catch {
      return '';
    }
  }

  /**
   * Reads a PDF file from disk, parses text, and checks validity.
   */
  static async extractTextFromFile(filePath: string): Promise<ExtractedPdfResult> {
    if (!fs.existsSync(filePath)) {
      throw { statusCode: 404, message: 'CV PDF dosyası diskte bulunamadı.' };
    }

    const dataBuffer = fs.readFileSync(filePath);
    return this.extractTextFromBuffer(dataBuffer);
  }

  /**
   * Extracts text from a PDF Buffer and validates length and readability.
   */
  static async extractTextFromBuffer(buffer: Buffer): Promise<ExtractedPdfResult> {
    try {
      const data = await pdf(buffer);
      const cleanText = this.cleanExtractedText(data.text || '');

      // Check if extractable text is empty or inadequate (< 50 chars)
      // This indicates a scanned / image-only PDF without OCR text layer
      if (cleanText.length < 50) {
        throw {
          statusCode: 422,
          message:
            'Yüklenen PDF dosyasından metin çıkarılamadı. Bu dosya taranmış veya salt görüntü (resim) tabanlı bir PDF olabilir. Sistemde şu anda OCR katmanı bulunmamaktadır. Lütfen metin seçilebilir (dijital/aranabilir) bir PDF yükleyin.'
        };
      }

      return {
        text: cleanText,
        pageCount: data.numpages || 1,
        info: data.info || {}
      };
    } catch (error: any) {
      if (error.statusCode) {
        throw error;
      }
      throw {
        statusCode: 400,
        message: `PDF dosyası işlenirken hata oluştu: ${error.message || 'Geçersiz veya bozuk PDF dosyası.'}`
      };
    }
  }
}
