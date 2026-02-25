const { v4: uuidv4 } = require('uuid');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { pool } = require('../../config/db');
const { generateEmbedding } = require('../embeddings/embeddings.service');
const { searchSimilar } = require('../vector/vector.service');
require('dotenv').config();

// POST /api/chat/message — Send a message and get RAG response
async function sendMessage(req, res) {
    try {
        const { message, chatId } = req.body;

        if (!message || message.trim().length === 0) {
            return res.status(400).json({ error: 'Message is required' });
        }

        let activeChatId = chatId;

        // Create a new chat if no chatId provided
        if (!activeChatId) {
            activeChatId = uuidv4();
            const title = message.slice(0, 100);
            await pool.execute(
                'INSERT INTO chats (id, user_id, workspace_id, title) VALUES (?, ?, ?, ?)',
                [activeChatId, req.user.id, req.user.workspace_id, title]
            );
        }

        // Save user message
        const userMsgId = uuidv4();
        await pool.execute(
            'INSERT INTO messages (id, chat_id, role, content) VALUES (?, ?, ?, ?)',
            [userMsgId, activeChatId, 'user', message]
        );

        // Get chat history for context (last 10 messages)
        const [history] = await pool.execute(
            `SELECT role, content FROM messages 
       WHERE chat_id = ? 
       ORDER BY created_at DESC LIMIT 10`,
            [activeChatId]
        );
        const chatHistory = history.reverse();

        // RAG Pipeline
        let answer = '';
        let sources = [];

        try {
            // Step 1: Generate query embedding
            const queryEmbedding = await generateEmbedding(message);

            // Step 2: Search for similar chunks
            const results = await searchSimilar(queryEmbedding, req.user.workspace_id, 5);

            if (results.length > 0) {
                // Step 3: Build context from retrieved chunks
                const context = results
                    .map(
                        (r, i) =>
                            `[Source ${i + 1}: ${r.document_name}, Page ${r.page_number}]\n${r.content}`
                    )
                    .join('\n\n---\n\n');

                // Build conversation history string
                const historyStr = chatHistory
                    .slice(0, -1) // exclude current message
                    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
                    .join('\n');

                // Step 4: Send to Gemini LLM
                const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
                const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

                const prompt = `You are an AI assistant for a company. Answer questions ONLY using the provided context from company documents. If the answer is not found in the context, say "I couldn't find this information in the company documents."

Always mention which document and page your answer comes from.

${historyStr ? `CONVERSATION HISTORY:\n${historyStr}\n\n` : ''}CONTEXT FROM COMPANY DOCUMENTS:
${context}

USER QUESTION: ${message}

Provide a clear, helpful answer based ONLY on the context above. Include citations referencing the source documents.`;

                // Retry logic for generation to handle 429
                let result;
                let retries = 3;
                for (let i = 0; i < retries; i++) {
                    try {
                        result = await model.generateContent(prompt);
                        break;
                    } catch (err) {
                        if ((err.message.includes('429') || err.message.toLowerCase().includes('rate limit')) && i < retries - 1) {
                            const delay = 2000 * Math.pow(2, i);
                            console.warn(`Chat rate limit hit. Retrying in ${delay}ms...`);
                            await new Promise(r => setTimeout(r, delay));
                        } else {
                            throw err;
                        }
                    }
                }
                answer = result.response.text();

                // Build sources array for citations
                sources = results.map((r) => ({
                    document_name: r.document_name,
                    document_id: r.document_id,
                    page_number: r.page_number,
                    content_preview: r.content.slice(0, 200) + '...',
                    similarity: Math.round(r.similarity * 100) / 100,
                }));
            } else {
                answer =
                    'I couldn\'t find any relevant information in the company documents. Please make sure documents have been uploaded and processed.';
            }
        } catch (aiError) {
            console.error('AI processing error:', aiError.message);
            answer =
                'I\'m unable to process your question right now. Please check that the Gemini API key is configured correctly.';
        }

        // Save assistant message with sources
        const assistantMsgId = uuidv4();
        await pool.execute(
            'INSERT INTO messages (id, chat_id, role, content, sources) VALUES (?, ?, ?, ?, ?)',
            [assistantMsgId, activeChatId, 'assistant', answer, JSON.stringify(sources)]
        );

        // Update chat timestamp
        await pool.execute('UPDATE chats SET updated_at = NOW() WHERE id = ?', [activeChatId]);

        res.json({
            chatId: activeChatId,
            message: {
                id: assistantMsgId,
                role: 'assistant',
                content: answer,
                sources,
            },
        });
    } catch (error) {
        console.error('Chat error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// GET /api/chat/conversations — List user's conversations
async function getConversations(req, res) {
    try {
        const [chats] = await pool.execute(
            `SELECT c.id, c.title, c.created_at, c.updated_at,
              (SELECT COUNT(*) FROM messages WHERE chat_id = c.id) as message_count
       FROM chats c
       WHERE c.user_id = ? AND c.workspace_id = ?
       ORDER BY c.updated_at DESC`,
            [req.user.id, req.user.workspace_id]
        );

        res.json({ conversations: chats });
    } catch (error) {
        console.error('GetConversations error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// GET /api/chat/history/:chatId — Get messages for a chat
async function getChatHistory(req, res) {
    try {
        const { chatId } = req.params;

        // Verify chat belongs to user
        const [chats] = await pool.execute(
            'SELECT id FROM chats WHERE id = ? AND user_id = ? AND workspace_id = ?',
            [chatId, req.user.id, req.user.workspace_id]
        );

        if (chats.length === 0) {
            return res.status(404).json({ error: 'Chat not found' });
        }

        const [messages] = await pool.execute(
            'SELECT id, role, content, sources, created_at FROM messages WHERE chat_id = ? ORDER BY created_at ASC',
            [chatId]
        );

        // Parse sources JSON
        const parsed = messages.map((m) => ({
            ...m,
            sources: m.sources ? (typeof m.sources === 'string' ? JSON.parse(m.sources) : m.sources) : [],
        }));

        res.json({ messages: parsed });
    } catch (error) {
        console.error('GetHistory error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// DELETE /api/chat/:chatId — Delete a conversation
async function deleteChat(req, res) {
    try {
        const { chatId } = req.params;

        const [result] = await pool.execute(
            'DELETE FROM chats WHERE id = ? AND user_id = ? AND workspace_id = ?',
            [chatId, req.user.id, req.user.workspace_id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Chat not found' });
        }

        res.json({ message: 'Chat deleted successfully' });
    } catch (error) {
        console.error('DeleteChat error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = { sendMessage, getConversations, getChatHistory, deleteChat };
