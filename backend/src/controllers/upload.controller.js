const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data'); // Mapped inside axios or we can load standard form-data (we'll check if we need to install form-data package, or if we can use native Blob/FormData in newer node)
// Note: axios itself supports form-data when we construct it. Let's install 'form-data' or use native FormData since Node 18 has it, or let's use the 'form-data' package which is extremely robust. 
// Wait, we can install 'form-data' package or construct it. Let's install 'form-data' as a dependency, or construct it. Let's add it to dependencies to be safe, or we can use the native FormData that Node 18+ provides.
// Let's use form-data npm package. Let's add it to package.json dependencies later.

const Batch = require('../models/Batch');
const Record = require('../models/Record');

const processSingleRecord = async (recordId, filePath) => {
  const record = await Record.findById(recordId);
  if (!record) return;

  try {
    record.status = 'processing';
    await record.save();

    // Prepare multi-part form data
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath), {
      filename: record.originalName
    });

    const ocrServiceUrl = `${process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8000'}/ocr`;
    console.log(`Calling OCR Service for ${record.originalName} at ${ocrServiceUrl}`);

    const response = await axios.post(ocrServiceUrl, form, {
      headers: {
        ...form.getHeaders()
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity
    });

    const data = response.data;

    // Update record with OCR results
    record.nameEn = data.name_en || '';
    record.nameNe = data.name_ne || '';
    record.nin = data.nin || '';
    record.citizenshipNo = data.citizenship_no || '';
    record.dobBs = data.dob_bs || '';
    record.dobAd = data.dob_ad || '';
    record.gender = data.gender || '';
    record.addressNe = data.address_ne || '';
    record.addressEn = data.address_en || '';
    record.rawText = data.raw_text || '';
    record.status = 'completed';
    await record.save();

    // Increment success count in batch
    await Batch.findByIdAndUpdate(record.batchId, {
      $inc: { successCount: 1 }
    });

    console.log(`Successfully processed OCR for: ${record.originalName}`);
  } catch (error) {
    console.error(`OCR processing failed for ${record.originalName}:`, error.message);
    record.status = 'failed';
    record.errorMessage = error.response?.data?.detail || error.message || 'OCR Service failed';
    await record.save();

    // Increment failed count in batch
    await Batch.findByIdAndUpdate(record.batchId, {
      $inc: { failedCount: 1 }
    });
  }
};

const processBatchQueue = async (batchId, records) => {
  // Process sequentially to not overload the OCR microservice
  for (const record of records) {
    await processSingleRecord(record._id, record.filePath);
  }

  // Update batch status to completed when done
  await Batch.findByIdAndUpdate(batchId, {
    status: 'completed'
  });
  console.log(`Batch ${batchId} processing completed.`);
};

exports.uploadBatch = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded. Please upload at least one image or PDF.'
      });
    }

    // 1. Create a Batch
    const batch = new Batch({
      totalCount: req.files.length,
      successCount: 0,
      failedCount: 0,
      status: 'processing'
    });
    await batch.save();

    // 2. Create Record for each file
    const records = [];
    for (const file of req.files) {
      const record = new Record({
        batchId: batch._id,
        originalName: file.originalname,
        filePath: file.path,
        status: 'pending'
      });
      await record.save();
      records.push(record);
    }

    // 3. Start processing queue in background
    processBatchQueue(batch._id, records);

    // 4. Return immediately to client
    res.status(202).json({
      success: true,
      message: 'Batch uploaded successfully and processing has started.',
      batchId: batch._id,
      totalCount: records.length,
      records: records.map(r => ({
        id: r._id,
        name: r.originalName,
        status: r.status
      }))
    });
  } catch (error) {
    next(error);
  }
};
