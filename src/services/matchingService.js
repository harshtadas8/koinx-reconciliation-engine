const Transaction = require('../models/Transaction');
const ReportItem = require('../models/ReportItem');

/**
 * Normalizes and checks equivalency between transaction types,
 * accounting for perspective shifts (e.g., transfers).
 * @param {String} userType 
 * @param {String} exchangeType 
 * @returns {Boolean}
 */
const isTypeMatch = (userType, exchangeType) => {
    if (userType === exchangeType) return true;
    
    // Map cross-perspective equivalents
    if (userType === 'TRANSFER_OUT' && exchangeType === 'TRANSFER_IN') return true;
    if (userType === 'TRANSFER_IN' && exchangeType === 'TRANSFER_OUT') return true;
    
    return false;
};

/**
 * Executes the core reconciliation algorithm to match and categorize transactions.
 * @param {ObjectId} runId 
 * @param {Object} tolerances - Configuration for timestamp and quantity variance.
 * @returns {Promise<Number>} - Total number of report items generated.
 */
const runMatchingEngine = async (runId, tolerances) => {
    const userTxs = await Transaction.find({ runId, source: 'user' });
    const exchangeTxs = await Transaction.find({ runId, source: 'exchange' });

    const reportItems = [];
    const matchedExchangeIds = new Set(); // Tracks consumed exchange records to prevent double-matching

    for (const userTx of userTxs) {
        let bestMatch = null;
        let isConflicting = false;

        for (const exTx of exchangeTxs) {
            if (matchedExchangeIds.has(exTx._id.toString())) continue;
            if (userTx.asset !== exTx.asset) continue;
            if (!isTypeMatch(userTx.type, exTx.type)) continue;

            const timeDiffSeconds = Math.abs(userTx.timestamp - exTx.timestamp) / 1000;
            if (timeDiffSeconds > tolerances.timestampToleranceSeconds) continue;

            // At this point, asset, type, and temporal proximity are validated.
            // Check quantity variance against configured tolerances.
            const qtyDiff = Math.abs(userTx.quantity - exTx.quantity);
            const acceptableVariance = userTx.quantity * tolerances.quantityTolerancePct;

            if (qtyDiff <= acceptableVariance) {
                bestMatch = exTx;
                isConflicting = false;
                break; // Exact match found within tolerances; terminate search
            } else {
                // Potential match identified, but quantity falls outside acceptable variance
                bestMatch = exTx;
                isConflicting = true;
            }
        }

        // Categorize based on match resolution
        if (bestMatch && !isConflicting) {
            matchedExchangeIds.add(bestMatch._id.toString());
            reportItems.push({
                runId,
                category: 'Matched',
                reason: 'Perfect match within all tolerances',
                userTransactionId: userTx._id,
                exchangeTransactionId: bestMatch._id
            });
        } else if (bestMatch && isConflicting) {
            matchedExchangeIds.add(bestMatch._id.toString());
            reportItems.push({
                runId,
                category: 'Conflicting',
                reason: `Amounts differ beyond ${tolerances.quantityTolerancePct * 100}% tolerance (User: ${userTx.quantity}, Exchange: ${bestMatch.quantity})`,
                userTransactionId: userTx._id,
                exchangeTransactionId: bestMatch._id
            });
        } else {
            reportItems.push({
                runId,
                category: 'Unmatched (User only)',
                reason: 'No corresponding exchange transaction found within time window',
                userTransactionId: userTx._id,
                exchangeTransactionId: null
            });
        }
    }

    // Identify orphaned exchange transactions
    for (const exTx of exchangeTxs) {
        if (!matchedExchangeIds.has(exTx._id.toString())) {
            reportItems.push({
                runId,
                category: 'Unmatched (Exchange only)',
                reason: 'No corresponding user transaction logged',
                userTransactionId: null,
                exchangeTransactionId: exTx._id
            });
        }
    }

    await ReportItem.insertMany(reportItems);

    return reportItems.length;
};

module.exports = { runMatchingEngine };