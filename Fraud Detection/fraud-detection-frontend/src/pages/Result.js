import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  FaArrowLeft, FaExclamationTriangle, FaCheckCircle, 
  FaBan, FaPhoneAlt, FaFlag, FaExclamationCircle, 
  FaUserCheck, FaHistory, FaShieldAlt, FaSearch
} from 'react-icons/fa';

const Result = () => {
  const [result, setResult] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const storedResult = localStorage.getItem('fraudResult');
    if (storedResult) {
      setResult(JSON.parse(storedResult));
    } else {
      // If no result, redirect to detect page
      navigate('/detect');
    }
  }, [navigate]);

  if (!result) {
    return (
      <div className="text-center">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  const getRiskLevel = (probability) => {
    if (probability > 70) return 'High Risk';
    if (probability > 30) return 'Medium Risk';
    return 'Low Risk';
  };

  const getRiskColor = (probability) => {
    if (probability > 70) return 'danger';
    if (probability > 30) return 'warning';
    return 'success';
  };

  const getRecommendedActions = (probability) => {
    if (probability > 70) {
      return [
        { icon: <FaBan />, text: 'Decline this transaction', className: 'text-danger' },
        { icon: <FaPhoneAlt />, text: 'Contact the cardholder' },
        { icon: <FaFlag />, text: 'Report to fraud department' }
      ];
    } else if (probability > 30) {
      return [
        { icon: <FaExclamationCircle />, text: 'Verify with cardholder', className: 'text-warning' },
        { icon: <FaUserCheck />, text: 'Request additional identification' },
        { icon: <FaHistory />, text: 'Review recent account activity' }
      ];
    } else {
      return [
        { icon: <FaCheckCircle />, text: 'Proceed with transaction', className: 'text-success' },
        { icon: <FaShieldAlt />, text: 'Standard monitoring' }
      ];
    }
  };

  const maskCardNumber = (cardNumber) => {
    if (!cardNumber) return '';
    return `${cardNumber.slice(0, 4)}********${cardNumber.slice(-4)}`;
  };

  return (
    <div className="row mb-4">
      <div className="col-lg-8 mx-auto">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h1 className="h3 mb-0">Detection Result</h1>
          <Link to="/detect" className="btn btn-outline-primary">
            <FaArrowLeft className="me-2" />
            Back to Detection Tool
          </Link>
        </div>
        
        <div className="card shadow-sm mb-4">
          <div className={`card-header ${result.is_fraud ? 'bg-danger text-white' : 'bg-success text-white'}`}>
            <h4 className="mb-0">
              {result.is_fraud ? (
                <>
                  <FaExclamationTriangle className="me-2" />
                  Fraud Detected!
                </>
              ) : (
                <>
                  <FaCheckCircle className="me-2" />
                  Transaction Appears Safe
                </>
              )}
            </h4>
          </div>
          <div className="card-body p-4">
            <div className="row align-items-center mb-4">
              <div className="col-md-6 mb-3 mb-md-0">
                <h5>Risk Assessment</h5>
                <p className="mb-0">Our system has determined that this transaction has:</p>
              </div>
              <div className="col-md-6 text-md-end">
                <h2 className={`display-6 text-${getRiskColor(result.fraud_probability)}`}>
                  {result.fraud_probability}% Risk
                </h2>
                <p className="mb-0">
                  <span className={`badge bg-${getRiskColor(result.fraud_probability)}`}>
                    {getRiskLevel(result.fraud_probability)}
                  </span>
                </p>
              </div>
            </div>
            
            <div className="progress mb-4" style={{ height: '25px' }}>
              <div 
                className={`progress-bar bg-${getRiskColor(result.fraud_probability)}`}
                role="progressbar"
                style={{ width: `${result.fraud_probability}%` }}
                aria-valuenow={result.fraud_probability}
                aria-valuemin="0" 
                aria-valuemax="100"
              >
                {result.fraud_probability}%
              </div>
            </div>
            
            <hr />
            
            <h5 className="mb-3">Transaction Details</h5>
            <div className="row">
              <div className="col-md-6">
                <table className="table table-sm">
                  <tbody>
                    <tr>
                      <th style={{ width: '40%' }}>Card Number</th>
                      <td>{maskCardNumber(result.transaction.cc_num)}</td>
                    </tr>
                    <tr>
                      <th>Merchant</th>
                      <td>{result.transaction.merchant}</td>
                    </tr>
                    <tr>
                      <th>Category</th>
                      <td>{result.transaction.category}</td>
                    </tr>
                    <tr>
                      <th>Amount</th>
                      <td>${result.transaction.amount}</td>
                    </tr>
                    <tr>
                      <th>Location</th>
                      <td>{result.transaction.state}, {result.transaction.zip_code}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="col-md-6">
                <div className="card h-100">
                  <div className="card-body">
                    <h5 className="card-title">Recommended Actions</h5>
                    <ul className="list-group list-group-flush">
                      {getRecommendedActions(result.fraud_probability).map((action, index) => (
                        <li key={index} className={`list-group-item ${action.className || ''}`}>
                          <span className="me-2">{action.icon}</span>
                          {action.text}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="card-footer bg-light p-3">
            <div className="d-flex justify-content-between align-items-center">
              <span>Analysis completed on: {result.transaction.trans_date_time}</span>
              <div>
                <Link to="/detect" className="btn btn-primary">
                  <FaSearch className="me-2" />
                  New Analysis
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Result;
