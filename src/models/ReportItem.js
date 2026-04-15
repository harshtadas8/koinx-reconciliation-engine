const mongoose = require('mongoose');

const reportItemSchema = new mongoose.Schema({
    runId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ReconciliationRun',
        required: true,
        index: true
    },
    category: {
        type: String,
        enum: ['Matched', 'Conflicting', 'Unmatched (User only)', 'Unmatched (Exchange only)'],
        required: true
    },
    reason: {
        type: String,
        required: true
    },
    // We store references to the actual transactions (if they exist)
    userTransactionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Transaction',
        default: null
    },
    exchangeTransactionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Transaction',
        default: null
    }
}, { timestamps: true });

module.exports = mongoose.model('ReportItem', reportItemSchema);