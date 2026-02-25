const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

// Parse a document file and extract text
async function parseFile(filePath, fileType) {
    const ext = fileType.replace('.', '').toLowerCase();

    switch (ext) {
        case 'pdf':
            return await parsePDF(filePath);
        case 'docx':
            return await parseDOCX(filePath);
        case 'txt':
            return parseTXT(filePath);
        default:
            throw new Error(`Unsupported file type: ${ext}`);
    }
}

async function parsePDF(filePath) {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);

    // Split by pages if possible
    const pages = [];
    const text = data.text;

    // Simple page splitting heuristic — split by form feed or large gaps
    const rawPages = text.split(/\f/);
    rawPages.forEach((pageText, index) => {
        const trimmed = pageText.trim();
        if (trimmed.length > 0) {
            pages.push({ text: trimmed, pageNumber: index + 1 });
        }
    });

    // If no page breaks found, treat entire text as page 1
    if (pages.length === 0 && text.trim().length > 0) {
        pages.push({ text: text.trim(), pageNumber: 1 });
    }

    return pages;
}

async function parseDOCX(filePath) {
    const result = await mammoth.extractRawText({ path: filePath });
    const text = result.value.trim();

    if (text.length === 0) return [];

    // DOCX doesn't have natural page breaks — return as single "page"
    return [{ text, pageNumber: 1 }];
}

function parseTXT(filePath) {
    const text = fs.readFileSync(filePath, 'utf-8').trim();

    if (text.length === 0) return [];

    return [{ text, pageNumber: 1 }];
}

module.exports = { parseFile };
