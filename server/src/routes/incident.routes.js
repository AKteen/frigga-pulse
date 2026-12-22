const express = require('express');
const {
  create,
  list,
  getById,
  assign,
  updateStatus,
  getUpdates,
  addComment,
} = require('../controllers/incident.controller');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', list);
router.post('/', create);
router.get('/:id', getById);
router.patch('/:id/assign', requireRole('admin'), assign);
router.patch('/:id/status', updateStatus);
router.get('/:id/updates', getUpdates);
router.post('/:id/updates', addComment);

module.exports = router;
