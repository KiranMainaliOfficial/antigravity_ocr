const mongoose = require('mongoose');

const RecordSchema = new mongoose.Schema({
  batchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Batch',
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  filePath: {
    type: String,
    required: true
  },
  nameEn: {
    type: String,
    default: ''
  },
  nameNe: {
    type: String,
    default: ''
  },
  nin: {
    type: String,
    default: ''
  },
  citizenshipNo: {
    type: String,
    default: ''
  },
  dobBs: {
    type: String,
    default: ''
  },
  dobAd: {
    type: String,
    default: ''
  },
  gender: {
    type: String,
    default: ''
  },
  addressNe: {
    type: String,
    default: ''
  },
  addressEn: {
    type: String,
    default: ''
  },
  rawText: {
    type: String,
    default: ''
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending'
  },
  approved: {
    type: Boolean,
    default: false
  },
  errorMessage: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Record', RecordSchema);
