const router = require('express').Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const Expense = require('../models/Expense');

const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const uid = req => new mongoose.Types.ObjectId(req.userId);

// GET /api/expenses?search=&category=&from=&to=   (view, search, filter)
router.get('/expenses', auth, async (req, res) => {
  try {
    const { search, category, from, to } = req.query;
    const filter = { user: req.userId };
    if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };
    if (category) filter.category = category;
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(from);
      if (to) { const end = new Date(to); end.setHours(23, 59, 59, 999); filter.date.$lte = end; }
    }
    res.json(await Expense.find(filter).sort({ date: -1 }));
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// POST /api/expense
router.post('/expense', auth, async (req, res) => {
  try {
    const { title, amount, category, date, note } = req.body;
    const expense = await Expense.create({ user: req.userId, title, amount, category, date, note });
    res.status(201).json(expense);
  } catch (err) { res.status(400).json({ message: err.message }); }
});

// GET /api/expense/total
router.get('/expense/total', auth, async (req, res) => {
  const [r] = await Expense.aggregate([
    { $match: { user: uid(req) } },
    { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }
  ]);
  res.json({ total: r ? r.total : 0, count: r ? r.count : 0 });
});

// GET /api/expense/monthly
router.get('/expense/monthly', auth, async (req, res) => {
  const data = await Expense.aggregate([
    { $match: { user: uid(req) } },
    { $group: { _id: { year: { $year: '$date' }, month: { $month: '$date' } }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { '_id.year': -1, '_id.month': -1 } }
  ]);
  res.json(data.map(d => ({ year: d._id.year, month: d._id.month, total: d.total, count: d.count })));
});

// GET /api/expense/category
router.get('/expense/category', auth, async (req, res) => {
  const data = await Expense.aggregate([
    { $match: { user: uid(req) } },
    { $group: { _id: '$category', total: { $sum: '$amount' } } },
    { $sort: { total: -1 } }
  ]);
  res.json(data.map(d => ({ category: d._id, total: d.total })));
});

// PUT /api/expense/:id
router.put('/expense/:id', auth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  try {
    const { title, amount, category, date, note } = req.body;
    const updated = await Expense.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { title, amount, category, date, note },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Expense not found' });
    res.json(updated);
  } catch (err) { res.status(400).json({ message: err.message }); }
});

// DELETE /api/expense/:id
router.delete('/expense/:id', auth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const deleted = await Expense.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!deleted) return res.status(404).json({ message: 'Expense not found' });
  res.json({ message: 'Expense deleted' });
});

module.exports = router;
