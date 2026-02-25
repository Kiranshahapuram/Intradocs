const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { pool } = require('../../config/db');

// POST /api/workspace/invite — Admin invites an employee
async function inviteEmployee(req, res) {
    try {
        const { email, name, password } = req.body;

        if (!email || !name || !password) {
            return res.status(400).json({ error: 'Email, name, and password are required' });
        }

        // Check if email exists
        const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(409).json({ error: 'Email already registered' });
        }

        // Create employee in admin's workspace
        const userId = uuidv4();
        const passwordHash = await bcrypt.hash(password, 12);

        await pool.execute(
            'INSERT INTO users (id, email, password_hash, name, role, workspace_id) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, email, passwordHash, name, 'employee', req.user.workspace_id]
        );

        res.status(201).json({
            message: 'Employee invited successfully',
            user: { id: userId, email, name, role: 'employee' },
        });
    } catch (error) {
        console.error('Invite error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// GET /api/workspace/members — List workspace members
async function getMembers(req, res) {
    try {
        const [members] = await pool.execute(
            'SELECT id, email, name, role, created_at FROM users WHERE workspace_id = ? ORDER BY created_at ASC',
            [req.user.workspace_id]
        );

        res.json({ members });
    } catch (error) {
        console.error('GetMembers error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// DELETE /api/workspace/members/:id — Remove member (admin only)
async function removeMember(req, res) {
    try {
        const { id } = req.params;

        // Can't remove yourself
        if (id === req.user.id) {
            return res.status(400).json({ error: 'Cannot remove yourself' });
        }

        // Only remove from same workspace
        const [rows] = await pool.execute(
            'DELETE FROM users WHERE id = ? AND workspace_id = ? AND role != ?',
            [id, req.user.workspace_id, 'admin']
        );

        if (rows.affectedRows === 0) {
            return res.status(404).json({ error: 'Member not found or cannot be removed' });
        }

        res.json({ message: 'Member removed successfully' });
    } catch (error) {
        console.error('RemoveMember error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = { inviteEmployee, getMembers, removeMember };
