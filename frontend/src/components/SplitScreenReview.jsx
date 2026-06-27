import React, { useState, useEffect } from 'react';
import { X, Check, ArrowLeft, ArrowRight, Trash2, ShieldAlert } from 'lucide-react';
import axios from 'axios';

export default function SplitScreenReview({ record, apiBaseUrl, onClose, onSaveSuccess, onDeleteSuccess }) {
  const [formData, setFormData] = useState({
    nameEn: '',
    nameNe: '',
    nin: '',
    citizenshipNo: '',
    dobBs: '',
    dobAd: '',
    gender: '',
    addressEn: '',
    addressNe: '',
  });
  const [showRawText, setShowRawText] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (record) {
      setFormData({
        nameEn: record.nameEn || '',
        nameNe: record.nameNe || '',
        nin: record.nin || '',
        citizenshipNo: record.citizenshipNo || '',
        dobBs: record.dobBs || '',
        dobAd: record.dobAd || '',
        gender: record.gender || '',
        addressEn: record.addressEn || '',
        addressNe: record.addressNe || '',
      });
    }
  }, [record]);

  if (!record) return null;

  // Extract filename from path (compatible with Windows & Linux paths)
  const filename = record.filePath.split(/[/\\]/).pop();
  const fileUrl = `${apiBaseUrl}/uploads/${filename}`;
  const isPdf = record.originalName.toLowerCase().endsWith('.pdf');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSave = async (approve = true) => {
    setSaving(true);
    try {
      // Update fields
      await axios.put(`${apiBaseUrl}/api/records/${record._id}`, formData);
      
      // Update approval status
      const response = await axios.put(`${apiBaseUrl}/api/records/${record._id}/approve`, {
        approved: approve
      });
      
      onSaveSuccess(response.data.data);
    } catch (err) {
      console.error(err);
      alert('Failed to save record changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (window.confirm(`Are you sure you want to delete ${record.originalName}?`)) {
      try {
        await axios.delete(`${apiBaseUrl}/api/records/${record._id}`);
        onDeleteSuccess(record._id);
      } catch (err) {
        console.error(err);
        alert('Failed to delete record.');
      }
    }
  };

  return (
    <div className="split-screen-backdrop">
      <div className="split-screen-modal">
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-secondary)' }}>
              NID Verification Panel
            </span>
            <span className="modal-title">{record.originalName}</span>
          </div>
          <button className="modal-close" onClick={onClose}>
            <X size={24} />
          </button>
        </div>

        {/* Content Area */}
        <div className="modal-content">
          {/* Left Side: Document Preview */}
          <div className="preview-pane">
            {isPdf ? (
              <iframe 
                src={fileUrl} 
                className="preview-file" 
                title="PDF Document Viewer"
                style={{ width: '100%', height: '100%', border: 'none' }}
              />
            ) : (
              <img src={fileUrl} alt="NID Document View" className="preview-file" />
            )}
          </div>

          {/* Right Side: Verification Form */}
          <div className="form-pane">
            <h4 className="form-section-title">Identity Fields</h4>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Name (English)</label>
                <input 
                  type="text" 
                  name="nameEn" 
                  value={formData.nameEn} 
                  onChange={handleInputChange} 
                  className="form-input" 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Name (Nepali)</label>
                <input 
                  type="text" 
                  name="nameNe" 
                  value={formData.nameNe} 
                  onChange={handleInputChange} 
                  className="form-input" 
                  style={{ fontFamily: 'var(--font-secondary)' }}
                />
              </div>
              <div className="form-group">
                <label className="form-label">National Identity No (NIN)</label>
                <input 
                  type="text" 
                  name="nin" 
                  value={formData.nin} 
                  onChange={handleInputChange} 
                  className="form-input" 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Citizenship Number</label>
                <input 
                  type="text" 
                  name="citizenshipNo" 
                  value={formData.citizenshipNo} 
                  onChange={handleInputChange} 
                  className="form-input" 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Date of Birth (B.S.)</label>
                <input 
                  type="text" 
                  name="dobBs" 
                  value={formData.dobBs} 
                  onChange={handleInputChange} 
                  className="form-input" 
                  placeholder="YYYY/MM/DD"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Date of Birth (A.D.)</label>
                <input 
                  type="text" 
                  name="dobAd" 
                  value={formData.dobAd} 
                  onChange={handleInputChange} 
                  className="form-input" 
                  placeholder="YYYY/MM/DD"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Gender</label>
                <select 
                  name="gender" 
                  value={formData.gender} 
                  onChange={handleInputChange} 
                  className="form-select"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <h4 className="form-section-title" style={{ marginTop: '1rem' }}>Address Fields</h4>
            <div className="form-grid">
              <div className="form-group full-width">
                <label className="form-label">Address (English)</label>
                <input 
                  type="text" 
                  name="addressEn" 
                  value={formData.addressEn} 
                  onChange={handleInputChange} 
                  className="form-input" 
                />
              </div>
              <div className="form-group full-width">
                <label className="form-label">Address (Nepali)</label>
                <input 
                  type="text" 
                  name="addressNe" 
                  value={formData.addressNe} 
                  onChange={handleInputChange} 
                  className="form-input" 
                />
              </div>
            </div>

            {/* Collapsible Raw Text */}
            <div style={{ marginTop: '1rem' }}>
              <button 
                type="button"
                className="btn btn-secondary" 
                onClick={() => setShowRawText(!showRawText)}
                style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
              >
                {showRawText ? 'Hide Raw OCR Text' : 'Show Raw OCR Text'}
              </button>
              {showRawText && (
                <textarea 
                  readOnly 
                  value={record.rawText} 
                  className="form-input" 
                  style={{ width: '100%', height: '100px', marginTop: '0.5rem', fontSize: '0.8rem', fontFamily: 'monospace', resize: 'vertical' }}
                />
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="modal-footer">
          <button className="btn btn-danger" onClick={handleDelete}>
            <Trash2 size={16} /> Delete Record
          </button>
          
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button 
              className="btn btn-secondary" 
              onClick={() => handleSave(false)} 
              disabled={saving}
            >
              Save As Draft
            </button>
            <button 
              className="btn btn-success" 
              onClick={() => handleSave(true)} 
              disabled={saving}
            >
              <Check size={16} /> Approve & Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
