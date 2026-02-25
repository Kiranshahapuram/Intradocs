const express = require('express');
const { inviteEmployee, getMembers, removeMember } = require('./workspace.controller');
const { authenticate, adminOnly } = require('../../middleware/auth');

const router = express.Router();

router.post('/invite', authenticate, adminOnly, inviteEmployee);
router.get('/members', authenticate, getMembers);
router.delete('/members/:id', authenticate, adminOnly, removeMember);

module.exports = router;
