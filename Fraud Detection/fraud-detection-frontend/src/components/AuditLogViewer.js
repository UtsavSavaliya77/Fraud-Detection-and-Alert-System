import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { 
  FaFilter, FaDownload, FaEye,
  FaExclamationTriangle, FaInfoCircle, FaTimes,
  FaUser, FaShieldAlt, FaClock,
  FaFileExport, FaSync, FaEdit, FaSpinner
} from 'react-icons/fa';
import apiService from '../services/api';

const AuditLogViewer = ({ isAdmin = false }) => {
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    action: '',
    severity: '',
    user: '',
    startDate: '',
    endDate: '',
    page: 1,
    perPage: 20
  });
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedLogs, setSelectedLogs] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const actionTypes = [
    { value: '', label: 'All Actions' },
    { value: 'login', label: 'User Login' },
    { value: 'logout', label: 'User Logout' },
    { value: 'login_failed', label: 'Login Failed' },
    { value: 'mfa_login', label: 'MFA Login' },
    { value: 'password_change', label: 'Password Change' },
    { value: 'transaction', label: 'Transaction' },
    { value: 'fraud_detection', label: 'Fraud Detection' },
    { value: 'manual_review', label: 'Manual Review' },
    { value: 'admin_action', label: 'Admin Action' },
    { value: 'system_event', label: 'System Event' }
  ];

  const severityLevels = [
    { value: '', label: 'All Severities' },
    { value: 'info', label: 'Info', color: 'text-info' },
    { value: 'warning', label: 'Warning', color: 'text-warning' },
    { value: 'error', label: 'Error', color: 'text-danger' },
    { value: 'critical', label: 'Critical', color: 'text-danger' }
  ];

  const fetchAuditLogs = useCallback(async () => {
    setLoading(true);
    try {
      const response = isAdmin 
        ? await apiService.getAdminAuditLogs(filters)
        : await apiService.getAuditLogs(filters);
      
      if (response.success) {
        setAuditLogs(response.audit_logs);
        setTotalPages(response.pagination.total_pages);
        setTotalCount(response.pagination.total_count);
      } else {
        toast.error('Failed to fetch audit logs');
      }
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      toast.error('Error fetching audit logs');
    } finally {
      setLoading(false);
    }
  }, [filters, isAdmin]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value,
      page: 1 // Reset to first page when filters change
    }));
  };

  const handlePageChange = (page) => {
    setFilters(prev => ({
      ...prev,
      page
    }));
  };

  const handleSelectLog = (logId) => {
    setSelectedLogs(prev => 
      prev.includes(logId) 
        ? prev.filter(id => id !== logId)
        : [...prev, logId]
    );
  };

  const handleSelectAll = () => {
    if (selectedLogs.length === auditLogs.length) {
      setSelectedLogs([]);
    } else {
      setSelectedLogs(auditLogs.map(log => log.id));
    }
  };

  const viewLogDetails = (log) => {
    setSelectedLog(log);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedLog(null);
  };

  const exportAuditLogs = async (format = 'excel') => {
    try {
      const response = isAdmin 
        ? await apiService.exportAdminAuditLogReport({
            ...filters,
            format,
            selectedLogs: selectedLogs.length > 0 ? selectedLogs : null
          })
        : await apiService.exportAuditLogReport({
            ...filters,
            format,
            selectedLogs: selectedLogs.length > 0 ? selectedLogs : null
          });

      if (response && response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit_logs_${new Date().toISOString().split('T')[0]}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        toast.success(`Audit logs exported successfully as ${format.toUpperCase()}`);
      }
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export audit logs');
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'critical':
        return <FaExclamationTriangle className="text-danger" />;
      case 'error':
        return <FaTimes className="text-danger" />;
      case 'warning':
        return <FaExclamationTriangle className="text-warning" />;
      case 'info':
        return <FaInfoCircle className="text-info" />;
      default:
        return <FaInfoCircle className="text-muted" />;
    }
  };

  const getActionIcon = (action) => {
    switch (action) {
      case 'login':
      case 'mfa_login':
        return <FaUser className="text-success" />;
      case 'logout':
        return <FaUser className="text-muted" />;
      case 'login_failed':
        return <FaTimes className="text-danger" />;
      case 'fraud_detection':
        return <FaShieldAlt className="text-warning" />;
      case 'admin_action':
        return <FaEdit className="text-primary" />;
      case 'system_event':
        return <FaInfoCircle className="text-info" />;
      default:
        return <FaInfoCircle className="text-muted" />;
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  const truncateText = (text, maxLength = 100) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  return (
    <div className="audit-log-viewer">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-1">
            <FaShieldAlt className="me-2 text-primary" />
            {isAdmin ? 'Admin Audit Logs' : 'My Activity Logs'}
          </h4>
          <p className="text-muted mb-0">
            {totalCount} total entries • Page {filters.page} of {totalPages}
            {!isAdmin && ' • Showing your activity only'}
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            className="btn btn-outline-secondary"
            onClick={() => setShowFilters(!showFilters)}
          >
            <FaFilter className="me-1" />
            Filters
          </button>
          <button
            className="btn btn-outline-primary"
            onClick={fetchAuditLogs}
            disabled={loading}
          >
            <FaSync className={`me-1 ${loading ? 'fa-spin' : ''}`} />
            Refresh
          </button>
          <div className="dropdown">
            <button
              className="btn btn-success dropdown-toggle"
              type="button"
              data-bs-toggle="dropdown"
            >
              <FaDownload className="me-1" />
              Export
            </button>
            <ul className="dropdown-menu">
              <li><button className="dropdown-item" onClick={() => exportAuditLogs('excel')}>Excel</button></li>
              <li><button className="dropdown-item" onClick={() => exportAuditLogs('pdf')}>PDF</button></li>
              <li><button className="dropdown-item" onClick={() => exportAuditLogs('csv')}>CSV</button></li>
              <li><button className="dropdown-item" onClick={() => exportAuditLogs('json')}>JSON</button></li>
            </ul>
          </div>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="card mb-3">
          <div className="card-body">
            <div className="row">
              {/* <div className="col-md-3">
                <label className="form-label">Search</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search logs..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                />
              </div> */}
              <div className="col-md-3">
                <label className="form-label">Action</label>
                <select
                  className="form-select"
                  value={filters.action}
                  onChange={(e) => handleFilterChange('action', e.target.value)}
                >
                  {actionTypes.map(action => (
                    <option key={action.value} value={action.value}>
                      {action.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label">Severity</label>
                <select
                  className="form-select"
                  value={filters.severity}
                  onChange={(e) => handleFilterChange('severity', e.target.value)}
                >
                  {severityLevels.map(severity => (
                    <option key={severity.value} value={severity.value}>
                      {severity.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-2">
                <label className="form-label">Start Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange('startDate', e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label">End Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange('endDate', e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label">Per Page</label>
                <select
                  className="form-select"
                  value={filters.perPage}
                  onChange={(e) => handleFilterChange('perPage', parseInt(e.target.value))}
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Audit Logs Table */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5">
              <FaSpinner className="fa-spin fa-2x text-primary" />
              <p className="mt-2">Loading audit logs...</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={selectedLogs.length === auditLogs.length && auditLogs.length > 0}
                        onChange={handleSelectAll}
                      />
                    </th>
                    <th>Timestamp</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Severity</th>
                    <th>Description</th>
                    <th>IP Address</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className={selectedLogs.includes(log.id) ? 'table-primary' : ''}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedLogs.includes(log.id)}
                          onChange={() => handleSelectLog(log.id)}
                        />
                      </td>
                      <td>
                        <div className="d-flex align-items-center">
                          <FaClock className="me-1 text-muted" />
                          {formatTimestamp(log.created_at)}
                        </div>
                      </td>
                      <td>
                        <div className="d-flex align-items-center">
                          <FaUser className="me-1 text-muted" />
                          {log.user || 'System'}
                        </div>
                      </td>
                      <td>
                        <div className="d-flex align-items-center">
                          {getActionIcon(log.action)}
                          <span className="ms-1">{log.action.replace('_', ' ').toUpperCase()}</span>
                        </div>
                      </td>
                      <td>
                        <div className="d-flex align-items-center">
                          {getSeverityIcon(log.severity)}
                          <span className={`ms-1 badge bg-${log.severity === 'critical' ? 'danger' : log.severity === 'error' ? 'danger' : log.severity === 'warning' ? 'warning' : 'info'}`}>
                            {log.severity.toUpperCase()}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div title={log.description}>
                          {truncateText(log.description, 80)}
                        </div>
                      </td>
                      <td>
                        <code className="small">{log.ip_address || 'N/A'}</code>
                      </td>
                      <td>
                        <button
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => viewLogDetails(log)}
                        >
                          <FaEye className="me-1" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="mt-3">
          <ul className="pagination justify-content-center">
            <li className={`page-item ${filters.page === 1 ? 'disabled' : ''}`}>
              <button
                className="page-link"
                onClick={() => handlePageChange(filters.page - 1)}
                disabled={filters.page === 1}
              >
                Previous
              </button>
            </li>
            
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const page = Math.max(1, Math.min(totalPages - 4, filters.page - 2)) + i;
              return (
                <li key={page} className={`page-item ${page === filters.page ? 'active' : ''}`}>
                  <button
                    className="page-link"
                    onClick={() => handlePageChange(page)}
                  >
                    {page}
                  </button>
                </li>
              );
            })}
            
            <li className={`page-item ${filters.page === totalPages ? 'disabled' : ''}`}>
              <button
                className="page-link"
                onClick={() => handlePageChange(filters.page + 1)}
                disabled={filters.page === totalPages}
              >
                Next
              </button>
            </li>
          </ul>
        </nav>
      )}

      {/* Selected Actions */}
      {selectedLogs.length > 0 && (
        <div className="card mt-3">
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-center">
              <span>{selectedLogs.length} logs selected</span>
              <div className="d-flex gap-2">
                <button
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => exportAuditLogs('excel')}
                >
                  <FaFileExport className="me-1" />
                  Export Selected
                </button>
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setSelectedLogs([])}
                >
                  Clear Selection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Log Details Modal */}
      {showModal && selectedLog && (
        <>
          {/* Modal Backdrop */}
          <div 
            className="modal-backdrop-custom" 
            onClick={closeModal}
          ></div>
          
          {/* Modal */}
          <div className="modal-custom" onClick={closeModal}>
            <div className="modal-dialog-custom" onClick={e => e.stopPropagation()}>
              <div className="modal-content-custom">
                <div className="modal-header-custom">
                  <h5 className="modal-title-custom">
                    <FaEye className="me-2" />
                    Audit Log Details
                  </h5>
                  <button
                    type="button"
                    className="modal-close-btn"
                    onClick={closeModal}
                    aria-label="Close"
                  >
                    <FaTimes />
                  </button>
                </div>
                
                <div className="modal-body-custom">
                  <div className="container-fluid">
                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="detail-card">
                          <div className="detail-label">Log ID</div>
                          <div className="detail-value">{selectedLog.id}</div>
                        </div>
                        <div className="detail-card">
                          <div className="detail-label">Timestamp</div>
                          <div className="detail-value">
                            <FaClock className="me-1" />
                            {formatTimestamp(selectedLog.created_at)}
                          </div>
                        </div>
                        <div className="detail-card">
                          <div className="detail-label">User</div>
                          <div className="detail-value">
                            <FaUser className="me-1" />
                            {selectedLog.user || 'System'}
                          </div>
                        </div>
                        <div className="detail-card">
                          <div className="detail-label">Action</div>
                          <div className="detail-value">
                            {getActionIcon(selectedLog.action)}
                            <span className="ms-1">{selectedLog.action.replace('_', ' ').toUpperCase()}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="col-md-6">
                        <div className="detail-card">
                          <div className="detail-label">Severity</div>
                          <div className="detail-value">
                            {getSeverityIcon(selectedLog.severity)}
                            <span className={`ms-1 severity-badge severity-${selectedLog.severity}`}>
                              {selectedLog.severity.toUpperCase()}
                            </span>
                          </div>
                        </div>
                        <div className="detail-card">
                          <div className="detail-label">IP Address</div>
                          <div className="detail-value">
                            <code className="ip-address">{selectedLog.ip_address || 'N/A'}</code>
                          </div>
                        </div>
                        <div className="detail-card">
                          <div className="detail-label">User Agent</div>
                          <div className="detail-value user-agent">
                            {selectedLog.user_agent || 'N/A'}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="detail-card-full">
                      <div className="detail-label">Description</div>
                      <div className="detail-description">{selectedLog.description}</div>
                    </div>
                    
                    {selectedLog.metadata && (
                      <div className="detail-card-full">
                        <div className="detail-label">Additional Details</div>
                        <div className="metadata-container">
                          <pre className="metadata-content">
                            {JSON.stringify(selectedLog.metadata, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="modal-footer-custom">
                  <button type="button" className="btn btn-primary" onClick={closeModal}>
                    <FaTimes className="me-1" />
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AuditLogViewer;
