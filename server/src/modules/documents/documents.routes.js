const express = require('express');
const { uploadDocument, getDocuments, deleteDocument } = require('./documents.controller');
const { authenticate, adminOnly } = require('../../middleware/auth');

const router = express.Router();

router.post('/upload', authenticate, adminOnly, uploadDocument);
router.get('/', authenticate, getDocuments);
router.delete('/:id', authenticate, adminOnly, deleteDocument);

module.exports = router;
