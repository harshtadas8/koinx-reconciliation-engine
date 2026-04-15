const fs = require('fs');
const mongoose = require('mongoose');

const ReconciliationRun = require('../models/ReconciliationRun');
const ReportItem = require('../models/ReportItem'); 
const { ingestCSV } = require('../services/ingestionService');
const { runMatchingEngine } = require('../services/matchingService');

const triggerReconciliation = async (req, res) => {
    try {
        const timestampToleranceSeconds = req.body?.timestampToleranceSeconds || process.env.TIMESTAMP_TOLERANCE_SECONDS || 300;
        const quantityTolerancePct = req.body?.quantityTolerancePct || process.env.QUANTITY_TOLERANCE_PCT || 0.01;

        // Validate multipart file uploads
        if (!req.files || !req.files['user_file'] || !req.files['exchange_file']) {
            return res.status(400).json({ error: "Both 'user_file' and 'exchange_file' are required in the form data." });
        }

        const userFilePath = req.files['user_file'][0].path;
        const exchangeFilePath = req.files['exchange_file'][0].path;

        // Initialize a new reconciliation run state
        const newRun = await ReconciliationRun.create({
            status: 'PENDING',
            configUsed: {
                timestampToleranceSeconds,
                quantityTolerancePct
            }
        });

        console.log(`\n--- Starting Reconciliation Run ID: ${newRun._id} ---`);

        // Process CSV ingestion streams
        const userStats = await ingestCSV(userFilePath, 'user', newRun._id);
        const exchangeStats = await ingestCSV(exchangeFilePath, 'exchange', newRun._id);

        console.log(`Ingestion complete. Running Matching Engine...`);

        // Execute core matching algorithm
        const totalProcessed = await runMatchingEngine(newRun._id, newRun.configUsed);

        // Finalize run state
        newRun.status = 'COMPLETED';
        await newRun.save();

        // Clean up temporary upload files
        fs.unlinkSync(userFilePath);
        fs.unlinkSync(exchangeFilePath);

        console.log(`Matching complete! Processed ${totalProcessed} total report items.`);

        res.status(200).json({
            message: "Reconciliation completed successfully",
            runId: newRun._id,
            ingestionStats: {
                user: { inserted: userStats.inserted, skipped: userStats.skipped },
                exchange: { inserted: exchangeStats.inserted, skipped: exchangeStats.skipped }
            },
            matchingStatus: "Completed",
            reportItemsGenerated: totalProcessed
        });

    } catch (error) {
        console.error("Reconciliation execution failed:", error);
        res.status(500).json({ error: "Internal server error", details: error.message });
    }
};

const getFullReport = async (req, res) => {
    try {
        const { runId } = req.params;
        const report = await ReportItem.find({ runId })
            .populate('userTransactionId')
            .populate('exchangeTransactionId');
            
        if (!report.length) {
            return res.status(404).json({ error: "No report found for this Run ID" });
        }
        
        res.status(200).json(report);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getSummary = async (req, res) => {
    try {
        const { runId } = req.params;
        
        // Utilize MongoDB aggregation for efficient category counting
        const summary = await ReportItem.aggregate([
           { $match: { runId: new mongoose.Types.ObjectId(runId) } },
           { $group: { _id: "$category", count: { $sum: 1 } } }
        ]);

        if (!summary.length) {
            return res.status(404).json({ error: "No report found for this Run ID" });
        }

        const formattedSummary = {
            runId,
            counts: {}
        };
        
        summary.forEach(item => {
            formattedSummary.counts[item._id] = item.count;
        });

        res.status(200).json(formattedSummary);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getUnmatched = async (req, res) => {
    try {
        const { runId } = req.params;
        
        const unmatched = await ReportItem.find({ 
            runId, 
            category: { $regex: /Unmatched/i } 
        })
        .populate('userTransactionId')
        .populate('exchangeTransactionId');

        res.status(200).json(unmatched);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = { 
    triggerReconciliation, 
    getFullReport, 
    getSummary, 
    getUnmatched 
};