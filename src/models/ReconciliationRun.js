const mongoose = require('mongoose');

const reconciliationRunSchema = new mongoose.Schema({
    status: {
        type: String,
        enum: ['PENDING', 'COMPLETED', 'FAILED'],
        default: 'PENDING'
    },
    configUsed: {
        timestampToleranceSeconds: { type: Number, required: true },
        quantityTolerancePct: { type: Number, required: true }
    },
    errorMessage: {
        type: String
    }
}, { timestamps: true });

module.exports = mongoose.model('ReconciliationRun', reconciliationRunSchema);