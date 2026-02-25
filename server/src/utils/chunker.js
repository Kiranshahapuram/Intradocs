// Chunk text into overlapping segments for better retrieval
// chunkSize: ~500 tokens ≈ ~2000 characters
// overlapSize: ~100 tokens ≈ ~400 characters

const CHUNK_SIZE = 2000; // characters (~500 tokens)
const OVERLAP_SIZE = 400; // characters (~100 tokens)

function chunkText(text, pageNumber = 1) {
    const chunks = [];

    if (!text || text.trim().length === 0) return chunks;

    // Clean up whitespace
    const cleanText = text.replace(/\s+/g, ' ').trim();

    if (cleanText.length <= CHUNK_SIZE) {
        chunks.push({
            content: cleanText,
            pageNumber,
            chunkIndex: 0,
        });
        return chunks;
    }

    let start = 0;
    let chunkIndex = 0;

    while (start < cleanText.length) {
        let end = start + CHUNK_SIZE;

        // Try to break at sentence boundary
        if (end < cleanText.length) {
            const lastPeriod = cleanText.lastIndexOf('. ', end);
            const lastNewline = cleanText.lastIndexOf('\n', end);
            const breakPoint = Math.max(lastPeriod, lastNewline);

            if (breakPoint > start + CHUNK_SIZE * 0.5) {
                end = breakPoint + 1;
            }
        } else {
            end = cleanText.length;
        }

        const chunk = cleanText.slice(start, end).trim();
        if (chunk.length > 0) {
            chunks.push({
                content: chunk,
                pageNumber,
                chunkIndex,
            });
            chunkIndex++;
        }

        // Move start with overlap
        start = end - OVERLAP_SIZE;
        if (start <= chunks[chunks.length - 1]?.content?.length && chunkIndex > 0) {
            start = end - OVERLAP_SIZE;
        }

        // Prevent infinite loop
        if (start >= cleanText.length || end >= cleanText.length) break;
    }

    return chunks;
}

// Chunk multiple pages
function chunkPages(pages) {
    const allChunks = [];
    let globalIndex = 0;

    for (const page of pages) {
        const pageChunks = chunkText(page.text, page.pageNumber);
        for (const chunk of pageChunks) {
            allChunks.push({
                ...chunk,
                chunkIndex: globalIndex++,
            });
        }
    }

    return allChunks;
}

module.exports = { chunkText, chunkPages, CHUNK_SIZE, OVERLAP_SIZE };
