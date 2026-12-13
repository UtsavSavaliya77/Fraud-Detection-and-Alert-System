import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { 
  FaDownload, FaFilePdf, FaFileExcel, FaFileCsv, FaFileCode,
  FaCalendarAlt, FaFilter, FaSpinner
} from 'react-icons/fa';
import apiService from '../services/api';

const ReportDownload = ({ reportType = 'transaction', userData = null }) => {
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    format: 'excel',
    includeCharts: true,
    includeSummary: true
  });

  const reportTypes = {
    transaction: {
      name: 'Transaction Report',
      description: 'Download your transaction history with fraud analysis',
      icon: FaFileExcel
    },
    fraud_analysis: {
      name: 'Fraud Analysis Report',
      description: 'Comprehensive fraud detection analysis and trends',
      icon: FaFilePdf
    },
    user_activity: {
      name: 'User Activity Report',
      description: 'Detailed user activity and security logs',
      icon: FaFileCsv
    },
    audit_log: {
      name: 'Audit Log Report',
      description: 'System audit logs and security events',
      icon: FaFileCode
    }
  };

  const formats = [
    { value: 'excel', label: 'Excel (.xlsx)', icon: FaFileExcel, color: 'text-success' },
    { value: 'pdf', label: 'PDF (.pdf)', icon: FaFilePdf, color: 'text-danger' },
    { value: 'csv', label: 'CSV (.csv)', icon: FaFileCsv, color: 'text-primary' },
    { value: 'json', label: 'JSON (.json)', icon: FaFileCode, color: 'text-warning' }
  ];

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const validateFilters = () => {
    if (filters.startDate && filters.endDate) {
      const start = new Date(filters.startDate);
      const end = new Date(filters.endDate);
      if (start > end) {
        toast.error('Start date cannot be after end date');
        return false;
      }
    }
    return true;
  };

  const downloadReport = async () => {
    console.log('Download button clicked!'); // Simple test to see if button works
    
    if (!validateFilters()) return;

    setLoading(true);
    try {
      console.log('Starting report download...', { reportType, filters });
      
      let response;
      
      switch (reportType) {
        case 'transaction':
          console.log('Downloading transaction report...');
          response = await apiService.downloadTransactionReport({
            format: filters.format,
            startDate: filters.startDate,
            endDate: filters.endDate,
            includeCharts: filters.includeCharts,
            includeSummary: filters.includeSummary,
            userId: userData?.id || ''
          });
          break;
        case 'fraud_analysis':
          console.log('Downloading fraud analysis report...');
          response = await apiService.downloadFraudAnalysisReport(filters);
          break;
        case 'user_activity':
          console.log('Downloading user activity report...');
          response = await apiService.downloadUserActivityReport({
            ...filters,
            userId: userData?.id || ''
          });
          break;
        case 'audit_log':
          console.log('Downloading audit log report...');
          response = await apiService.downloadAuditLogReport(filters);
          break;
        default:
          throw new Error('Invalid report type');
      }

      console.log('Report download response:', response);
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);

      if (response && response.ok) {
        // Check if response has content
        const contentLength = response.headers.get('content-length');
        console.log('Response content length:', contentLength);
        
        if (contentLength === '0') {
          throw new Error('Empty response from server');
        }
        
        // Create download link
        const blob = await response.blob();
        console.log('Blob size:', blob.size);
        
        if (blob.size === 0) {
          throw new Error('Empty file generated');
        }
        
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const extMap = { excel: 'xlsx', pdf: 'pdf', csv: 'csv', json: 'json' };
        const ext = extMap[filters.format] || filters.format;
        a.download = `${reportTypes[reportType].name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        toast.success(`${reportTypes[reportType].name} downloaded successfully!`);
      } else {
        // Try to get error details
        let errorText = '';
        try {
          const errorData = await response.text();
          errorText = errorData;
          console.log('Error response body:', errorData);
        } catch (e) {
          errorText = 'Could not read error response';
        }
        
        throw new Error(`HTTP error! status: ${response?.status || 'unknown'}. Details: ${errorText}`);
      }
    } catch (error) {
      console.error('Download error:', error);
      
      // Provide more specific error messages
      if (error.message.includes('401')) {
        toast.error('Please log in to download reports');
      } else if (error.message.includes('403')) {
        toast.error('You do not have permission to download this report');
      } else if (error.message.includes('404')) {
        toast.error('Report endpoint not found. Please contact support.');
      } else if (error.message.includes('500')) {
        toast.error('Server error. Please try again later.');
      } else if (error.message.includes('Network Error')) {
        toast.error('Network error. Please check your connection.');
      } else {
        toast.error(`Failed to download report: ${error.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const getCurrentReportInfo = () => reportTypes[reportType] || reportTypes.transaction;

  return (
    <div className="report-download-container">
      <div className="card">
        <div className="card-header">
          <div className="d-flex align-items-center">
            {(() => {
              const reportInfo = getCurrentReportInfo();
              const IconComponent = reportInfo.icon;
              return <IconComponent className="me-2 text-primary" />;
            })()}
            <h5 className="mb-0">{getCurrentReportInfo().name}</h5>
          </div>
          <p className="text-muted mb-0 mt-2">{getCurrentReportInfo().description}</p>
        </div>
        
        <div className="card-body">
          {/* Date Range Filters */}
          <div className="row mb-3">
            <div className="col-md-6">
              <label className="form-label">
                <FaCalendarAlt className="me-1" />
                Start Date
              </label>
              <input
                type="date"
                className="form-control"
                value={filters.startDate}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                max={filters.endDate || undefined}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">
                <FaCalendarAlt className="me-1" />
                End Date
              </label>
              <input
                type="date"
                className="form-control"
                value={filters.endDate}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                min={filters.startDate || undefined}
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
          </div>

          {/* Format Selection */}
          <div className="mb-3">
            <label className="form-label">
              <FaFilter className="me-1" />
              Export Format
            </label>
            <div className="row">
              {formats.map((format) => (
                <div key={format.value} className="col-md-3 mb-2">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="format"
                      id={`format-${format.value}`}
                      value={format.value}
                      checked={filters.format === format.value}
                      onChange={(e) => handleFilterChange('format', e.target.value)}
                    />
                    <label className="form-check-label d-flex align-items-center" htmlFor={`format-${format.value}`}>
                      {(() => {
                        const IconComponent = format.icon;
                        return <IconComponent className={`me-2 ${format.color}`} />;
                      })()}
                      {format.label}
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Additional Options */}
          <div className="row mb-3">
            <div className="col-md-6">
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="includeCharts"
                  checked={filters.includeCharts}
                  onChange={(e) => handleFilterChange('includeCharts', e.target.checked)}
                />
                <label className="form-check-label" htmlFor="includeCharts">
                  Include Charts & Visualizations
                </label>
              </div>
            </div>
            <div className="col-md-6">
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="includeSummary"
                  checked={filters.includeSummary}
                  onChange={(e) => handleFilterChange('includeSummary', e.target.checked)}
                />
                <label className="form-check-label" htmlFor="includeSummary">
                  Include Executive Summary
                </label>
              </div>
            </div>
          </div>

          {/* Download Button */}
          <div className="d-grid">
            <button
              className="btn btn-primary btn-lg"
              onClick={downloadReport}
              disabled={loading}
            >
              {loading ? (
                <>
                  <FaSpinner className="me-2 fa-spin" />
                  Generating Report...
                </>
              ) : (
                <>
                  <FaDownload className="me-2" />
                  Download {getCurrentReportInfo().name}
                </>
              )}
            </button>
          </div>

          {/* Format Information */}
          <div className="mt-3">
            <small className="text-muted">
              <strong>Format Details:</strong>
              {filters.format === 'excel' && ' Multi-sheet Excel file with charts and pivot tables'}
              {filters.format === 'pdf' && ' Professional PDF report with formatting and charts'}
              {filters.format === 'csv' && ' Comma-separated values for data analysis'}
              {filters.format === 'json' && ' Structured JSON data for API integration'}
            </small>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportDownload;
