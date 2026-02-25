const https = require('https');
require('dotenv').config();

const API_KEY = process.env.GEMINI_API_KEY;

// Helper to make HTTPS requests to Gemini REST API
function makeRequest(path, data) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'generativelanguage.googleapis.com',
            path: `${path}?key=${API_KEY}`,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        };

        const req = https.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(body);
                    if (res.statusCode >= 200 && res.statusCode < 300) {
                        resolve(json);
                    } else {
                        const error = new Error(json.error?.message || `HTTP ${res.statusCode}: ${body}`);
                        error.statusCode = res.statusCode;
                        reject(error);
                    }
                } catch (e) {
                    reject(new Error(`Failed to parse response: ${body}`));
                }
            });
        });

        req.on('error', reject);
        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

// Robust call with retries and fallback
async function callWithRetry(texts, options = { maxRetries: 5, baseDelay: 5000 }) {
    // Confirmed model name from model list
    const config = { model: 'gemini-embedding-001', version: 'v1beta' };

    let lastError;
    const isBatch = Array.isArray(texts);

    // Note: models/gemini-embedding-001 supports embedContent
    const path = `/${config.version}/models/${config.model}:embedContent`;

    for (let i = 0; i < options.maxRetries; i++) {
        try {
            if (isBatch) {
                // Manually handle the batch with significant staggering to avoid 429s (RPM limit)
                const results = [];
                for (let j = 0; j < texts.length; j++) {
                    const res = await makeRequest(path, {
                        content: { parts: [{ text: texts[j] }] }
                    });
                    results.push(res.embedding.values);
                    // 1 second pause between individual requests in a batch
                    if (j < texts.length - 1) {
                        await new Promise(r => setTimeout(r, 1000));
                    }
                }
                return results;
            } else {
                const result = await makeRequest(path, {
                    content: { parts: [{ text: texts }] }
                });
                return result.embedding.values;
            }
        } catch (error) {
            lastError = error;
            const is429 = error.statusCode === 429 || error.message.toLowerCase().includes('rate limit');

            if (is429) {
                // Exponential backoff: 5s, 10s, 20s, 40s, 80s
                const delay = options.baseDelay * Math.pow(2, i);
                console.warn(`[REST] Rate limit (429) hit. Retrying in ${delay / 1000}s... (Attempt ${i + 1}/${options.maxRetries})`);
                await new Promise(r => setTimeout(r, delay));
                continue;
            }

            throw error;
        }
    }
    throw lastError || new Error('All attempts failed for gemini-embedding-001.');
}

async function generateEmbedding(text) {
    if (!text) return null;
    return await callWithRetry(text);
}

async function generateEmbeddings(texts) {
    if (!texts || texts.length === 0) return [];

    const allEmbeddings = [];
    // Small batches of 5 to stay well under RPM limits
    const batchSize = 5;

    for (let i = 0; i < texts.length; i += batchSize) {
        const batchTexts = texts.slice(i, i + batchSize);
        console.log(`📡 Processing batch ${i / batchSize + 1}...`);
        const batchResults = await callWithRetry(batchTexts);
        allEmbeddings.push(...batchResults);

        if (i + batchSize < texts.length) {
            // Wait 5 seconds between batches of 5
            await new Promise((resolve) => setTimeout(resolve, 5000));
        }
    }

    return allEmbeddings;
}

module.exports = { generateEmbedding, generateEmbeddings };
