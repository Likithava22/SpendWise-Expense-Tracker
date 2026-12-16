const router = require('express').Router();
const bcrypt = require('bcryptjs');
const auth = require('../middleware/auth');
const User = require('../models/User');

// GET /api/profile
router.get('/profile', auth, async (req, res) => {
  res.json(await User.findById(req.userId).select('-password'));
});

// PUT /api/profile  (name, monthlyBudget, optional password change)
router.put('/profile', auth, async (req, res) => {
  try {
    const { name, monthlyBudget, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.userId);
    if (name) user.name = name;
    if (monthlyBudget !== undefined) user.monthlyBudget = Number(monthlyBudget) || 0;
    if (newPassword) {
      if (!(await bcrypt.compare(currentPassword || '', user.password)))
        return res.status(400).json({ message: 'Current password is wrong' });
      if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
      user.password = await bcrypt.hash(newPassword, 10);
    }
    await user.save();
    res.json({ message: 'Profile saved', user: { name: user.name, email: user.email, monthlyBudget: user.monthlyBudget } });
  } catch (err) { res.status(400).json({ message: err.message }); }
});

module.exports = router;
