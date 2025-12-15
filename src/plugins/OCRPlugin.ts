import { registerPlugin } from '@capacitor/core';

export interface OCRResult {
    rawText: string;
    amount?: string | null;
    transactionId?: string | null;
}

export interface OCRPluginStruct {
    detectText(options: { image?: string, base64Image?: string }): Promise<OCRResult>;
    checkSharedImage(): Promise<{ base64: string } | void>; // Returns object if found, or undefined
}

const OCR = registerPlugin<OCRPluginStruct>('OCR');

export default OCR;
