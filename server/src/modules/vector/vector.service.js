const { pool } = require('../../config/db');

// Cosine similarity between two vectors
function cosineSimilarity(a, b) {
    if (a.length !== b.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;

    return dotProduct / denominator;
}

// Search for similar vectors in a workspace
async function searchSimilar(queryEmbedding, workspaceId, topK = 5) {
    // Get all chunks for this workspace that have embeddings
    const [chunks] = await pool.execute(
        `SELECT c.id, c.document_id, c.content, c.page_number, c.chunk_index, c.embedding,
            d.original_name as document_name
     FROM chunks c
     JOIN documents d ON c.document_id = d.id
     WHERE d.workspace_id = ? AND d.status = 'ready' AND c.embedding IS NOT NULL`,
        [workspaceId]
    );

    if (chunks.length === 0) return [];

    // Calculate similarity for each chunk
    const scored = chunks.map((chunk) => {
        const embedding = typeof chunk.embedding === 'string' ? JSON.parse(chunk.embedding) : chunk.embedding;
        const similarity = cosineSimilarity(queryEmbedding, embedding);
        return {
            id: chunk.id,
            document_id: chunk.document_id,
            document_name: chunk.document_name,
            content: chunk.content,
            page_number: chunk.page_number,
            similarity,
        };
    });

    // Sort by similarity (descending) and take top K
    scored.sort((a, b) => b.similarity - a.similarity);
    return scored.slice(0, topK);
}

module.exports = { cosineSimilarity, searchSimilar };
