const express = require('express');
const cors = require('cors');
const path = require('path');
const scanRoutes = require('./routes/scanRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api', scanRoutes);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'ciscope' }));

module.exports = app;
