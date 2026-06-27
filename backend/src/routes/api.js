const express = require('express');
const router = express.Router();

const upload = require('../middleware/upload');
const uploadController = require('../controllers/upload.controller');
const recordController = require('../controllers/record.controller');
const excelController = require('../controllers/excel.controller');

// Upload batch endpoint
router.post('/upload', upload.array('files'), uploadController.uploadBatch);

// Records CRUD endpoints
router.get('/records', recordController.getRecords);
router.get('/records/:id', recordController.getRecordById);
router.put('/records/:id', recordController.updateRecord);
router.put('/records/:id/approve', recordController.approveRecord);
router.delete('/records/:id', recordController.deleteRecord);

// Batches endpoints
router.get('/batches', recordController.getBatches);
router.get('/batches/:id', recordController.getBatchById);

// Excel export endpoint
router.get('/excel/export', excelController.exportToExcel);

module.exports = router;
