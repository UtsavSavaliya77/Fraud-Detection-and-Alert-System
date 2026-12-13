import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  FaUser, FaShieldAlt, FaHistory, FaExclamationTriangle, FaCheckCircle,
  FaClock, FaGlobe, FaMobile, FaEdit, FaSave, FaTimes,
  FaUserShield, FaLock, FaEye, FaEyeSlash, FaSpinner
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import apiService from '../services/api';

const Profile = () => {
  const { user, updateUser } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileData, setProfileData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    email_notifications: true,
    sms_notifications: false
  });
  const [loginHistory, setLoginHistory] = useState([]);
  const [failedLogins, setFailedLogins] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [transactionStats, setTransactionStats] = useState({
    total_sent: 0,
    total_received: 0,
    total_amount_sent: 0,
    total_amount_received: 0
  });
  const [showPassword, setShowPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });

  useEffect(() => {
    fetchProfileData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchProfileData = async () => {
    try {
      setProfileLoading(true);
      const response = await apiService.getProfile();
      
      if (response.success) {
        const userData = response.user;
        
        // Set profile data
        setProfileData({
          first_name: userData.first_name || '',
          last_name: userData.last_name || '',
          email: userData.email || '',
          phone_number: userData.phone_number || '',
          email_notifications: (userData.email_notifications !== undefined) ? userData.email_notifications : true,
          sms_notifications: (userData.sms_notifications !== undefined) ? userData.sms_notifications : false
        });

        // Set login history
        if (response.login_history) {
          setLoginHistory(response.login_history);
        }

        // Set failed logins
        if (response.failed_logins) {
          setFailedLogins(response.failed_logins);
        }

        // Debug logging
        console.log('Profile data loaded:', {
          user: response.user,
          loginHistory: response.login_history,
          failedLogins: response.failed_logins,
          bankAccounts: response.bank_accounts
        });

        // Set bank accounts
        if (response.bank_accounts) {
          setBankAccounts(response.bank_accounts);
        }

        // Calculate transaction stats
        if (response.sent_transactions) {
          const totalSent = response.sent_transactions.length;
          const totalAmountSent = response.sent_transactions.reduce((sum, tx) => sum + parseFloat(tx.amount), 0);
          
          setTransactionStats(prev => ({
            ...prev,
            total_sent: totalSent,
            total_amount_sent: totalAmountSent
          }));
        }

        // Update user context
        updateUser(userData);
      } else {
        toast.error('Failed to load profile data');
      }
    } catch (error) {
      console.error('Error fetching profile data:', error);
      toast.error('Error loading profile data');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setProfileData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handlePasswordChange = (e) => {
    setPasswordData({
      ...passwordData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      console.log('Submitting profile data:', profileData);
      const response = await apiService.updateProfile(profileData);
      
      if (response.success) {
        updateUser(response.user);
        setIsEditing(false);
        toast.success('Profile updated successfully!');
        // Refresh profile data
        fetchProfileData();
      } else {
        toast.error(response.error || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('An error occurred while updating profile');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    
    if (passwordData.new_password !== passwordData.confirm_password) {
      toast.error('New passwords do not match');
      return;
    }

    if (passwordData.new_password.length < 8) {
      toast.error('Password must be at least 8 characters long');
      return;
    }

    setLoading(true);

    try {
      const response = await apiService.changePassword(passwordData);
      
      if (response.success) {
        setPasswordData({
          current_password: '',
          new_password: '',
          confirm_password: ''
        });
        toast.success('Password changed successfully!');
      } else {
        toast.error(response.error || 'Failed to change password');
      }
    } catch (error) {
      console.error('Error changing password:', error);
      toast.error('An error occurred while changing password');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };

  const formatAmount = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount || 0);
  };

  if (profileLoading) {
    return (
      <div className="container py-5">
        <div className="row justify-content-center">
          <div className="col-md-8 text-center">
            <FaSpinner className="fa-spin fa-3x text-primary mb-3" />
            <h4>Loading Profile...</h4>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5">
      <div className="row">
        {/* Profile Information */}
        <div className="col-lg-8">
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-primary text-white d-flex justify-content-between align-items-center">
              <h5 className="mb-0">
                <FaUser className="me-2" />
                Profile Information
              </h5>
              <button 
                className="btn btn-light btn-sm"
                onClick={() => setIsEditing(!isEditing)}
              >
                {isEditing ? <FaTimes /> : <FaEdit />}
              </button>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label htmlFor="first_name" className="form-label">First Name</label>
                    <input
                      type="text"
                      className="form-control"
                      id="first_name"
                      name="first_name"
                      value={profileData.first_name}
                      onChange={handleChange}
                      disabled={!isEditing}
                    />
                  </div>
                  <div className="col-md-6 mb-3">
                    <label htmlFor="last_name" className="form-label">Last Name</label>
                    <input
                      type="text"
                      className="form-control"
                      id="last_name"
                      name="last_name"
                      value={profileData.last_name}
                      onChange={handleChange}
                      disabled={!isEditing}
                    />
                  </div>
                </div>
                <div className="mb-3">
                  <label htmlFor="email" className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-control"
                    id="email"
                    name="email"
                    value={profileData.email}
                    onChange={handleChange}
                    disabled={!isEditing}
                  />
                </div>
                <div className="mb-3">
                  <label htmlFor="phone_number" className="form-label">Phone Number</label>
                  <input
                    type="tel"
                    className="form-control"
                    id="phone_number"
                    name="phone_number"
                    value={profileData.phone_number}
                    onChange={handleChange}
                    disabled={!isEditing}
                  />
                </div>
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="email_notifications"
                        name="email_notifications"
                        checked={profileData.email_notifications}
                        onChange={handleChange}
                        disabled={!isEditing}
                      />
                      <label className="form-check-label" htmlFor="email_notifications">
                        Email Notifications
                      </label>
                    </div>
                  </div>
                  <div className="col-md-6 mb-3">
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="sms_notifications"
                        name="sms_notifications"
                        checked={profileData.sms_notifications}
                        onChange={handleChange}
                        disabled={!isEditing}
                      />
                      <label className="form-check-label" htmlFor="sms_notifications">
                        SMS Notifications
                      </label>
                    </div>
                  </div>
                </div>
                {isEditing && (
                  <div className="d-flex gap-2">
                    <button 
                      type="submit" 
                      className="btn btn-primary"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <FaSpinner className="fa-spin me-2" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <FaSave className="me-2" />
                          Save Changes
                        </>
                      )}
                    </button>
                    <button 
                      type="button" 
                      className="btn btn-secondary"
                      onClick={() => setIsEditing(false)}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* Change Password */}
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-warning text-dark">
              <h5 className="mb-0">
                <FaLock className="me-2" />
                Change Password
              </h5>
            </div>
            <div className="card-body">
              <form onSubmit={handlePasswordSubmit}>
                <div className="mb-3">
                  <label htmlFor="current_password" className="form-label">Current Password</label>
                  <div className="input-group">
                    <input
                      type={showPassword ? "text" : "password"}
                      className="form-control"
                      id="current_password"
                      name="current_password"
                      value={passwordData.current_password}
                      onChange={handlePasswordChange}
                      required
                    />
                    <button 
                      type="button" 
                      className="btn btn-outline-secondary"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                </div>
                <div className="mb-3">
                  <label htmlFor="new_password" className="form-label">New Password</label>
                  <input
                    type="password"
                    className="form-control"
                    id="new_password"
                    name="new_password"
                    value={passwordData.new_password}
                    onChange={handlePasswordChange}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label htmlFor="confirm_password" className="form-label">Confirm New Password</label>
                  <input
                    type="password"
                    className="form-control"
                    id="confirm_password"
                    name="confirm_password"
                    value={passwordData.confirm_password}
                    onChange={handlePasswordChange}
                    required
                  />
                </div>
                <button 
                  type="submit" 
                  className="btn btn-warning"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <FaSpinner className="fa-spin me-2" />
                      Changing...
                    </>
                  ) : (
                    <>
                      <FaLock className="me-2" />
                      Change Password
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Bank Accounts */}
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-success text-white">
              <h5 className="mb-0">
                <FaUserShield className="me-2" />
                Bank Accounts
              </h5>
            </div>
            <div className="card-body">
              {bankAccounts.length > 0 ? (
                <div className="table-responsive">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Account Holder</th>
                        <th>Bank Name</th>
                        <th>Account Number</th>
                        <th>Balance</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bankAccounts.map((account) => (
                        <tr key={account.id}>
                          <td>{account.account_holder_name}</td>
                          <td>{account.bank_name}</td>
                          <td><code>{account.account_number}</code></td>
                          <td>{formatAmount(account.current_balance)}</td>
                          <td>
                            <span className={`badge ${account.is_active ? 'bg-success' : 'bg-danger'}`}>
                              {account.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted">No bank accounts found.</p>
              )}
            </div>
          </div>

          {/* Login History */}
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-info text-white">
              <h5 className="mb-0">
                <FaHistory className="me-2" />
                Recent Login History
              </h5>
            </div>
            <div className="card-body">
              {loginHistory.length > 0 ? (
                <div className="table-responsive">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Date & Time</th>
                        <th>IP Address</th>
                        <th>Device ID</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loginHistory.map((login, index) => (
                        <tr key={index}>
                          <td>{formatDate(login.login_time)}</td>
                          <td><code>{login.ip_address}</code></td>
                          <td><code>{login.device_id}</code></td>
                          <td>
                            <span className="badge bg-success">Success</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted">No login history available.</p>
              )}
            </div>
          </div>

          {/* Failed Login Attempts */}
          <div className="card shadow-sm">
            <div className="card-header bg-danger text-white">
              <h5 className="mb-0">
                <FaExclamationTriangle className="me-2" />
                Failed Login Attempts
              </h5>
            </div>
            <div className="card-body">
              {failedLogins.length > 0 ? (
                <div className="table-responsive">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Date & Time</th>
                        <th>IP Address</th>
                        <th>Device ID</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {failedLogins.map((attempt, index) => (
                        <tr key={index}>
                          <td>{formatDate(attempt.attempt_time)}</td>
                          <td><code>{attempt.ip_address}</code></td>
                          <td><code>{attempt.device_id}</code></td>
                          <td>
                            <span className="badge bg-danger">Failed</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted">No failed login attempts.</p>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="col-lg-4">
          {/* Account Security */}
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-success text-white">
              <h5 className="mb-0">
                <FaShieldAlt className="me-2" />
                Account Security
              </h5>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <h6>Security Status</h6>
                <div className="d-flex align-items-center mb-2">
                  <FaCheckCircle className="text-success me-2" />
                  <span>Two-factor authentication</span>
                </div>
                <div className="d-flex align-items-center mb-2">
                  <FaCheckCircle className="text-success me-2" />
                  <span>Strong password</span>
                </div>
                <div className="d-flex align-items-center mb-2">
                  <FaCheckCircle className="text-success me-2" />
                  <span>Account monitoring</span>
                </div>
              </div>
              <div className="mb-3">
                <h6>Last Login</h6>
                <p className="mb-1">
                  <FaClock className="me-2" />
                  {user?.last_login ? formatDate(user.last_login) : 'Never'}
                </p>
                <p className="mb-1">
                  <FaGlobe className="me-2" />
                  IP: {user?.last_login_ip || 'Unknown'}
                </p>
                <p className="mb-0">
                  <FaMobile className="me-2" />
                  Device: {user?.last_login_device || 'Unknown'}
                </p>
              </div>
            </div>
          </div>

          {/* Transaction Statistics */}
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-primary text-white">
              <h5 className="mb-0">
                <FaHistory className="me-2" />
                Transaction Statistics
              </h5>
            </div>
            <div className="card-body">
              <div className="row text-center">
                <div className="col-6 mb-3">
                  <h4 className="text-primary">{transactionStats.total_sent}</h4>
                  <small className="text-muted">Sent</small>
                </div>
                <div className="col-6 mb-3">
                  <h4 className="text-success">{transactionStats.total_received}</h4>
                  <small className="text-muted">Received</small>
                </div>
                <div className="col-6">
                  <h6 className="text-warning">{formatAmount(transactionStats.total_amount_sent)}</h6>
                  <small className="text-muted">Total Sent</small>
                </div>
                <div className="col-6">
                  <h6 className="text-info">{formatAmount(transactionStats.total_amount_received)}</h6>
                  <small className="text-muted">Total Received</small>
                </div>
              </div>
            </div>
          </div>

          {/* Account Information */}
          <div className="card shadow-sm">
            <div className="card-header bg-secondary text-white">
              <h5 className="mb-0">
                <FaUserShield className="me-2" />
                Account Information
              </h5>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <h6>Account Details</h6>
                <p className="mb-1">
                  <strong>Username:</strong> {user?.username}
                </p>
                <p className="mb-1">
                  <strong>Member Since:</strong> {user?.date_joined ? formatDate(user.date_joined) : 'Unknown'}
                </p>
                <p className="mb-1">
                  <strong>Status:</strong> 
                  <span className="badge bg-success ms-2">Active</span>
                </p>
                <p className="mb-0">
                  <strong>Failed Logins:</strong> {user?.failed_login_attempts || 0}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
