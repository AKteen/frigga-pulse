const express = require('express');
const { getStats } = require('../controllers/stats.controller');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, getStats);

module.exports = router;
