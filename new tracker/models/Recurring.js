const mongoose = require('mongoose');
const recurringSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 1 },
  category: { type: String, required: true },
  day: { type: Number, required: true, min: 1, max: 28 },   // day of month to add it
  lastAdded: { type: String, default: '' }                  // "YYYY-M" of last auto-add
});
module.exports = mongoose.model('Recurring', recurringSchema);
