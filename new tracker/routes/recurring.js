const router = require('express').Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const Recurring = require('../models/Recurring');
const Expense = require('../models/Expense');

router.get('/recurring', auth, async (req, res) => {
  res.json(await Recurring.find({ user: req.userId }).sort({ day: 1 }));
});

router.post('/recurring', auth, async (req, res) => {
  try {
    const { title, amount, category, day } = req.body;
    res.status(201).json(await Recurring.create({ user: req.userId, title, amount, category, day }));
  } catch (err) { res.status(400).json({ message: err.message }); }
});

router.delete('/recurring/:id', auth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  await Recurring.findOneAndDelete({ _id: req.params.id, user: req.userId });
  res.json({ message: 'Recurring expense removed' });
});

// Adds this month's recurring expenses whose day has come (runs when the dashboard opens)
router.post('/recurring/run', auth, async (req, res) => {
  const now = new Date();
  const ym = `${now.getFullYear()}-${now.getMonth() + 1}`;
  const due = await Recurring.find({ user: req.userId, lastAdded: { $ne: ym }, day: { $lte: now.getDate() } });
  for (const r of due) {
    await Expense.create({ user: req.userId, title: r.title, amount: r.amount, category: r.category,
      date: new Date(Date.UTC(now.getFullYear(), now.getMonth(), r.day)), note: 'Recurring' });
    r.lastAdded = ym; await r.save();
  }
  res.json({ added: due.length });
});

module.exports = router;
