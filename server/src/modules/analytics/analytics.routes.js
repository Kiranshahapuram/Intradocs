const express = require('express');
const { getUsage, getPopularQuestions } = require('./analytics.controller');
const { authenticate, adminOnly } = require('../../middleware/auth');

const router = express.Router();

router.get('/usage', authenticate, adminOnly, getUsage);
router.get('/popular-questions', authenticate, adminOnly, getPopularQuestions);

module.exports = router;
