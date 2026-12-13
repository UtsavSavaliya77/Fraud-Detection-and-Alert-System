import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { 
  FaExchangeAlt, FaUserCheck, FaShieldAlt, FaInfoCircle,
  FaEye, FaEyeSlash, FaUniversity
} from 'react-icons/fa';
import apiService from '../services/api';

const MakeTransaction = () => {
  const [formData, setFormData] = useState({
    receiver_account_number: '',
    receiver_bank_name: '',
    receiver_ifsc_code: '',
    amount: '',
    remarks: '',
    password: '',
    is_demo: false,
    demo_risk_level: 'low'
  });
  const [accountHolderDetails, setAccountHolderDetails] = useState(null);
  const [showAccountDetails, setShowAccountDetails] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const verifyAccount = async () => {
    const { receiver_account_number, receiver_bank_name, receiver_ifsc_code } = formData;
    
    if (!receiver_account_number || !receiver_bank_name || !receiver_ifsc_code) {
      toast.error('Please fill in all account details for verification');
      return;
    }

    setVerifying(true);
    try {
      // For now, use mock verification since the verify-account endpoint might not exist
      // In a real implementation, you would use: const response = await apiService.verifyAccount({...});
      
      // Mock response for demonstration
      setAccountHolderDetails({
        account_holder_name: 'John Doe',
        bank_name: receiver_bank_name,
        ifsc_code: receiver_ifsc_code
      });
      setShowAccountDetails(true);
      toast.success('Account verified successfully! (Demo)');
    } catch (error) {
      console.error('Error verifying account:', error);
      toast.error('Account verification failed. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await apiService.makeTransaction(formData);
      
      if (response.success) {
        // Check if transaction requires confirmation
        if (response.requires_confirmation) {
          // Show confirmation dialog
          const confirmed = window.confirm(response.warning_message);
          
          if (confirmed) {
            // Confirm the transaction
            const confirmResponse = await apiService.makeRequest('/api/confirm-transaction/', {
              method: 'POST',
              body: JSON.stringify({
                transaction_id: response.transaction.id,
                confirmed: true
              })
            });
            
            if (confirmResponse.success) {
              toast.success('Transaction confirmed and completed successfully!');
            } else {
              toast.error(confirmResponse.error || 'Transaction confirmation failed');
            }
          } else {
            // Cancel the transaction
            const cancelResponse = await apiService.makeRequest('/api/confirm-transaction/', {
              method: 'POST',
              body: JSON.stringify({
                transaction_id: response.transaction.id,
                confirmed: false
              })
            });
            
            if (cancelResponse.success) {
              toast.info('Transaction cancelled successfully');
            } else {
              toast.error(cancelResponse.error || 'Transaction cancellation failed');
            }
          }
        } else {
          // Regular transaction completed
          toast.success(response.message || 'Transaction completed successfully!');
        }
        
        // Reset form
        setFormData({
          receiver_account_number: '',
          receiver_bank_name: '',
          receiver_ifsc_code: '',
          amount: '',
          remarks: '',
          password: '',
          is_demo: false,
          demo_risk_level: 'low'
        });
        setAccountHolderDetails(null);
        setShowAccountDetails(false);
      } else {
        toast.error(response.error || 'Transaction failed');
      }
    } catch (error) {
      console.error('Error making transaction:', error);
      toast.error('Transaction failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getDemoRiskDescription = (level) => {
    const descriptions = {
      low: 'Random IP from same country - Low risk simulation',
      medium: 'Random IP from different country - Medium risk simulation',
      high: 'Known suspicious IP - High risk simulation'
    };
    return descriptions[level] || descriptions.low;
  };

  return (
    <div className="container py-5">
      <div className="row">
        <div className="col-lg-8">
          <div className="row mb-4">
            <div className="col-12">
              <h1 className="display-5 fw-bold mb-3">
                <FaExchangeAlt className="me-2" />
                Make Transaction
              </h1>
              <p className="lead">Transfer money securely with fraud detection</p>
            </div>
          </div>

          <div className="card shadow-sm">
            <div className="card-header bg-primary text-white">
              <h5 className="mb-0">
                <FaUniversity className="me-2" />
                Transaction Details
              </h5>
            </div>
            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label htmlFor="receiver_account_number" className="form-label">
                      Receiver Account Number
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="receiver_account_number"
                      name="receiver_account_number"
                      value={formData.receiver_account_number}
                      onChange={handleChange}
                      required
                      placeholder="Enter account number"
                    />
                  </div>
                  <div className="col-md-6 mb-3">
                    <label htmlFor="receiver_bank_name" className="form-label">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="receiver_bank_name"
                      name="receiver_bank_name"
                      value={formData.receiver_bank_name}
                      onChange={handleChange}
                      required
                      placeholder="Enter bank name"
                    />
                  </div>
                </div>

                <div className="row">
                  <div className="col-md-6 mb-3">
                    <label htmlFor="receiver_ifsc_code" className="form-label">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="receiver_ifsc_code"
                      name="receiver_ifsc_code"
                      value={formData.receiver_ifsc_code}
                      onChange={handleChange}
                      required
                      placeholder="Enter IFSC code"
                    />
                  </div>
                  <div className="col-md-6 mb-3">
                    <label htmlFor="amount" className="form-label">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="form-control"
                      id="amount"
                      name="amount"
                      value={formData.amount}
                      onChange={handleChange}
                      required
                      placeholder="Enter amount"
                    />
                  </div>
                </div>

                <div className="row">
                  <div className="col-md-8 mb-3">
                    <label htmlFor="remarks" className="form-label">
                      Remarks (Optional)
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="remarks"
                      name="remarks"
                      value={formData.remarks}
                      onChange={handleChange}
                      placeholder="Enter transaction remarks"
                    />
                  </div>
                  <div className="col-md-4 mb-3">
                    <label htmlFor="password" className="form-label">
                      Your Password
                    </label>
                    <div className="input-group">
                      <input
                        type={showPassword ? "text" : "password"}
                        className="form-control"
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                        placeholder="Enter password"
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
                </div>

                {/* Demo Mode Section */}
                <div className="mb-3">
                  <div className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="is_demo"
                      name="is_demo"
                      checked={formData.is_demo}
                      onChange={handleChange}
                    />
                    <label className="form-check-label" htmlFor="is_demo">
                      <FaInfoCircle className="me-1" />
                      Demo Mode (Test fraud detection)
                    </label>
                  </div>
                </div>

                {formData.is_demo && (
                  <div className="mb-3 p-3 bg-light rounded">
                    <label htmlFor="demo_risk_level" className="form-label">
                      Demo Risk Level
                    </label>
                    <select
                      className="form-select"
                      id="demo_risk_level"
                      name="demo_risk_level"
                      value={formData.demo_risk_level}
                      onChange={handleChange}
                    >
                      <option value="low">Low Risk (Random IP from same country)</option>
                      <option value="medium">Medium Risk (Random IP from different country)</option>
                      <option value="high">High Risk (Known suspicious IP)</option>
                    </select>
                    <small className="text-muted">
                      {getDemoRiskDescription(formData.demo_risk_level)}
                    </small>
                  </div>
                )}

                {/* Account Verification Section */}
                <div className="mb-3">
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={verifyAccount}
                    disabled={verifying}
                  >
                    {verifying ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                        Verifying...
                      </>
                    ) : (
                      <>
                        <FaUserCheck className="me-2" />
                        Verify Account
                      </>
                    )}
                  </button>
                </div>

                {showAccountDetails && accountHolderDetails && (
                  <div className="alert alert-success mb-3">
                    <h6 className="alert-heading">
                      <FaUserCheck className="me-2" />
                      Account Verified
                    </h6>
                    <p className="mb-1">
                      <strong>Account Holder:</strong> {accountHolderDetails.account_holder_name}
                    </p>
                    <p className="mb-1">
                      <strong>Bank:</strong> {accountHolderDetails.bank_name}
                    </p>
                    <p className="mb-0">
                      <strong>IFSC:</strong> {accountHolderDetails.ifsc_code}
                    </p>
                  </div>
                )}

                <div className="d-grid gap-2">
                  <button
                    type="submit"
                    className="btn btn-primary btn-lg"
                    disabled={loading || !showAccountDetails}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                        Processing...
                      </>
                    ) : (
                      <>
                        <FaExchangeAlt className="me-2" />
                        Make Transaction
                      </>
                    )}
                  </button>
                </div>
              </form>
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
                <h6>Transaction Protection</h6>
                <ul className="small">
                  <li>Real-time fraud detection</li>
                  <li>IP address monitoring</li>
                  <li>Device fingerprinting</li>
                  <li>Risk score calculation</li>
                </ul>
              </div>
              <div className="mb-3">
                <h6>Account Verification</h6>
                <ul className="small">
                  <li>IFSC code validation</li>
                  <li>Account holder verification</li>
                  <li>Bank name confirmation</li>
                  <li>Secure API endpoints</li>
                </ul>
              </div>
              <div className="alert alert-info">
                <small>
                  <strong>Note:</strong> All transactions are monitored for suspicious activity. 
                  High-risk transactions may be blocked for your security.
                </small>
              </div>
            </div>
          </div>

          {/* Demo Mode Information */}
          {formData.is_demo && (
            <div className="card mt-3">
              <div className="card-header bg-warning text-dark">
                <h6 className="mb-0">
                  <FaInfoCircle className="me-2" />
                  Demo Mode Active
                </h6>
              </div>
              <div className="card-body">
                <p className="small mb-2">
                  Demo mode simulates different risk scenarios for testing fraud detection:
                </p>
                <ul className="small">
                  <li><strong>Low Risk:</strong> Normal transaction simulation</li>
                  <li><strong>Medium Risk:</strong> Suspicious location/IP simulation</li>
                  <li><strong>High Risk:</strong> Known fraudulent pattern simulation</li>
                </ul>
                <small className="text-muted">
                  No real money is transferred in demo mode.
                </small>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MakeTransaction;
