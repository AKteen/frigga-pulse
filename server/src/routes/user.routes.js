const express = require('express');
const { getEngineers } = require('../controllers/auth.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, requireRole('admin'), getEngineers);

module.exports = router;
