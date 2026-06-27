import React from 'react';
import { Files, Loader2, CheckCircle, AlertTriangle } from 'lucide-react';

export default function StatsDashboard({ stats }) {
  const { total = 0, processing = 0, approved = 0, failed = 0 } = stats;

  return (
    <div className="stats-grid">
      <div className="glass-card stat-card total">
        <div className="stat-icon-wrapper">
          <Files size={24} />
        </div>
        <div className="stat-info">
          <span className="stat-value">{total}</span>
          <span className="stat-label">Total Uploaded</span>
        </div>
      </div>

      <div className="glass-card stat-card processing">
        <div className="stat-icon-wrapper">
          <Loader2 size={24} className={processing > 0 ? "animate-spin" : ""} />
        </div>
        <div className="stat-info">
          <span className="stat-value">{processing}</span>
          <span className="stat-label">Processing / Pending</span>
        </div>
      </div>

      <div className="glass-card stat-card approved">
        <div className="stat-icon-wrapper">
          <CheckCircle size={24} />
        </div>
        <div className="stat-info">
          <span className="stat-value">{approved}</span>
          <span className="stat-label">Approved & Verified</span>
        </div>
      </div>

      <div className="glass-card stat-card failed">
        <div className="stat-icon-wrapper">
          <AlertTriangle size={24} />
        </div>
        <div className="stat-info">
          <span className="stat-value">{failed}</span>
          <span className="stat-label">Failed Extractions</span>
        </div>
      </div>
    </div>
  );
}
