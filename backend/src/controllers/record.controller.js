const Record = require('../models/Record');
const Batch = require('../models/Batch');
const fs = require('fs');
const path = require('path');

// Get all records (optionally filtered by batchId)
exports.getRecords = async (req, res, next) => {
  try {
    const { batchId } = req.query;
    const filter = {};
    if (batchId) {
      filter.batchId = batchId;
    }

    const records = await Record.find(filter).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: records.length,
      data: records
    });
  } catch (error) {
    next(error);
  }
};

// Get a single record by ID
exports.getRecordById = async (req, res, next) => {
  try {
    const record = await Record.findById(req.params.id);
    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }
    res.status(200).json({
      success: true,
      data: record
    });
  } catch (error) {
    next(error);
  }
};

// Update record fields (Manual corrections)
exports.updateRecord = async (req, res, next) => {
  try {
    const record = await Record.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Record updated successfully',
      data: record
    });
  } catch (error) {
    next(error);
  }
};

// Approve record
exports.approveRecord = async (req, res, next) => {
  try {
    const { approved } = req.body;
    const record = await Record.findByIdAndUpdate(
      req.params.id,
      { approved: approved !== undefined ? approved : true },
      { new: true }
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }

    res.status(200).json({
      success: true,
      message: record.approved ? 'Record approved successfully' : 'Record status reverted to pending review',
      data: record
    });
  } catch (error) {
    next(error);
  }
};

// Delete a record and its uploaded file
exports.deleteRecord = async (req, res, next) => {
  try {
    const record = await Record.findById(req.params.id);
    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Record not found'
      });
    }

    // Delete the file from local storage if it exists
    if (fs.existsSync(record.filePath)) {
      try {
        fs.unlinkSync(record.filePath);
      } catch (err) {
        console.error(`Failed to delete file: ${record.filePath}`, err);
      }
    }

    // Adjust Batch counts
    const batch = await Batch.findById(record.batchId);
    if (batch) {
      batch.totalCount = Math.max(0, batch.totalCount - 1);
      if (record.status === 'completed') {
        batch.successCount = Math.max(0, batch.successCount - 1);
      } else if (record.status === 'failed') {
        batch.failedCount = Math.max(0, batch.failedCount - 1);
      }
      await batch.save();
    }

    await record.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Record and associated file deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// List all batches
exports.getBatches = async (req, res, next) => {
  try {
    const batches = await Batch.find().sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: batches.length,
      data: batches
    });
  } catch (error) {
    next(error);
  }
};

// Get specific batch status
exports.getBatchById = async (req, res, next) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) {
      return res.status(404).json({
        success: false,
        message: 'Batch not found'
      });
    }
    res.status(200).json({
      success: true,
      data: batch
    });
  } catch (error) {
    next(error);
  }
};
