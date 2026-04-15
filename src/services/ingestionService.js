const fs = require('fs');
const csv = require('csv-parser');
const Transaction = require('../models/Transaction');

/**
 * Streams a CSV file, sanitizes row data, and performs a bulk insert into MongoDB.
 * Invalid rows are caught, logged, and skipped to ensure partial success on dirty datasets.
 * * @param {String} filePath - Local path to the uploaded CSV file.
 * @param {String} source - Origin of the data ('user' or 'exchange').
 * @param {ObjectId} runId - The UUID for the current reconciliation run.
 * @returns {Promise<Object>} - Statistics containing inserted and skipped row counts.
 */
const ingestCSV = (filePath, source, runId) => {
    return new Promise((resolve, reject) => {
        const validTransactions = [];
        const skippedRows = [];
        let rowCount = 0;

        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (row) => {
                rowCount++;
                try {
                    // Dynamically locate the ID column to bypass hidden BOM (Byte Order Mark) characters
                    const idKey = Object.keys(row).find(key => key.toLowerCase().includes('id'));
                    const originalId = row[idKey];
                    
                    const timestamp = new Date(row.timestamp || row.date);
                    const type = row.type ? row.type.trim().toUpperCase() : null;
                    const asset = row.asset ? row.asset.trim().toUpperCase() : null;
                    const quantity = parseFloat(row.quantity || row.amount);
                    const price = (row.price || row.price_usd) ? parseFloat(row.price || row.price_usd) : null;
                    const fee = row.fee ? parseFloat(row.fee) : 0;

                    // Strict Validation Guardrails
                    if (!originalId) throw new Error("Missing transaction ID");
                    if (isNaN(timestamp.getTime())) throw new Error("Invalid or missing timestamp");
                    if (!type) throw new Error("Missing transaction type");
                    if (!asset) throw new Error("Missing asset ticker");
                    if (isNaN(quantity) || quantity < 0) throw new Error("Invalid or negative quantity");

                    validTransactions.push({
                        source,
                        originalId,
                        timestamp,
                        type,
                        asset,
                        quantity,
                        price,
                        fee,
                        runId
                    });
                } catch (error) {
                    // Push invalid data to an array for auditing rather than dropping it silently
                    skippedRows.push({
                        rowNumber: rowCount,
                        rowData: row,
                        reason: error.message
                    });
                }
            })
            .on('end', async () => {
                try {
                    // Execute bulk insert for performance
                    if (validTransactions.length > 0) {
                        await Transaction.insertMany(validTransactions); 
                    }

                    // Console output required by assignment parameters
                    if (skippedRows.length > 0) {
                        console.warn(`\n[WARNING] Skipped ${skippedRows.length} invalid rows in ${source} data:`);
                        skippedRows.forEach(skip => {
                            console.warn(`Row ${skip.rowNumber}: ${skip.reason} ->`, skip.rowData);
                        });
                    }

                    resolve({
                        source,
                        inserted: validTransactions.length,
                        skipped: skippedRows.length,
                        skippedDetails: skippedRows
                    });
                } catch (dbError) {
                    reject(dbError);
                }
            })
            .on('error', (error) => {
                reject(error);
            });
    });
};

module.exports = { ingestCSV };