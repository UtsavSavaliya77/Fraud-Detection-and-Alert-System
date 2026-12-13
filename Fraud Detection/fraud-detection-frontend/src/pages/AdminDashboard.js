import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  FaUsers, FaChartLine, FaExclamationTriangle, FaShieldAlt,
  FaCreditCard, FaBell, FaSearch, FaFilter,
  FaEye, FaEdit, FaTrash, FaCheck, FaTimes, FaFileExport
} from 'react-icons/fa';
import apiService from '../services/api';

const AdminDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    dateRange: '30'
  });

  useEffect(() => {
    fetchDashboardData();
    fetchUsers();
    fetchTransactions();
    fetchNotifications();
    fetchAuditLogs();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await apiService.getAdminDashboard();
      if (response.success) {
        setDashboardData(response.dashboard);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await apiService.getAdminUsers();
      if (response.success) {
        setUsers(response.users);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const fetchTransactions = async () => {
    try {
      const response = await apiService.getAdminTransactions();
      if (response.success) {
        setTransactions(response.transactions);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await apiService.getAdminNotifications();
      if (response.success) {
        setNotifications(response.notifications);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const response = await apiService.getAdminAuditLogs();
      if (response.success) {
        setAuditLogs(response.audit_logs);
      }
    } catch (error) {
      console.error('Error fetching audit logs:', error);
    }
  };

  const handleManualReview = async (transactionId, isFraudulent, notes) => {
    try {
      const response = await apiService.manualFraudReview(transactionId, isFraudulent, notes);
      if (response.success) {
        toast.success('Transaction reviewed successfully');
        fetchTransactions(); // Refresh data
      }
    } catch (error) {
      toast.error('Failed to review transaction');
    }
  };

  const exportReport = async (type, format) => {
    try {
      const response = await apiService.exportAdminReport(type, format);
      if (response) {
        // Handle file download
        const blob = new Blob([response], { type: 'application/octet-stream' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${type}_report.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        toast.success('Report exported successfully');
      }
    } catch (error) {
      toast.error('Failed to export report');
    }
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
    <div className="admin-dashboard">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2>Admin Dashboard</h2>
          <p className="text-muted">Fraud Detection System Administration</p>
        </div>
        <div className="d-flex gap-2">
          <button 
            className="btn btn-outline-primary"
            onClick={() => exportReport('fraud_analysis', 'excel')}
          >
            <FaFileExport className="me-2" />
            Export Report
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button 
            className={`nav-link ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <FaChartLine className="me-2" />
            Overview
          </button>
        </li>
        <li className="nav-item">
          <button 
            className={`nav-link ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <FaUsers className="me-2" />
            Users
          </button>
        </li>
        <li className="nav-item">
          <button 
            className={`nav-link ${activeTab === 'transactions' ? 'active' : ''}`}
            onClick={() => setActiveTab('transactions')}
          >
            <FaCreditCard className="me-2" />
            Transactions
          </button>
        </li>
        <li className="nav-item">
          <button 
            className={`nav-link ${activeTab === 'notifications' ? 'active' : ''}`}
            onClick={() => setActiveTab('notifications')}
          >
            <FaBell className="me-2" />
            Notifications
          </button>
        </li>
        <li className="nav-item">
          <button 
            className={`nav-link ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            <FaShieldAlt className="me-2" />
            Audit Logs
          </button>
        </li>
      </ul>

      {/* Overview Tab */}
      {activeTab === 'overview' && dashboardData && (
        <div className="overview-tab">
          {/* Statistics Cards */}
          <div className="row mb-4">
            <div className="col-md-3">
              <div className="card bg-primary text-white">
                <div className="card-body">
                  <div className="d-flex justify-content-between">
                    <div>
                      <h4>{dashboardData.summary.total_users}</h4>
                      <p className="mb-0">Total Users</p>
                    </div>
                    <FaUsers className="fa-2x" />
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-success text-white">
                <div className="card-body">
                  <div className="d-flex justify-content-between">
                    <div>
                      <h4>{dashboardData.summary.total_transactions}</h4>
                      <p className="mb-0">Total Transactions</p>
                    </div>
                    <FaCreditCard className="fa-2x" />
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-warning text-white">
                <div className="card-body">
                  <div className="d-flex justify-content-between">
                    <div>
                      <h4>{dashboardData.summary.fraudulent_transactions}</h4>
                      <p className="mb-0">Fraudulent Transactions</p>
                    </div>
                    <FaExclamationTriangle className="fa-2x" />
                  </div>
                </div>
              </div>
            </div>
            <div className="col-md-3">
              <div className="card bg-info text-white">
                <div className="card-body">
                  <div className="d-flex justify-content-between">
                    <div>
                      <h4>{dashboardData.summary.fraud_rate}%</h4>
                      <p className="mb-0">Fraud Rate</p>
                    </div>
                    <FaChartLine className="fa-2x" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Fraud Alerts */}
          <div className="row">
            <div className="col-md-6">
              <div className="card">
                <div className="card-header">
                  <h5 className="mb-0">Recent Fraud Alerts</h5>
                </div>
                <div className="card-body">
                  {dashboardData.recent_fraud.length === 0 ? (
                    <p className="text-muted">No recent fraud alerts</p>
                  ) : (
                    <div className="list-group list-group-flush">
                      {dashboardData.recent_fraud.map(fraud => (
                        <div key={fraud.id} className="list-group-item">
                          <div className="d-flex justify-content-between align-items-center">
                            <div>
                              <h6 className="mb-1">Transaction {fraud.reference_id}</h6>
                              <p className="mb-1 text-muted">User: {fraud.user}</p>
                              <small className="text-muted">Amount: ${fraud.amount}</small>
                            </div>
                            <div className="text-end">
                              <span className={`badge ${fraud.risk_score > 80 ? 'bg-danger' : 'bg-warning'}`}>
                                {fraud.risk_score}% Risk
                              </span>
                              <br />
                              <small className="text-muted">{new Date(fraud.date).toLocaleDateString()}</small>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="col-md-6">
              <div className="card">
                <div className="card-header">
                  <h5 className="mb-0">Top Users by Activity</h5>
                </div>
                <div className="card-body">
                  {dashboardData.top_users.length === 0 ? (
                    <p className="text-muted">No user activity data</p>
                  ) : (
                    <div className="list-group list-group-flush">
                      {dashboardData.top_users.map(user => (
                        <div key={user.username} className="list-group-item">
                          <div className="d-flex justify-content-between align-items-center">
                            <div>
                              <h6 className="mb-1">{user.username}</h6>
                              <p className="mb-1 text-muted">{user.email}</p>
                            </div>
                            <div className="text-end">
                              <span className="badge bg-primary">{user.transaction_count} transactions</span>
                              <br />
                              <small className="text-muted">
                                Last login: {user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Never'}
                              </small>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="users-tab">
          {/* Filters */}
          <div className="card mb-4">
            <div className="card-body">
              <div className="row">
                <div className="col-md-4">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search users..."
                    value={filters.search}
                    onChange={(e) => setFilters({...filters, search: e.target.value})}
                  />
                </div>
                <div className="col-md-3">
                  <select
                    className="form-select"
                    value={filters.status}
                    onChange={(e) => setFilters({...filters, status: e.target.value})}
                  >
                    <option value="">All Status</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div className="col-md-3">
                  <button className="btn btn-primary">
                    <FaSearch className="me-2" />
                    Search
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Users Table */}
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">User Management</h5>
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-striped">
                  <thead>
                    <tr>
                      <th>Username</th>
                      <th>Email</th>
                      <th>Status</th>
                      <th>Transactions</th>
                      <th>MFA</th>
                      <th>Last Login</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(user => (
                      <tr key={user.id}>
                        <td>{user.username}</td>
                        <td>{user.email}</td>
                        <td>
                          <span className={`badge ${user.is_active ? 'bg-success' : 'bg-danger'}`}>
                            {user.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>{user.transaction_count}</td>
                        <td>
                          <span className={`badge ${user.mfa_enabled ? 'bg-success' : 'bg-secondary'}`}>
                            {user.mfa_enabled ? 'Enabled' : 'Disabled'}
                          </span>
                        </td>
                        <td>{user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Never'}</td>
                        <td>
                          <div className="btn-group btn-group-sm">
                            <button className="btn btn-outline-primary" title="View">
                              <FaEye />
                            </button>
                            <button className="btn btn-outline-warning" title="Edit">
                              <FaEdit />
                            </button>
                            <button className="btn btn-outline-danger" title="Delete">
                              <FaTrash />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transactions Tab */}
      {activeTab === 'transactions' && (
        <div className="transactions-tab">
          {/* Filters */}
          <div className="card mb-4">
            <div className="card-body">
              <div className="row">
                <div className="col-md-3">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search transactions..."
                  />
                </div>
                <div className="col-md-2">
                  <select className="form-select">
                    <option value="">All Status</option>
                    <option value="fraudulent">Fraudulent</option>
                    <option value="legitimate">Legitimate</option>
                  </select>
                </div>
                <div className="col-md-2">
                  <input
                    type="number"
                    className="form-control"
                    placeholder="Min Risk %"
                  />
                </div>
                <div className="col-md-2">
                  <input
                    type="number"
                    className="form-control"
                    placeholder="Max Risk %"
                  />
                </div>
                <div className="col-md-3">
                  <button className="btn btn-primary">
                    <FaFilter className="me-2" />
                    Filter
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Transactions Table */}
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">Transaction Monitoring</h5>
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-striped">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>User</th>
                      <th>Amount</th>
                      <th>Risk Score</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map(tx => (
                      <tr key={tx.id}>
                        <td>{tx.reference_id}</td>
                        <td>{tx.user}</td>
                        <td>${tx.amount}</td>
                        <td>
                          <span className={`badge ${tx.risk_percentage > 80 ? 'bg-danger' : tx.risk_percentage > 60 ? 'bg-warning' : 'bg-success'}`}>
                            {tx.risk_percentage}%
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${tx.is_fraudulent ? 'bg-danger' : 'bg-success'}`}>
                            {tx.is_fraudulent ? 'Fraudulent' : 'Legitimate'}
                          </span>
                        </td>
                        <td>{new Date(tx.transaction_date).toLocaleDateString()}</td>
                        <td>
                          <div className="btn-group btn-group-sm">
                            <button 
                              className="btn btn-outline-success" 
                              title="Mark Legitimate"
                              onClick={() => handleManualReview(tx.id, false, 'Admin review')}
                            >
                              <FaCheck />
                            </button>
                            <button 
                              className="btn btn-outline-danger" 
                              title="Mark Fraudulent"
                              onClick={() => handleManualReview(tx.id, true, 'Admin review')}
                            >
                              <FaTimes />
                            </button>
                            <button className="btn btn-outline-primary" title="View Details">
                              <FaEye />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <div className="notifications-tab">
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">System Notifications</h5>
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-striped">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Type</th>
                      <th>Title</th>
                      <th>Priority</th>
                      <th>Read</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notifications.map(notif => (
                      <tr key={notif.id}>
                        <td>{notif.user}</td>
                        <td>
                          <span className={`badge bg-${notif.type === 'fraud_alert' ? 'danger' : 'info'}`}>
                            {notif.type}
                          </span>
                        </td>
                        <td>{notif.title}</td>
                        <td>
                          <span className={`badge bg-${notif.priority === 'critical' ? 'danger' : notif.priority === 'high' ? 'warning' : 'info'}`}>
                            {notif.priority}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${notif.is_read ? 'bg-success' : 'bg-warning'}`}>
                            {notif.is_read ? 'Read' : 'Unread'}
                          </span>
                        </td>
                        <td>{new Date(notif.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Audit Logs Tab */}
      {activeTab === 'audit' && (
        <div className="audit-tab">
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">Audit Logs</h5>
            </div>
            <div className="card-body">
              <div className="table-responsive">
                <table className="table table-striped">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Action</th>
                      <th>Description</th>
                      <th>IP Address</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map(log => (
                      <tr key={log.id}>
                        <td>{log.user}</td>
                        <td>
                          <span className={`badge bg-${log.action === 'login' ? 'success' : log.action === 'fraud_detection' ? 'warning' : 'info'}`}>
                            {log.action}
                          </span>
                        </td>
                        <td>{log.description}</td>
                        <td>{log.ip_address}</td>
                        <td>{new Date(log.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
