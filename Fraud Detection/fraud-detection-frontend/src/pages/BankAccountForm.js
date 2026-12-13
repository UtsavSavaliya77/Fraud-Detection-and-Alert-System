import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  FaUniversity, FaCreditCard, FaShieldAlt,
  FaSave, FaEdit, FaTrash, FaPlus, FaMapMarkerAlt, FaPhone
} from 'react-icons/fa';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';

const BankAccountForm = () => {
  const [accounts, setAccounts] = useState([]);
  const [formData, setFormData] = useState({
    account_number: '',
    bank_name: '',
    ifsc_code: '',
    account_holder_name: '',
    branch_name: '',
    mobile_number: '',
    is_primary: false
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/bank-accounts/`, { withCredentials: true });
      setAccounts(response.data || []);
      setFetching(false);
    } catch (error) {
      console.error('Error fetching accounts:', error);
      setFetching(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isEditing) {
        const response = await axios.put(`${API_BASE_URL}/api/bank-accounts/${editingId}/`, formData, { withCredentials: true });
        if (response.data.success) {
          toast.success('Account updated successfully!');
          resetForm();
          fetchAccounts();
        }
      } else {
        const response = await axios.post(`${API_BASE_URL}/api/bank-accounts/`, formData, { withCredentials: true });
        if (response.data.success) {
          toast.success('Account added successfully!');
          resetForm();
          fetchAccounts();
        }
      }
    } catch (error) {
      toast.error('Failed to save account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (account) => {
    setFormData({
      account_number: account.account_number,
      bank_name: account.bank_name,
      ifsc_code: account.ifsc_code,
      account_holder_name: account.account_holder_name,
      branch_name: account.branch_name || '',
      mobile_number: account.mobile_number || '',
      is_primary: account.is_primary || false
    });
    setIsEditing(true);
    setEditingId(account.id);
  };

  const handleDelete = async (accountId) => {
    if (window.confirm('Are you sure you want to delete this account?')) {
      try {
        const response = await axios.delete(`${API_BASE_URL}/api/bank-accounts/${accountId}/`, { withCredentials: true });
        if (response.data.success) {
          toast.success('Account deleted successfully!');
          fetchAccounts();
        }
      } catch (error) {
        toast.error('Failed to delete account');
      }
    }
  };

  const handleSetPrimary = async (accountId) => {
    try {
      const response = await axios.put(`${API_BASE_URL}/api/bank-accounts/${accountId}/set-primary/`, {}, { withCredentials: true });
      if (response.data.success) {
        toast.success('Primary account updated successfully!');
        fetchAccounts();
      }
    } catch (error) {
      toast.error('Failed to set primary account');
    }
  };

  const resetForm = () => {
    setFormData({
      account_number: '',
      bank_name: '',
      ifsc_code: '',
      account_holder_name: '',
      branch_name: '',
      mobile_number: '',
      is_primary: false
    });
    setIsEditing(false);
    setEditingId(null);
  };

  const maskAccountNumber = (accountNumber) => {
    if (!accountNumber) return '';
    return `${accountNumber.slice(0, 4)}****${accountNumber.slice(-4)}`;
  };

  if (fetching) {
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
      <div className="row">
        <div className="col-lg-8">
          {/* Header */}
          <div className="row mb-4">
            <div className="col-12">
              <h1 className="display-5 fw-bold mb-3">
                <FaUniversity className="me-2" />
                Bank Account Management
              </h1>
              <p className="lead">Add and manage your bank accounts for secure transactions</p>
            </div>
          </div>

          {/* Account Form */}
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-primary text-white">
              <h5 className="mb-0">
                {isEditing ? (
                  <>
                    <FaEdit className="me-2" />
                    Edit Bank Account
                  </>
                ) : (
                  <>
                    <FaPlus className="me-2" />
                    Add New Bank Account
                  </>
                )}
              </h5>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label htmlFor="account_holder_name" className="form-label">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="account_holder_name"
                      name="account_holder_name"
                      value={formData.account_holder_name}
                      onChange={handleChange}
                      required
                      placeholder="Enter name as per bank account"
                    />
                  </div>
                  <div className="col-md-6 mb-3">
                    <label htmlFor="account_number" className="form-label">
                      Account Number
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="account_number"
                      name="account_number"
                      value={formData.account_number}
                      onChange={handleChange}
                      required
                      placeholder="Enter account number"
                    />
                  </div>
                </div>

                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label htmlFor="bank_name" className="form-label">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="bank_name"
                      name="bank_name"
                      value={formData.bank_name}
                      onChange={handleChange}
                      required
                      placeholder="Enter bank name"
                    />
                  </div>
                  <div className="col-md-6 mb-3">
                    <label htmlFor="ifsc_code" className="form-label">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="ifsc_code"
                      name="ifsc_code"
                      value={formData.ifsc_code}
                      onChange={handleChange}
                      required
                      placeholder="Enter IFSC code"
                    />
                  </div>
                </div>

                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label htmlFor="branch_name" className="form-label">
                      <FaMapMarkerAlt className="me-1" />
                      Branch Name
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="branch_name"
                      name="branch_name"
                      value={formData.branch_name}
                      onChange={handleChange}
                      required
                      placeholder="Enter branch name"
                    />
                  </div>
                  <div className="col-md-6 mb-3">
                    <label htmlFor="mobile_number" className="form-label">
                      <FaPhone className="me-1" />
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      className="form-control"
                      id="mobile_number"
                      name="mobile_number"
                      value={formData.mobile_number}
                      onChange={handleChange}
                      required
                      placeholder="Enter 10-digit mobile number"
                      pattern="[0-9]{10}"
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <div className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="is_primary"
                      name="is_primary"
                      checked={formData.is_primary}
                      onChange={handleChange}
                    />
                    <label className="form-check-label" htmlFor="is_primary">
                      Set as primary account
                    </label>
                  </div>
                </div>

                <div className="d-flex gap-2">
                  <button 
                    type="submit" 
                    className="btn btn-primary"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                        Saving...
                      </>
                    ) : (
                      <>
                        <FaSave className="me-2" />
                        {isEditing ? 'Update Account' : 'Add Account'}
                      </>
                    )}
                  </button>
                  {isEditing && (
                    <button 
                      type="button" 
                      className="btn btn-secondary"
                      onClick={resetForm}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* Accounts List */}
          <div className="card shadow-sm">
            <div className="card-header bg-white">
              <h5 className="mb-0">
                <FaCreditCard className="me-2 text-primary" />
                Your Bank Accounts
              </h5>
            </div>
            <div className="card-body p-0">
              {accounts.length === 0 ? (
                <div className="text-center py-5">
                  <FaUniversity className="text-muted fa-3x mb-3" />
                  <h5>No bank accounts found</h5>
                  <p className="text-muted">Add your first bank account to get started.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Account Holder</th>
                        <th>Account Number</th>
                        <th>Bank & Branch</th>
                        <th>Mobile</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accounts.map((account) => (
                        <tr key={account.id}>
                          <td>
                            <strong>{account.account_holder_name}</strong>
                            {account.is_primary && (
                              <span className="badge bg-success ms-2">Primary</span>
                            )}
                          </td>
                          <td>
                            <code>{maskAccountNumber(account.account_number)}</code>
                          </td>
                          <td>
                            <div>
                              <strong>{account.bank_name}</strong>
                              {account.branch_name && (
                                <div className="small text-muted">{account.branch_name}</div>
                              )}
                            </div>
                          </td>
                          <td>
                            {account.mobile_number && (
                              <code>{account.mobile_number}</code>
                            )}
                          </td>
                          <td>
                            <span className={`badge ${account.is_active ? 'bg-success' : 'bg-danger'}`}>
                              {account.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <div className="btn-group btn-group-sm">
                              {!account.is_primary && (
                                <button 
                                  className="btn btn-outline-success"
                                  onClick={() => handleSetPrimary(account.id)}
                                  title="Set as Primary"
                                >
                                  <FaShieldAlt />
                                </button>
                              )}
                              <button 
                                className="btn btn-outline-primary"
                                onClick={() => handleEdit(account)}
                                title="Edit"
                              >
                                <FaEdit />
                              </button>
                              <button 
                                className="btn btn-outline-danger"
                                onClick={() => handleDelete(account.id)}
                                title="Delete"
                              >
                                <FaTrash />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Security Information */}
        <div className="col-lg-4">
          <div className="card">
            <div className="card-header bg-white">
              <h5 className="mb-0">
                <FaShieldAlt className="me-2 text-success" />
                Security Features
              </h5>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <h6>Account Protection</h6>
                <ul className="small">
                  <li>Encrypted storage</li>
                  <li>Secure verification</li>
                  <li>Fraud detection</li>
                  <li>IFSC validation</li>
                </ul>
              </div>
              <div className="mb-3">
                <h6>Transaction Security</h6>
                <ul className="small">
                  <li>Real-time monitoring</li>
                  <li>Multi-factor authentication</li>
                  <li>Secure API endpoints</li>
                  <li>Primary account designation</li>
                </ul>
              </div>
              <div className="alert alert-info">
                <small>
                  <strong>Note:</strong> Your account information is securely stored and 
                  only used for transaction processing. Primary accounts are used for outgoing transactions.
                </small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BankAccountForm;
