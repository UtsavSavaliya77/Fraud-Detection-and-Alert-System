import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  FaQrcode, FaKey, FaMobile, FaShieldAlt, 
  FaCheckCircle, FaTimes, FaDownload, FaCopy,
  FaEye, FaEyeSlash, FaRegCopy
} from 'react-icons/fa';
import apiService from '../services/api';

const MFASetup = () => {
  const [mfaStatus, setMfaStatus] = useState(null);
  const [setupData, setSetupData] = useState(null);
  const [showBackupCodes, setShowBackupCodes] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [loading, setLoading] = useState(true);
  const [setupLoading, setSetupLoading] = useState(false);
  const [disableLoading, setDisableLoading] = useState(false);

  useEffect(() => {
    fetchMFAStatus();
  }, []);

  const fetchMFAStatus = async () => {
    try {
      const response = await apiService.getMFAStatus();
      if (response.success) {
        setMfaStatus(response.mfa_status);
      }
    } catch (error) {
      console.error('Error fetching MFA status:', error);
    } finally {
      setLoading(false);
    }
  };

  const setupMFA = async () => {
    setSetupLoading(true);
    try {
      const response = await apiService.setupMFA();
      if (response.success) {
        setSetupData(response.setup_data);
        toast.success('MFA setup initiated successfully');
      }
    } catch (error) {
      toast.error('Failed to setup MFA');
    } finally {
      setSetupLoading(false);
    }
  };

  const disableMFA = async () => {
    setDisableLoading(true);
    try {
      const response = await apiService.disableMFA();
      if (response.success) {
        setMfaStatus({ enabled: false, totp_setup: false, backup_codes_count: 0 });
        setSetupData(null);
        toast.success('MFA disabled successfully');
      }
    } catch (error) {
      toast.error('Failed to disable MFA');
    } finally {
      setDisableLoading(false);
    }
  };

  const regenerateBackupCodes = async () => {
    try {
      const response = await apiService.regenerateBackupCodes();
      if (response.success) {
        setSetupData(prev => ({ ...prev, backup_codes: response.backup_codes }));
        toast.success('Backup codes regenerated successfully');
      }
    } catch (error) {
      toast.error('Failed to regenerate backup codes');
    }
  };

  const copyBackupCodes = () => {
    if (setupData?.backup_codes) {
      navigator.clipboard.writeText(setupData.backup_codes.join('\n'));
      setCopiedCodes(true);
      toast.success('Backup codes copied to clipboard');
      setTimeout(() => setCopiedCodes(false), 2000);
    }
  };

  const downloadBackupCodes = () => {
    if (setupData?.backup_codes) {
      const codesText = setupData.backup_codes.join('\n');
      const blob = new Blob([codesText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mfa_backup_codes.txt';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Backup codes downloaded');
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
    <div className="mfa-setup-container">
      <div className="row">
        <div className="col-lg-8 mx-auto">
          {/* Header */}
          <div className="text-center mb-4">
            <FaShieldAlt className="text-primary fa-3x mb-3" />
            <h3>Multi-Factor Authentication</h3>
            <p className="text-muted">
              Enhance your account security with two-factor authentication
            </p>
          </div>

          {/* MFA Status */}
          {mfaStatus && (
            <div className="card mb-4">
              <div className="card-body">
                <h5 className="card-title">Current Status</h5>
                <div className="row">
                  <div className="col-md-4">
                    <div className="d-flex align-items-center">
                      <FaShieldAlt className={`me-2 ${mfaStatus.enabled ? 'text-success' : 'text-muted'}`} />
                      <span>MFA Status: {mfaStatus.enabled ? 'Enabled' : 'Disabled'}</span>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="d-flex align-items-center">
                      <FaQrcode className={`me-2 ${mfaStatus.totp_setup ? 'text-success' : 'text-muted'}`} />
                      <span>TOTP Setup: {mfaStatus.totp_setup ? 'Complete' : 'Not Setup'}</span>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="d-flex align-items-center">
                      <FaKey className="me-2 text-info" />
                      <span>Backup Codes: {mfaStatus.backup_codes_remaining}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MFA Setup */}
          {!mfaStatus?.enabled && !setupData && (
            <div className="card mb-4">
              <div className="card-body text-center">
                <FaShieldAlt className="text-muted fa-2x mb-3" />
                <h5>Enable Two-Factor Authentication</h5>
                <p className="text-muted mb-3">
                  Protect your account with an additional layer of security using authenticator apps like Google Authenticator or Authy.
                </p>
                <button
                  className="btn btn-primary"
                  onClick={setupMFA}
                  disabled={setupLoading}
                >
                  {setupLoading ? (
                    <>
                      <div className="spinner-border spinner-border-sm me-2" />
                      Setting up...
                    </>
                  ) : (
                    <>
                      <FaShieldAlt className="me-2" />
                      Setup MFA
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Setup Instructions */}
          {setupData && (
            <div className="card mb-4">
              <div className="card-body">
                <h5 className="card-title">Setup Instructions</h5>
                
                {/* Step 1: Download App */}
                <div className="mb-4">
                  <h6>Step 1: Download an Authenticator App</h6>
                  <p className="text-muted">
                    Download one of these authenticator apps on your mobile device:
                  </p>
                  <div className="row">
                    <div className="col-md-4">
                      <div className="text-center p-3 border rounded">
                        <FaMobile className="text-primary fa-2x mb-2" />
                        <h6>Google Authenticator</h6>
                        <small className="text-muted">Available on iOS and Android</small>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="text-center p-3 border rounded">
                        <FaMobile className="text-primary fa-2x mb-2" />
                        <h6>Authy</h6>
                        <small className="text-muted">Cross-platform with backup</small>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="text-center p-3 border rounded">
                        <FaMobile className="text-primary fa-2x mb-2" />
                        <h6>Microsoft Authenticator</h6>
                        <small className="text-muted">Windows and mobile</small>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Scan QR Code */}
                <div className="mb-4">
                  <h6>Step 2: Scan QR Code</h6>
                  <p className="text-muted">
                    Open your authenticator app and scan this QR code:
                  </p>
                  <div className="text-center">
                    {setupData.qr_code && (
                      <img 
                        src={setupData.qr_code} 
                        alt="QR Code" 
                        className="img-fluid border rounded"
                        style={{ maxWidth: '200px' }}
                      />
                    )}
                    <div className="mt-2">
                      <small className="text-muted">
                        Or manually enter this code: <code>{setupData.secret}</code>
                      </small>
                    </div>
                  </div>
                </div>

                {/* Step 3: Backup Codes */}
                <div className="mb-4">
                  <h6>Step 3: Save Backup Codes</h6>
                  <p className="text-muted">
                    Save these backup codes in a secure location. You can use them to access your account if you lose your authenticator device.
                  </p>
                  
                  <div className="alert alert-warning">
                    <strong>Important:</strong> These codes are only shown once. Make sure to save them securely!
                  </div>

                  <div className="card">
                    <div className="card-header d-flex justify-content-between align-items-center">
                      <span>Backup Codes</span>
                      <div className="btn-group btn-group-sm">
                        <button
                          className="btn btn-outline-primary"
                          onClick={() => setShowBackupCodes(!showBackupCodes)}
                        >
                          {showBackupCodes ? <FaEyeSlash /> : <FaEye />}
                          {showBackupCodes ? ' Hide' : ' Show'}
                        </button>
                        <button
                          className="btn btn-outline-secondary"
                          onClick={copyBackupCodes}
                        >
                          <FaRegCopy />
                          Copy
                        </button>
                        <button
                          className="btn btn-outline-success"
                          onClick={downloadBackupCodes}
                        >
                          <FaDownload />
                          Download
                        </button>
                      </div>
                    </div>
                    <div className="card-body">
                      {showBackupCodes ? (
                        <div className="row">
                          {setupData.backup_codes.map((code, index) => (
                            <div key={index} className="col-md-3 col-6 mb-2">
                              <code className="d-block p-2 bg-light border rounded text-center">
                                {code}
                              </code>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-3">
                          <FaKey className="text-muted fa-2x mb-2" />
                          <p className="text-muted">Click "Show" to view backup codes</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {copiedCodes && (
                    <div className="alert alert-success mt-2">
                      <FaCheckCircle className="me-2" />
                      Backup codes copied to clipboard!
                    </div>
                  )}
                </div>

                {/* Step 4: Verify Setup */}
                <div className="mb-4">
                  <h6>Step 4: Verify Setup</h6>
                  <p className="text-muted">
                    Enter a code from your authenticator app to verify the setup:
                  </p>
                  <div className="row">
                    <div className="col-md-6">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Enter 6-digit code"
                        maxLength="6"
                        pattern="[0-9]{6}"
                      />
                    </div>
                    <div className="col-md-6">
                      <button className="btn btn-success">
                        <FaCheckCircle className="me-2" />
                        Verify & Enable MFA
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MFA Management */}
          {mfaStatus?.enabled && (
            <div className="card">
              <div className="card-body">
                <h5 className="card-title">MFA Management</h5>
                
                <div className="row mb-3">
                  <div className="col-md-6">
                    <button
                      className="btn btn-warning"
                      onClick={regenerateBackupCodes}
                    >
                      <FaKey className="me-2" />
                      Regenerate Backup Codes
                    </button>
                  </div>
                  <div className="col-md-6">
                    <button
                      className="btn btn-danger"
                      onClick={disableMFA}
                      disabled={disableLoading}
                    >
                      {disableLoading ? (
                        <>
                          <div className="spinner-border spinner-border-sm me-2" />
                          Disabling...
                        </>
                      ) : (
                        <>
                          <FaTimes className="me-2" />
                          Disable MFA
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="alert alert-info">
                  <FaInfoCircle className="me-2" />
                  <strong>Note:</strong> Disabling MFA will remove all security enhancements. Only do this if you're having trouble with your authenticator app.
                </div>
              </div>
            </div>
          )}

          {/* Security Tips */}
          <div className="card mt-4">
            <div className="card-body">
              <h5 className="card-title">Security Tips</h5>
              <ul className="list-unstyled">
                <li className="mb-2">
                  <FaCheckCircle className="text-success me-2" />
                  Keep your backup codes in a secure location
                </li>
                <li className="mb-2">
                  <FaCheckCircle className="text-success me-2" />
                  Don't share your authenticator app or backup codes
                </li>
                <li className="mb-2">
                  <FaCheckCircle className="text-success me-2" />
                  Use a strong, unique password for your account
                </li>
                <li className="mb-2">
                  <FaCheckCircle className="text-success me-2" />
                  Regularly review your account activity
                </li>
                <li className="mb-2">
                  <FaCheckCircle className="text-success me-2" />
                  Enable notifications for suspicious activity
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MFASetup;
