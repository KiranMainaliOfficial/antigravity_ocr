import React, { useState, useEffect } from 'react';
import { Sparkles, FileSpreadsheet, Eye, Trash2, Layers, AlertCircle, RefreshCw } from 'lucide-react';
import axios from 'axios';

import StatsDashboard from './components/StatsDashboard';
import UploadZone from './components/UploadZone';
import SplitScreenReview from './components/SplitScreenReview';

const API_BASE_URL = 'http://localhost:5000';

export default function App() {
  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [records, setRecords] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [stats, setStats] = useState({ total: 0, processing: 0, approved: 0, failed: 0 });
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);

  // Show auto-dismiss toast
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const fetchBatches = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/batches`);
      setBatches(response.data.data);
    } catch (err) {
      console.error('Error fetching batches:', err);
    }
  };

  const fetchRecords = async (batchId = selectedBatchId) => {
    setLoading(true);
    try {
      const url = batchId 
        ? `${API_BASE_URL}/api/records?batchId=${batchId}`
        : `${API_BASE_URL}/api/records`;
      const response = await axios.get(url);
      setRecords(response.data.data);
    } catch (err) {
      console.error('Error fetching records:', err);
      showToast('Failed to load records', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Re-calculate statistics based on loaded records
  useEffect(() => {
    if (records) {
      const total = records.length;
      const processing = records.filter(r => r.status === 'pending' || r.status === 'processing').length;
      const approved = records.filter(r => r.approved).length;
      const failed = records.filter(r => r.status === 'failed').length;
      setStats({ total, processing, approved, failed });
    }
  }, [records]);

  // Load batches and records on mount
  useEffect(() => {
    fetchBatches();
    fetchRecords();
  }, []);

  // Poll for updates if any record is still processing
  useEffect(() => {
    const hasActiveJobs = records.some(r => r.status === 'pending' || r.status === 'processing');
    let interval = null;

    if (hasActiveJobs) {
      interval = setInterval(() => {
        fetchRecords(selectedBatchId);
        fetchBatches();
      }, 2500); // Poll every 2.5 seconds
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [records, selectedBatchId]);

  const handleBatchSelect = (batchId) => {
    setSelectedBatchId(batchId);
    fetchRecords(batchId);
  };

  const handleUploadStart = () => {
    showToast('Uploading files and starting PaddleOCR...', 'warning');
  };

  const handleUploadSuccess = (batchId) => {
    showToast('Batch uploaded. Running extraction...', 'success');
    setSelectedBatchId(batchId);
    fetchBatches();
    fetchRecords(batchId);
  };

  const handleUploadError = (errorMsg) => {
    showToast(errorMsg, 'error');
  };

  const handleSaveSuccess = (updatedRecord) => {
    showToast('Record verified and approved!', 'success');
    setSelectedRecord(null);
    fetchRecords(selectedBatchId);
  };

  const handleDeleteSuccess = (deletedId) => {
    showToast('Record deleted.', 'success');
    setSelectedRecord(null);
    fetchRecords(selectedBatchId);
  };

  const handleExportExcel = () => {
    if (records.length === 0) {
      showToast('No records available to export', 'error');
      return;
    }
    const url = `${API_BASE_URL}/api/excel/export${selectedBatchId ? `?batchId=${selectedBatchId}` : ''}`;
    window.open(url, '_blank');
    showToast('Generating and downloading Excel report...', 'success');
  };

  const handleDeleteRecordDirect = async (id, name) => {
    if (window.confirm(`Are you sure you want to delete ${name}?`)) {
      try {
        await axios.delete(`${API_BASE_URL}/api/records/${id}`);
        showToast('Record deleted successfully', 'success');
        fetchRecords(selectedBatchId);
      } catch (err) {
        console.error(err);
        showToast('Failed to delete record', 'error');
      }
    }
  };

  return (
    <div className="app-container">
      {/* Header Panel */}
      <header className="header">
        <div className="brand-section">
          <Sparkles className="brand-icon" size={32} />
          <div>
            <h1 className="brand-title">Bilingual NID Extractor</h1>
            <p className="brand-subtitle">MERN + PaddleOCR Document Pipeline</p>
          </div>
        </div>

        <div className="header-actions">
          <button 
            className="btn btn-secondary"
            onClick={() => {
              fetchBatches();
              fetchRecords(selectedBatchId);
              showToast('Refreshed data structures.', 'success');
            }}
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <button 
            className="btn btn-primary"
            onClick={handleExportExcel}
            disabled={records.length === 0}
          >
            <FileSpreadsheet size={16} /> Export to Excel
          </button>
        </div>
      </header>

      {/* Dashboard Stats */}
      <StatsDashboard stats={stats} />

      {/* Primary Workspace */}
      <div className="upload-wrapper">
        {/* Left Side: Upload & Batches */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <UploadZone 
            apiBaseUrl={API_BASE_URL}
            onUploadStart={handleUploadStart}
            onUploadSuccess={handleUploadSuccess}
            onUploadError={handleUploadError}
          />

          <div className="glass-card">
            <div className="batch-list-header">
              <h3 className="batch-list-title">Upload Batches</h3>
              <Layers size={18} className="text-secondary" />
            </div>

            <div className="batch-scroll">
              <div 
                className={`batch-item ${selectedBatchId === '' ? 'selected' : ''}`}
                onClick={() => handleBatchSelect('')}
              >
                <div className="batch-meta">
                  <span className="batch-name">All Uploads</span>
                  <span className="batch-date">View unified records history</span>
                </div>
              </div>

              {batches.map((batch, idx) => (
                <div 
                  key={batch._id} 
                  className={`batch-item ${selectedBatchId === batch._id ? 'selected' : ''}`}
                  onClick={() => handleBatchSelect(batch._id)}
                >
                  <div className="batch-meta">
                    <span className="batch-name">Batch #{batches.length - idx}</span>
                    <span className="batch-date">
                      {new Date(batch.createdAt).toLocaleDateString()} {new Date(batch.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="batch-progress-info">
                    <span className={`batch-status-badge ${batch.status}`}>
                      {batch.status}
                    </span>
                    <span className="batch-counts">
                      {batch.successCount + batch.failedCount}/{batch.totalCount} files
                    </span>
                  </div>
                </div>
              ))}

              {batches.length === 0 && (
                <div className="empty-state" style={{ padding: '1.5rem' }}>
                  <p style={{ fontSize: '0.85rem' }}>No upload batches yet</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Records Table */}
        <div className="glass-card records-container" style={{ flex: 1 }}>
          <div className="records-header">
            <div className="records-title-wrapper">
              <h3 className="batch-list-title">
                {selectedBatchId ? 'Batch Processing Records' : 'All Processed Records'}
              </h3>
              <span className="records-count-badge">
                {records.length} total
              </span>
            </div>
          </div>

          <div className="table-wrapper">
            <table className="records-table">
              <thead>
                <tr>
                  <th>Filename</th>
                  <th>Name (EN / NP)</th>
                  <th>Citizenship No.</th>
                  <th>NIN</th>
                  <th>Address (EN)</th>
                  <th>Status</th>
                  <th>Verification</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record._id} className={selectedRecord?._id === record._id ? 'selected' : ''}>
                    <td style={{ fontWeight: '600', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {record.originalName}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.9rem' }}>{record.nameEn || '-'}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{record.nameNe || '-'}</span>
                      </div>
                    </td>
                    <td>{record.citizenshipNo || '-'}</td>
                    <td>{record.nin || '-'}</td>
                    <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {record.addressEn || '-'}
                    </td>
                    <td>
                      <span className={`status-pill ${record.status}`}>
                        {record.status === 'processing' && (
                          <span className="animate-spin" style={{ display: 'inline-block', width: '8px', height: '8px', border: '1.5px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%' }}></span>
                        )}
                        {record.status}
                      </span>
                    </td>
                    <td>
                      <span className={`approval-badge ${record.approved ? 'approved' : 'pending'}`}>
                        {record.approved ? 'Approved' : 'Pending Review'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                        <button 
                          className="btn btn-secondary btn-icon-only" 
                          title="Review Record"
                          onClick={() => setSelectedRecord(record)}
                          disabled={record.status === 'pending' || record.status === 'processing'}
                        >
                          <Eye size={14} />
                        </button>
                        <button 
                          className="btn btn-danger btn-icon-only" 
                          title="Delete Record"
                          onClick={() => handleDeleteRecordDirect(record._id, record.originalName)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {records.length === 0 && !loading && (
                  <tr>
                    <td colSpan="8">
                      <div className="empty-state">
                        <AlertCircle className="empty-state-icon" size={32} />
                        <div>
                          <p style={{ fontWeight: '600' }}>No records found</p>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                            Upload documents using the staging area on the left to trigger PaddleOCR processing.
                          </p>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Split-screen Edit Panel Modal */}
      {selectedRecord && (
        <SplitScreenReview 
          record={selectedRecord}
          apiBaseUrl={API_BASE_URL}
          onClose={() => setSelectedRecord(null)}
          onSaveSuccess={handleSaveSuccess}
          onDeleteSuccess={handleDeleteSuccess}
        />
      )}

      {/* Toast Notification popup */}
      {toast && (
        <div className={`toast ${toast.type}`}>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
