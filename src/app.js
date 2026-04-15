require('dotenv').config();
const express = require('express');
const connectDB = require('./config/db');
const reconciliationRoutes = require('./routes/reconciliationRoutes');

// Initialize database connection
connectDB();

const app = express();

// Middleware
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'Engine is running smooth' });
});

// API Routes
app.use('/reconcile', reconciliationRoutes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Reconciliation Engine running on port ${PORT}`);
});