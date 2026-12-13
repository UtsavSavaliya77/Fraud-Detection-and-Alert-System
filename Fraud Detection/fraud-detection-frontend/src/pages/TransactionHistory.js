import React, { useState, useEffect, useCallback } from 'react';
import { 
  FaHistory, FaDownload, FaEye,
  FaExclamationTriangle, FaCheckCircle,
  FaShieldAlt, FaChartBar
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import apiService from '../services/api';

const TransactionHistory = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm] = useState('');
  const [filterStatus] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [stats, setStats] = useState({
    total_transactions: 0,
    safe_transactions: 0,
    medium_risk_transactions: 0,
    high_risk_transactions: 0
  });

  const fetchTransactions = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiService.getTransactionHistory(currentPage, 20, filterStatus, searchTerm);
      
      if (response.success) {
        setTransactions(response.transactions || []);
        setTotalPages(response.pagination?.total_pages || 1);
        setStats({
          total_transactions: response.pagination?.total_count || 0,
          safe_transactions: response.transactions?.filter(tx => tx.risk_percentage < 30).length || 0,
          medium_risk_transactions: response.transactions?.filter(tx => tx.risk_percentage >= 30 && tx.risk_percentage < 70).length || 0,
          high_risk_transactions: response.transactions?.filter(tx => tx.risk_percentage >= 70).length || 0
        });
        
        // Log debug info if available
        if (response.debug_info) {
          console.log('Debug info:', response.debug_info);
        }
      } else {
        throw new Error(response.error || 'Failed to fetch transactions');
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
      toast.error('Failed to load transaction history. Using demo data.');
      // Use mock data for demonstration
      const mockTransactions = [
        {
          id: 1,
          amount: 1500.00,
          status: 'completed',
          risk_percentage: 25.5,
          transaction_date: '2024-01-15T10:30:00Z',
          receiver_account_number: '1234567890',
          receiver_bank_name: 'HDFC Bank',
          remarks: 'Payment for services',
          ip_address: '192.168.1.1',
          device_id: 'DEVICE-001'
        },
        {
          id: 2,
          amount: 2500.00,
          status: 'completed',
          risk_percentage: 75.2,
          transaction_date: '2024-01-14T15:45:00Z',
          receiver_account_number: '0987654321',
          receiver_bank_name: 'ICICI Bank',
          remarks: 'Online purchase',
          ip_address: '103.234.220.197',
          device_id: 'DEVICE-002'
        }
      ];
      setTransactions(mockTransactions);
      setStats({
        total_transactions: 2,
        safe_transactions: 1,
        medium_risk_transactions: 0,
        high_risk_transactions: 1
      });
    } finally {
      setLoading(false);
    }
  }, [currentPage, filterStatus, searchTerm]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleViewDetails = (transaction) => {
    setSelectedTransaction(transaction);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedTransaction(null);
  };



  const handleExport = async () => {
    try {
      console.log('Exporting transaction history...');
      
      // Show loading toast
      const loadingToast = toast.loading('Preparing export...');
      
      try {
        // Try to call the export API
        console.log('Calling export API...');
        const response = await apiService.downloadTransactionReport({
          format: 'excel',
          startDate: '',
          endDate: '',
          includeCharts: false,
          includeSummary: false,
          userId: ''
        });
        
        console.log('Export API response:', response);
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        // Check if response has content
        const contentLength = response.headers.get('content-length');
        console.log('Response content length:', contentLength);
        
        if (contentLength === '0') {
          throw new Error('Empty response from server');
        }
        
        // Create a download link
        const blob = await response.blob();
        console.log('Blob size:', blob.size);
        
        if (blob.size === 0) {
          throw new Error('Empty file generated');
        }
        
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `transaction_history_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        // Close loading toast and show success
        toast.dismiss(loadingToast);
        toast.success('Transaction history exported successfully!');
        
      } catch (apiError) {
        console.log('API export failed, using fallback CSV export:', apiError);
        
        // Fallback: Export as CSV
        const csvContent = generateCSVExport();
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `transaction_history_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        // Close loading toast and show success
        toast.dismiss(loadingToast);
        toast.success('Transaction history exported as CSV! (API fallback)');
      }
      
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export transaction history. Please try again.');
    }
  };

  const generateCSVExport = () => {
    // CSV header
    const headers = [
      'Transaction ID',
      'Date & Time',
      'Amount',
      'Receiver Account',
      'Receiver Bank',
      'Status',
      'Remarks',
      'IP Address',
      'Device ID'
    ].join(',');
    
    // CSV rows
    const rows = transactions.map(transaction => {
      // const riskInfo = getRiskLevel(transaction.risk_percentage);
      return [
        transaction.id,
        formatDate(transaction.transaction_date),
        transaction.amount,
        transaction.receiver_account_number,
        transaction.receiver_bank_name,
        transaction.status,
        transaction.remarks || '',
        transaction.ip_address,
        transaction.device_id
      ].map(field => `"${field}"`).join(',');
    });
    
    return [headers, ...rows].join('\n');
  };

  const getRiskLevel = (riskPercentage) => {
    if (riskPercentage <= 50) return { level: 'Low', class: 'success' };
    if (riskPercentage <= 75) return { level: 'Medium', class: 'warning' };
    return { level: 'High', class: 'danger' };
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      'completed': { text: 'Completed', class: 'success' },
      'pending': { text: 'Pending', class: 'warning' },
      'pending_fraud_review': { text: 'Pending', class: 'warning' },
      'failed': { text: 'Failed', class: 'danger' },
      'cancelled': { text: 'Cancelled', class: 'secondary' }
    };
    return statusMap[status] || { text: status, class: 'secondary' };
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatAmount = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="text-center">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5">
      <div className="row mb-4">
        <div className="col-12">
          <h1 className="display-5 fw-bold mb-3">
            <FaHistory className="me-2" />
            Transaction History
          </h1>
          <p className="lead">View and manage your transaction records</p>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="row mb-4">
        <div className="col-md-3 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body text-center">
              <div className="mb-2">
                <FaChartBar className="text-primary fa-2x" />
              </div>
              <h3 className="fw-bold text-primary mb-1">{stats.total_transactions}</h3>
              <p className="text-muted mb-0">Total Transactions</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body text-center">
              <div className="mb-2">
                <FaCheckCircle className="text-success fa-2x" />
              </div>
              <h3 className="fw-bold text-success mb-1">{stats.safe_transactions}</h3>
              <p className="text-muted mb-0">Safe Transactions</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body text-center">
              <div className="mb-2">
                <FaExclamationTriangle className="text-warning fa-2x" />
              </div>
              <h3 className="fw-bold text-warning mb-1">{stats.medium_risk_transactions}</h3>
              <p className="text-muted mb-0">Medium Risk</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body text-center">
              <div className="mb-2">
                <FaShieldAlt className="text-danger fa-2x" />
              </div>
              <h3 className="fw-bold text-danger mb-1">{stats.high_risk_transactions}</h3>
              <p className="text-muted mb-0">High Risk</p>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="row mb-4">
        <div className="col-md-6 mb-3">
          <button className="btn btn-outline-secondary w-100" onClick={handleExport}>
            <FaDownload className="me-2" />
            Export
          </button>
        </div>
        <div className="col-md-6 mb-3">
          <button className="btn btn-outline-info w-100" onClick={fetchTransactions}>
            <FaHistory className="me-2" />
            Refresh
          </button>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="card shadow-sm">
        <div className="card-body p-0">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead className="table-light">
                <tr>
                  <th>Date & Time</th>
                  <th>Amount</th>
                  <th>Receiver</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-4">
                      <FaHistory className="text-muted fa-2x mb-3" />
                      <p className="text-muted">No transactions found</p>
                    </td>
                  </tr>
                ) : (
                  transactions.map((transaction) => {
                    const statusInfo = getStatusBadge(transaction.status);
                    
                    return (
                      <tr key={transaction.id}>
                        <td>
                          <div>
                            <strong>{formatDate(transaction.transaction_date)}</strong>
                          </div>
                        </td>
                        <td>
                          <strong className="text-primary">
                            {formatAmount(transaction.amount)}
                          </strong>
                        </td>
                        <td>
                          <div>
                            <strong>{transaction.receiver_account_number}</strong>
                            <div className="small text-muted">{transaction.receiver_bank_name}</div>
                          </div>
                        </td>
                        <td>
                          <span className={`badge bg-${statusInfo.class}`}>
                            {statusInfo.text}
                          </span>
                        </td>
                        <td>
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleViewDetails(transaction)}
                          >
                            <FaEye className="me-1" />
                            Details
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="row mt-4">
          <div className="col-12">
            <nav>
              <ul className="pagination justify-content-center">
                <li className={`page-item ${currentPage === 1 ? 'disabled' : ''}`}>
                  <button
                    className="page-link"
                    onClick={() => setCurrentPage(currentPage - 1)}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </button>
                </li>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <li key={page} className={`page-item ${currentPage === page ? 'active' : ''}`}>
                    <button
                      className="page-link"
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  </li>
                ))}
                <li className={`page-item ${currentPage === totalPages ? 'disabled' : ''}`}>
                  <button
                    className="page-link"
                    onClick={() => setCurrentPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      )}

      {/* Transaction Details Modal */}
      {showModal && selectedTransaction && (
        <div className="modal fade show" style={{ display: 'block' }} tabIndex="-1">
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <FaEye className="me-2" />
                  Transaction Details
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={closeModal}
                ></button>
              </div>
              <div className="modal-body">
                <div className="row">
                  <div className="col-md-6">
                    <h6 className="mb-3">Transaction Information</h6>
                    <p><strong>Transaction ID:</strong> #{selectedTransaction.id}</p>
                    <p><strong>Date & Time:</strong> {formatDate(selectedTransaction.transaction_date)}</p>
                    <p><strong>Amount:</strong> {formatAmount(selectedTransaction.amount)}</p>
                    <p><strong>Status:</strong> 
                      <span className={`badge bg-${getStatusBadge(selectedTransaction.status).class} ms-2`}>
                        {getStatusBadge(selectedTransaction.status).text}
                      </span>
                    </p>
                    <p><strong>Remarks:</strong> {selectedTransaction.remarks || 'N/A'}</p>
                  </div>
                  <div className="col-md-6">
                    <h6 className="mb-3 mt-4">Security Information</h6>
                    <p><strong>Risk Score:</strong> 
                      <span className={`badge bg-${getRiskLevel(selectedTransaction.risk_percentage).class} ms-2`}>
                        {selectedTransaction.risk_percentage.toFixed(1)}%
                      </span>
                    </p>
                    <p><strong>IP Address:</strong> {selectedTransaction.ip_address}</p>
                    <p><strong>Device ID:</strong> {selectedTransaction.device_id}</p>
                    {selectedTransaction.fraud_detection_results && (
                      <>
                        <p><strong>Fraud Detection:</strong> 
                          <span className={`badge bg-${selectedTransaction.fraud_detection_results.is_fraud ? 'danger' : 'success'} ms-2`}>
                            {selectedTransaction.fraud_detection_results.is_fraud ? 'Fraudulent' : 'Legitimate'}
                          </span>
                        </p>
                        <p><strong>ML Confidence:</strong> 
                          <span className="badge bg-info ms-2">
                            {selectedTransaction.ml_prediction_confidence?.toFixed(1) || 'N/A'}%
                          </span>
                        </p>
                      </>
                    )}
                  </div>
                </div>
                
                <div className="mt-4">
                  <h6>Risk Assessment</h6>
                  <div className="progress mb-2" style={{ height: '20px' }}>
                    <div 
                      className={`progress-bar bg-${getRiskLevel(selectedTransaction.risk_percentage).class}`}
                      style={{ width: `${selectedTransaction.risk_percentage}%` }}
                    >
                      {selectedTransaction.risk_percentage.toFixed(1)}%
                    </div>
                  </div>
                  <small className="text-muted">
                    Risk Level: {getRiskLevel(selectedTransaction.risk_percentage).level}
                  </small>
                </div>

                {selectedTransaction.fraud_detection_results && (
                  <div className="mt-4">
                    <h6>Fraud Detection Analysis</h6>
                    <div className="row">
                      <div className="col-md-6">
                        <p><strong>Risk Level:</strong> 
                          <span className={`badge bg-${selectedTransaction.fraud_detection_results.risk_level === 'high' ? 'danger' : selectedTransaction.fraud_detection_results.risk_level === 'medium' ? 'warning' : 'success'} ms-2`}>
                            {selectedTransaction.fraud_detection_results.risk_level?.toUpperCase() || 'N/A'}
                          </span>
                        </p>
                        <p><strong>Fraud Probability:</strong> 
                          <span className="badge bg-info ms-2">
                            {selectedTransaction.fraud_detection_results.fraud_probability?.toFixed(1) || 'N/A'}%
                          </span>
                        </p>
                      </div>
                      <div className="col-md-6">
                        {selectedTransaction.fraud_detection_results.transaction_data && (
                          <>
                            <p><strong>Merchant:</strong> {selectedTransaction.fraud_detection_results.transaction_data.merchant || 'N/A'}</p>
                            <p><strong>Category:</strong> {selectedTransaction.fraud_detection_results.transaction_data.category || 'N/A'}</p>
                            <p><strong>Location:</strong> {selectedTransaction.fraud_detection_results.transaction_data.zip_code || 'N/A'}, {selectedTransaction.fraud_detection_results.transaction_data.state || 'N/A'}</p>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Backdrop */}
      {showModal && (
        <div className="modal-backdrop fade show"></div>
      )}
    </div>
  );
};

export default TransactionHistory;
