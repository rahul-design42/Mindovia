const pdfParse = require('pdf-parse');

export const extractTextFromPdfBuffer = async (buffer: Buffer): Promise<string> => {
    try {
        const data = await pdfParse(buffer);
        return data.text;
    } catch (error: any) {
        throw new Error(`Failed to parse PDF buffer: ${error.message}`);
    }
};

export const extractTextFromPdfUrl = async (url: string): Promise<string> => {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        return await extractTextFromPdfBuffer(buffer);
    } catch (error: any) {
        throw new Error(`Failed to fetch and parse PDF from URL: ${error.message}`);
    }
};
