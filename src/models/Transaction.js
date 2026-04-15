const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
    source: {
        type: String,
        enum: ['user', 'exchange'],
        required: true,
        index: true // We index this because we will frequently filter by source
    },
    originalId: { 
        type: String, 
        required: true 
    },
    timestamp: { 
        type: Date, 
        required: true,
        index: true // Indexed for fast time-window proximity matching
    },
    type: { 
        type: String, 
        required: true,
        uppercase: true // Standardize (e.g., 'buy' becomes 'BUY')
    },
    asset: { 
        type: String, 
        required: true,
        uppercase: true // Standardize (e.g., 'btc' becomes 'BTC')
    },
    quantity: { 
        type: Number, 
        required: true 
    },
    price: { 
        type: Number 
    },
    fee: { 
        type: Number,
        default: 0 
    },
    // We store the runId so we know which reconciliation run imported this data
    runId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ReconciliationRun',
        required: true
    }
}, { timestamps: true });

module.exports = mongoose.model('Transaction', transactionSchema);