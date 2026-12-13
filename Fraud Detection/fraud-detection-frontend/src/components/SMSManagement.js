import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { 
  FaSms, FaPhone, FaCog, FaFlask, FaCheckCircle, 
  FaExclamationTriangle, FaInfoCircle, FaPlay, FaStop
} from 'react-icons/fa';
import apiService from '../services/api';

const SMSManagement = () => {
  const [smsConfig, setSmsConfig] = useState({
    provider: 'twilio',
    enabled: false,
    testResult: null
  });
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('Test SMS from Fraud Detection System');
  const [isTesting, setIsTesting] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchSMSConfig = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiService.testSMSService();
      if (response.success) {
        setSmsConfig(prev => ({
          ...prev,
          testResult: response.test_result
        }));
      }
    } catch (error) {
      console.error('Error fetching SMS config:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSMSConfig();
  }, [fetchSMSConfig]);

  const handleTestConnection = async () => {
    try {
      setIsTesting(true);
      const response = await apiService.testSMSService();
      
      if (response.success) {
        setSmsConfig({
          ...smsConfig,
          testResult: response.test_result
        });
        
        if (response.test_result.status === 'success') {
          toast.success('SMS service connection successful');
        } else if (response.test_result.status === 'disabled') {
          toast.warning('SMS service is disabled');
        } else {
          toast.error('SMS service connection failed');
        }
      } else {
        toast.error('Failed to test SMS service');
      }
    } catch (error) {
      console.error('Error testing SMS connection:', error);
      toast.error('Failed to test SMS service');
    } finally {
      setIsTesting(false);
    }
  };

  const handleSendTestSMS = async () => {
    if (!testPhone) {
      toast.error('Please enter a phone number');
      return;
    }

    try {
      setIsTesting(true);
      const response = await apiService.sendTestSMS({
        phone_number: testPhone,
        message: testMessage
      });
      
      if (response.success) {
        toast.success('Test SMS sent successfully');
      } else {
        toast.error(response.error || 'Failed to send test SMS');
      }
    } catch (error) {
      console.error('Error sending test SMS:', error);
      toast.error('Failed to send test SMS');
    } finally {
      setIsTesting(false);
    }
  };

  const getStatusIcon = () => {
    if (!smsConfig.testResult) return <FaInfoCircle className="text-muted" />;
    
    switch (smsConfig.testResult.status) {
      case 'success':
        return <FaCheckCircle className="text-success" />;
      case 'disabled':
        return <FaStop className="text-warning" />;
      case 'error':
        return <FaExclamationTriangle className="text-danger" />;
      default:
        return <FaInfoCircle className="text-muted" />;
    }
  };

  const getStatusText = () => {
    if (!smsConfig.testResult) return 'Unknown';
    
    switch (smsConfig.testResult.status) {
      case 'success':
        return 'Connected';
      case 'disabled':
        return 'Disabled';
      case 'error':
        return 'Error';
      default:
        return 'Unknown';
    }
  };

  const getStatusClass = () => {
    if (!smsConfig.testResult) return 'text-muted';
    
    switch (smsConfig.testResult.status) {
      case 'success':
        return 'text-success';
      case 'disabled':
        return 'text-warning';
      case 'error':
        return 'text-danger';
      default:
        return 'text-muted';
    }
  };

  if (loading) {
    return (
      <div className="text-center p-4">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="sms-management">
      <div className="row mb-4">
        <div className="col-12">
          <h2 className="mb-3">
            <FaSms className="me-2" />
            SMS Service Management
          </h2>
        </div>
      </div>

      <div className="row">
        {/* SMS Configuration */}
        <div className="col-md-6 mb-4">
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">
                <FaCog className="me-2" />
                SMS Configuration
              </h5>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label">Service Status</label>
                <div className="d-flex align-items-center">
                  {getStatusIcon()}
                  <span className={`ms-2 ${getStatusClass()}`}>
                    {getStatusText()}
                  </span>
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label">Provider</label>
                <select 
                  className="form-select"
                  value={smsConfig.provider}
                  onChange={(e) => setSmsConfig({...smsConfig, provider: e.target.value})}
                >
                  <option value="twilio">Twilio</option>
                  <option value="aws_sns">AWS SNS</option>
                  <option value="messagebird">MessageBird</option>
                </select>
              </div>

              <div className="mb-3">
                <div className="form-check form-switch">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="smsEnabled"
                    checked={smsConfig.enabled}
                    onChange={(e) => setSmsConfig({...smsConfig, enabled: e.target.checked})}
                  />
                  <label className="form-check-label" htmlFor="smsEnabled">
                    Enable SMS Service
                  </label>
                </div>
              </div>

              <button
                className="btn btn-primary"
                onClick={handleTestConnection}
                disabled={isTesting}
              >
                {isTesting ? (
                  <>
                    <div className="spinner-border spinner-border-sm me-2" />
                    Testing...
                  </>
                ) : (
                  <>
                    <FaFlask className="me-2" />
                    Test Connection
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Test SMS */}
        <div className="col-md-6 mb-4">
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">
                <FaPhone className="me-2" />
                Send Test SMS
              </h5>
            </div>
            <div className="card-body">
              <div className="mb-3">
                <label className="form-label">Phone Number</label>
                <input
                  type="tel"
                  className="form-control"
                  placeholder="+1234567890"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                />
                <div className="form-text">
                  Enter phone number in international format
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label">Message</label>
                <textarea
                  className="form-control"
                  rows="3"
                  placeholder="Enter test message..."
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                />
              </div>

              <button
                className="btn btn-success"
                onClick={handleSendTestSMS}
                disabled={isTesting || !testPhone}
              >
                {isTesting ? (
                  <>
                    <div className="spinner-border spinner-border-sm me-2" />
                    Sending...
                  </>
                ) : (
                  <>
                    <FaPlay className="me-2" />
                    Send Test SMS
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Test Results */}
        {smsConfig.testResult && (
          <div className="col-12 mb-4">
            <div className="card">
              <div className="card-header">
                <h5 className="mb-0">
                  <FaInfoCircle className="me-2" />
                  Test Results
                </h5>
              </div>
              <div className="card-body">
                <div className="row">
                  <div className="col-md-6">
                    <h6>Connection Status</h6>
                    <div className={`alert alert-${smsConfig.testResult.status === 'success' ? 'success' : smsConfig.testResult.status === 'disabled' ? 'warning' : 'danger'}`}>
                      <strong>Status:</strong> {smsConfig.testResult.status}<br />
                      <strong>Message:</strong> {smsConfig.testResult.message}
                    </div>
                  </div>
                  
                  <div className="col-md-6">
                    <h6>Provider Information</h6>
                    <div className="table-responsive">
                      <table className="table table-sm">
                        <tbody>
                          <tr>
                            <td>Provider</td>
                            <td>{smsConfig.provider}</td>
                          </tr>
                          <tr>
                            <td>Enabled</td>
                            <td>{smsConfig.enabled ? 'Yes' : 'No'}</td>
                          </tr>
                          <tr>
                            <td>Last Test</td>
                            <td>{new Date().toLocaleString()}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SMS Configuration Guide */}
        <div className="col-12">
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">
                <FaInfoCircle className="me-2" />
                Configuration Guide
              </h5>
            </div>
            <div className="card-body">
              <div className="row">
                <div className="col-md-4">
                  <h6>Twilio Configuration</h6>
                  <div className="alert alert-info">
                    <strong>Required Environment Variables:</strong><br />
                    TWILIO_ACCOUNT_SID<br />
                    TWILIO_AUTH_TOKEN<br />
                    TWILIO_PHONE_NUMBER<br />
                    SMS_ENABLED=true<br />
                    SMS_PROVIDER=twilio
                  </div>
                </div>
                
                <div className="col-md-4">
                  <h6>AWS SNS Configuration</h6>
                  <div className="alert alert-info">
                    <strong>Required Environment Variables:</strong><br />
                    AWS_ACCESS_KEY_ID<br />
                    AWS_SECRET_ACCESS_KEY<br />
                    AWS_REGION<br />
                    SMS_ENABLED=true<br />
                    SMS_PROVIDER=aws_sns
                  </div>
                </div>
                
                <div className="col-md-4">
                  <h6>MessageBird Configuration</h6>
                  <div className="alert alert-info">
                    <strong>Required Environment Variables:</strong><br />
                    MESSAGEBIRD_API_KEY<br />
                    MESSAGEBIRD_ORIGINATOR<br />
                    SMS_ENABLED=true<br />
                    SMS_PROVIDER=messagebird
                  </div>
                </div>
              </div>
              
              <div className="mt-3">
                <h6>Installation Instructions</h6>
                <div className="alert alert-warning">
                  <strong>Install required packages:</strong><br />
                  <code>pip install twilio</code> (for Twilio)<br />
                  <code>pip install boto3</code> (for AWS SNS)<br />
                  <code>pip install messagebird</code> (for MessageBird)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SMSManagement;
