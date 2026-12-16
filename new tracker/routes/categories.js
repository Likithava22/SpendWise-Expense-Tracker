const router = require('express').Router();
const auth = require('../middleware/auth');
const Category = require('../models/Category');

const DEFAULTS = ['Food', 'Transport', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Education', 'Other'];

// GET /api/categories  (defaults + user's own)
router.get('/categories', auth, async (req, res) => {
  const custom = await Category.find({ user: req.userId }).sort({ name: 1 });
  res.json([...new Set([...DEFAULTS, ...custom.map(c => c.name)])]);
});

// POST /api/categories
router.post('/categories', auth, async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Category name is required' });
    res.status(201).json(await Category.create({ user: req.userId, name }));
  } catch (err) {
    res.status(err.code === 11000 ? 409 : 400).json({ message: err.code === 11000 ? 'Category already exists' : err.message });
  }
});

module.exports = router;
