const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { pool } = require('../../config/db');

// POST /api/auth/register — Admin registration (creates workspace + user)
async function register(req, res) {
    try {
        const { email, password, name, companyName } = req.body;

        if (!email || !password || !name || !companyName) {
            return res.status(400).json({ error: 'All fields are required: email, password, name, companyName' });
        }

        // Check if email already exists
        const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(409).json({ error: 'Email already registered' });
        }

        // Create workspace
        const workspaceId = uuidv4();
        await pool.execute(
            'INSERT INTO workspaces (id, company_name, created_by) VALUES (?, ?, ?)',
            [workspaceId, companyName, null]
        );

        // Create admin user
        const userId = uuidv4();
        const passwordHash = await bcrypt.hash(password, 12);
        await pool.execute(
            'INSERT INTO users (id, email, password_hash, name, role, workspace_id) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, email, passwordHash, name, 'admin', workspaceId]
        );

        // Update workspace created_by
        await pool.execute('UPDATE workspaces SET created_by = ? WHERE id = ?', [userId, workspaceId]);

        // Generate JWT
        const token = jwt.sign({ userId, workspaceId, role: 'admin' }, process.env.JWT_SECRET, {
            expiresIn: '7d',
        });

        res.status(201).json({
            message: 'Account created successfully',
            token,
            user: { id: userId, email, name, role: 'admin', workspace_id: workspaceId },
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// POST /api/auth/login
async function login(req, res) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        const [rows] = await pool.execute(
            'SELECT id, email, password_hash, name, role, workspace_id FROM users WHERE email = ?',
            [email]
        );

        if (rows.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const user = rows[0];
        const isValid = await bcrypt.compare(password, user.password_hash);

        if (!isValid) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { userId: user.id, workspaceId: user.workspace_id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            token,
            user: { id: user.id, email: user.email, name: user.name, role: user.role, workspace_id: user.workspace_id },
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// GET /api/auth/me — Get current user
async function getMe(req, res) {
    try {
        const [workspaces] = await pool.execute(
            'SELECT company_name FROM workspaces WHERE id = ?',
            [req.user.workspace_id]
        );

        res.json({
            user: {
                ...req.user,
                company_name: workspaces[0]?.company_name || null,
            },
        });
    } catch (error) {
        console.error('GetMe error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = { register, login, getMe };
