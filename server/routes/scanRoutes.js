const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { scanLog, demoScan } = require('../controllers/scanController');

const upload = multer({
  dest: path.join(__dirname, '../uploads/'),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

router.post('/scan', upload.single('file'), scanLog);
router.get('/demo', demoScan);

module.exports = router;
