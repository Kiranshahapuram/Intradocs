const express = require('express');
const { sendMessage, getConversations, getChatHistory, deleteChat } = require('./chat.controller');
const { authenticate } = require('../../middleware/auth');

const router = express.Router();

router.post('/message', authenticate, sendMessage);
router.get('/conversations', authenticate, getConversations);
router.get('/history/:chatId', authenticate, getChatHistory);
router.delete('/:chatId', authenticate, deleteChat);

module.exports = router;
