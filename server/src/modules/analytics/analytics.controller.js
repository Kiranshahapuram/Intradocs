const { pool } = require('../../config/db');

// GET /api/analytics/usage — Get workspace usage stats
async function getUsage(req, res) {
    try {
        const workspaceId = req.user.workspace_id;

        // Total documents
        const [docCount] = await pool.execute(
            'SELECT COUNT(*) as total FROM documents WHERE workspace_id = ?',
            [workspaceId]
        );

        // Ready documents
        const [readyCount] = await pool.execute(
            "SELECT COUNT(*) as total FROM documents WHERE workspace_id = ? AND status = 'ready'",
            [workspaceId]
        );

        // Total chunks
        const [chunkCount] = await pool.execute(
            `SELECT COUNT(*) as total FROM chunks c
       JOIN documents d ON c.document_id = d.id
       WHERE d.workspace_id = ?`,
            [workspaceId]
        );

        // Total users
        const [userCount] = await pool.execute(
            'SELECT COUNT(*) as total FROM users WHERE workspace_id = ?',
            [workspaceId]
        );

        // Total chats
        const [chatCount] = await pool.execute(
            'SELECT COUNT(*) as total FROM chats WHERE workspace_id = ?',
            [workspaceId]
        );

        // Total messages
        const [msgCount] = await pool.execute(
            `SELECT COUNT(*) as total FROM messages m
       JOIN chats c ON m.chat_id = c.id
       WHERE c.workspace_id = ?`,
            [workspaceId]
        );

        // Messages last 7 days
        const [recentMsgs] = await pool.execute(
            `SELECT DATE(m.created_at) as date, COUNT(*) as count
       FROM messages m
       JOIN chats c ON m.chat_id = c.id
       WHERE c.workspace_id = ? AND m.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
       GROUP BY DATE(m.created_at)
       ORDER BY date ASC`,
            [workspaceId]
        );

        res.json({
            stats: {
                total_documents: docCount[0].total,
                ready_documents: readyCount[0].total,
                total_chunks: chunkCount[0].total,
                total_users: userCount[0].total,
                total_chats: chatCount[0].total,
                total_messages: msgCount[0].total,
            },
            recent_activity: recentMsgs,
        });
    } catch (error) {
        console.error('Analytics error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// GET /api/analytics/popular-questions — Most asked questions
async function getPopularQuestions(req, res) {
    try {
        const [questions] = await pool.execute(
            `SELECT m.content, m.created_at
       FROM messages m
       JOIN chats c ON m.chat_id = c.id
       WHERE c.workspace_id = ? AND m.role = 'user'
       ORDER BY m.created_at DESC
       LIMIT 20`,
            [req.user.workspace_id]
        );

        res.json({ questions });
    } catch (error) {
        console.error('PopularQuestions error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = { getUsage, getPopularQuestions };
