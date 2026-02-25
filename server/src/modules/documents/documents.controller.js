const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { pool } = require('../../config/db');
const { processDocument } = require('../../jobs/documentProcessor');

// Multer storage config
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../../../uploads'));
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 }, // 20MB max
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.pdf', '.docx', '.txt'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only PDF, DOCX, and TXT files are allowed'));
        }
    },
}).single('document');

// POST /api/documents/upload
async function uploadDocument(req, res) {
    upload(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ error: err.message });
        }
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        try {
            const docId = uuidv4();
            const ext = path.extname(req.file.originalname).toLowerCase();

            await pool.execute(
                `INSERT INTO documents (id, workspace_id, filename, original_name, file_type, file_size, status, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, 'processing', ?)`,
                [
                    docId,
                    req.user.workspace_id,
                    req.file.filename,
                    req.file.originalname,
                    ext.replace('.', ''),
                    req.file.size,
                    req.user.id,
                ]
            );

            // Process document asynchronously (in-process)
            processDocument(docId, req.file.filename, ext, req.user.workspace_id).catch((error) => {
                console.error(`Document processing failed for ${docId}:`, error);
            });

            res.status(201).json({
                message: 'Document uploaded and processing started',
                document: {
                    id: docId,
                    filename: req.file.originalname,
                    status: 'processing',
                },
            });
        } catch (error) {
            console.error('Upload error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });
}

// GET /api/documents — List documents for workspace
async function getDocuments(req, res) {
    try {
        const [documents] = await pool.execute(
            `SELECT d.id, d.original_name, d.file_type, d.file_size, d.status, d.created_at,
              u.name as uploaded_by_name,
              (SELECT COUNT(*) FROM chunks WHERE document_id = d.id) as chunk_count
       FROM documents d
       JOIN users u ON d.uploaded_by = u.id
       WHERE d.workspace_id = ?
       ORDER BY d.created_at DESC`,
            [req.user.workspace_id]
        );

        res.json({ documents });
    } catch (error) {
        console.error('GetDocuments error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

// DELETE /api/documents/:id — Delete a document (admin only)
async function deleteDocument(req, res) {
    try {
        const { id } = req.params;

        // Verify document belongs to workspace
        const [docs] = await pool.execute(
            'SELECT id, filename FROM documents WHERE id = ? AND workspace_id = ?',
            [id, req.user.workspace_id]
        );

        if (docs.length === 0) {
            return res.status(404).json({ error: 'Document not found' });
        }

        // Delete from DB (cascade deletes chunks)
        await pool.execute('DELETE FROM documents WHERE id = ?', [id]);

        // Try to delete file from disk
        const fs = require('fs');
        const filePath = path.join(__dirname, '../../../uploads', docs[0].filename);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        res.json({ message: 'Document deleted successfully' });
    } catch (error) {
        console.error('DeleteDocument error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = { uploadDocument, getDocuments, deleteDocument };
