const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { pool } = require('../config/db');
const { parseFile } = require('../utils/parser');
const { chunkPages } = require('../utils/chunker');
const { generateEmbeddings } = require('../modules/embeddings/embeddings.service');

// Process a single document: parse → chunk → embed → store
async function processDocument(documentId, filename, fileType, workspaceId) {
    const filePath = path.join(__dirname, '../../uploads', filename);

    try {
        console.log(`📄 Processing document: ${filename} (${documentId})`);

        // Step 1: Parse file
        console.log('  → Step 1: Parsing file...');
        const pages = await parseFile(filePath, fileType);

        if (pages.length === 0) {
            throw new Error('No text content found in document');
        }

        console.log(`  → Found ${pages.length} page(s)`);

        // Step 2: Chunk text
        console.log('  → Step 2: Chunking text...');
        const chunks = chunkPages(pages);
        console.log(`  → Created ${chunks.length} chunk(s)`);

        if (chunks.length === 0) {
            throw new Error('No chunks generated from document');
        }

        // Step 3: Generate embeddings
        console.log('  → Step 3: Generating embeddings...');
        const texts = chunks.map((c) => c.content);
        let embeddings;

        try {
            embeddings = await generateEmbeddings(texts);
        } catch (embeddingError) {
            console.warn('  ⚠️  Embedding generation failed (API key may not be set). Storing chunks without embeddings.');
            embeddings = chunks.map(() => null);
        }

        // Step 4: Store chunks in database
        console.log('  → Step 4: Storing chunks...');
        for (let i = 0; i < chunks.length; i++) {
            const chunkId = uuidv4();
            const embedding = embeddings[i] ? JSON.stringify(embeddings[i]) : null;

            await pool.execute(
                'INSERT INTO chunks (id, document_id, content, page_number, chunk_index, embedding) VALUES (?, ?, ?, ?, ?, ?)',
                [chunkId, documentId, chunks[i].content, chunks[i].pageNumber, chunks[i].chunkIndex, embedding]
            );
        }

        // Step 5: Mark document as ready
        await pool.execute('UPDATE documents SET status = ? WHERE id = ?', ['ready', documentId]);

        console.log(`✅ Document processed successfully: ${filename} (${chunks.length} chunks)`);
        return { success: true, chunkCount: chunks.length };
    } catch (error) {
        console.error(`❌ Document processing failed: ${filename}`, error.message);

        // Mark as failed
        await pool.execute('UPDATE documents SET status = ? WHERE id = ?', ['failed', documentId]);

        throw error;
    }
}

module.exports = { processDocument };
