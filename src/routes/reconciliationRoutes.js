const express = require('express');
const multer = require('multer');
const router = express.Router();

const { 
    triggerReconciliation, 
    getFullReport, 
    getSummary, 
    getUnmatched 
} = require('../controllers/reconciliationController');

// Configure temporary local storage for CSV uploads
const upload = multer({ dest: 'uploads/' });

// Core execution route (expects multipart/form-data)
router.post('/', upload.fields([
    { name: 'user_file', maxCount: 1 },
    { name: 'exchange_file', maxCount: 1 }
]), triggerReconciliation);

// Reporting routes
router.get('/report/:runId', getFullReport);
router.get('/report/:runId/summary', getSummary);
router.get('/report/:runId/unmatched', getUnmatched);

module.exports = router;