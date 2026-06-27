import React, { useState, useRef } from 'react';
import { UploadCloud, File, X, Sparkles } from 'lucide-react';
import axios from 'axios';

export default function UploadZone({ apiBaseUrl, onUploadStart, onUploadSuccess, onUploadError }) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      addFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      addFiles(Array.from(e.target.files));
    }
  };

  const addFiles = (files) => {
    const validExtensions = ['.jpg', '.jpeg', '.png', '.pdf'];
    const filteredFiles = files.filter(file => {
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      return validExtensions.includes(ext);
    });

    if (filteredFiles.length === 0) {
      onUploadError('Please select valid files (.jpg, .jpeg, .png, .pdf).');
      return;
    }

    // Filter duplicates
    setSelectedFiles(prev => {
      const existingNames = prev.map(f => f.name);
      const newFiles = filteredFiles.filter(f => !existingNames.includes(f.name));
      return [...prev, ...newFiles];
    });
  };

  const removeFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const onButtonClick = () => {
    fileInputRef.current.click();
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;
    setUploading(true);
    onUploadStart();

    const formData = new FormData();
    selectedFiles.forEach(file => {
      formData.append('files', file);
    });

    try {
      const response = await axios.post(`${apiBaseUrl}/api/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      onUploadSuccess(response.data.batchId);
      setSelectedFiles([]); // clear staging
    } catch (err) {
      console.error(err);
      onUploadError(err.response?.data?.message || err.message || 'File upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="glass-card upload-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="batch-list-header">
        <h3 className="batch-list-title">Staging Area</h3>
        {selectedFiles.length > 0 && (
          <span className="records-count-badge">{selectedFiles.length} queued</span>
        )}
      </div>

      <div 
        className={`dropzone-container ${dragActive ? 'active' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={onButtonClick}
      >
        <input 
          ref={fileInputRef}
          type="file" 
          className="file-input" 
          multiple 
          accept=".jpg,.jpeg,.png,.pdf" 
          onChange={handleChange}
        />
        <UploadCloud size={44} className="dropzone-icon" />
        <p className="dropzone-title">Drag & Drop NID documents here</p>
        <p className="dropzone-subtitle">Supports JPG, JPEG, PNG, or PDF</p>
      </div>

      {selectedFiles.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '180px', overflowY: 'auto' }}>
            {selectedFiles.map((file, i) => (
              <div 
                key={i} 
                className="batch-item" 
                style={{ cursor: 'default', padding: '0.5rem 0.75rem', background: 'rgba(255,255,255,0.01)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                  <File size={16} className="text-secondary" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: '0.85rem', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    {file.name}
                  </span>
                </div>
                <button 
                  onClick={() => removeFile(i)} 
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>

          <button 
            className="btn btn-primary" 
            onClick={handleUpload}
            disabled={uploading}
            style={{ width: '100%' }}
          >
            {uploading ? (
              <>Processing OCR Service...</>
            ) : (
              <>
                <Sparkles size={16} /> Run PaddleOCR Batch
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
