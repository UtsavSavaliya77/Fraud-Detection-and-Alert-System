import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  FaBrain, FaChartLine, FaCogs, FaFlask, FaChartBar, 
  FaPlay, FaDownload, FaEye, FaCog,
  FaCheckCircle, FaExclamationTriangle, FaInfoCircle
} from 'react-icons/fa';
import apiService from '../services/api';

const AdvancedMLDashboard = () => {
  const [mlStats, setMlStats] = useState(null);
  const [abTestResults, setAbTestResults] = useState(null);
  const [modelPerformance, setModelPerformance] = useState(null);
  const [isTraining, setIsTraining] = useState(false);
  const [abTestActive, setAbTestActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchMLData();
  }, []);

  const fetchMLData = async () => {
    try {
      setLoading(true);
      
      // Fetch ML performance
      const performanceResponse = await apiService.getMLPerformance();
      if (performanceResponse.success) {
        setModelPerformance(performanceResponse.performance);
      }
      
      // Fetch A/B test results
      const abTestResponse = await apiService.getABTestResults();
      if (abTestResponse.success) {
        setAbTestResults(abTestResponse.results);
        setAbTestActive(true);
      }
      
      // Fetch real-time stats
      const statsResponse = await apiService.getRealTimeStats();
      if (statsResponse.success) {
        setMlStats(statsResponse.stats);
      }
      
    } catch (error) {
      console.error('Error fetching ML data:', error);
      toast.error('Failed to load ML dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleTrainModel = async () => {
    try {
      setIsTraining(true);
      const response = await apiService.trainMLModel();
      
      if (response.success) {
        toast.success('ML model training started successfully');
        // Refresh data after training
        setTimeout(fetchMLData, 5000);
      } else {
        toast.error(response.error || 'Failed to start model training');
      }
    } catch (error) {
      console.error('Error training model:', error);
      toast.error('Failed to start model training');
    } finally {
      setIsTraining(false);
    }
  };

  const handleSetupABTest = async () => {
    try {
      const modelA = prompt('Enter Model A name:');
      const modelB = prompt('Enter Model B name:');
      const trafficSplit = parseFloat(prompt('Enter traffic split (0.0-1.0):', '0.5'));
      
      if (!modelA || !modelB || isNaN(trafficSplit)) {
        toast.error('Invalid input for A/B test setup');
        return;
      }
      
      const response = await apiService.setupABTest({
        model_a: modelA,
        model_b: modelB,
        traffic_split: trafficSplit
      });
      
      if (response.success) {
        toast.success('A/B test setup successfully');
        setAbTestActive(true);
        fetchMLData();
      } else {
        toast.error(response.error || 'Failed to setup A/B test');
      }
    } catch (error) {
      console.error('Error setting up A/B test:', error);
      toast.error('Failed to setup A/B test');
    }
  };

  const handleGenerateReport = async () => {
    try {
      const response = await apiService.generateMLReport();
      
      if (response.success) {
        // Create download link for the report
        const blob = new Blob([JSON.stringify(response.report, null, 2)], {
          type: 'application/json'
        });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ml_performance_report.json';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        toast.success('ML performance report generated and downloaded');
      } else {
        toast.error(response.error || 'Failed to generate report');
      }
    } catch (error) {
      console.error('Error generating report:', error);
      toast.error('Failed to generate report');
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
    <div className="advanced-ml-dashboard">
      <div className="row mb-4">
        <div className="col-12">
          <h2 className="mb-3">
            <FaBrain className="me-2" />
            Advanced ML Dashboard
          </h2>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="row mb-4">
        <div className="col-12">
          <ul className="nav nav-tabs">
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
                className={`nav-link ${activeTab === 'training' ? 'active' : ''}`}
                onClick={() => setActiveTab('training')}
              >
                <FaCogs className="me-2" />
                Model Training
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === 'ab-testing' ? 'active' : ''}`}
                onClick={() => setActiveTab('ab-testing')}
              >
                <FaFlask className="me-2" />
                A/B Testing
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === 'performance' ? 'active' : ''}`}
                onClick={() => setActiveTab('performance')}
              >
                <FaChartBar className="me-2" />
                Performance
              </button>
            </li>
          </ul>
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="row">
          <div className="col-md-6 col-lg-3 mb-4">
            <div className="card bg-primary text-white">
              <div className="card-body">
                <div className="d-flex justify-content-between">
                  <div>
                    <h6 className="card-title">Current Model</h6>
                    <h4>{modelPerformance?.name || 'N/A'}</h4>
                  </div>
                  <FaBrain className="fs-1" />
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-6 col-lg-3 mb-4">
            <div className="card bg-success text-white">
              <div className="card-body">
                <div className="d-flex justify-content-between">
                  <div>
                    <h6 className="card-title">Accuracy</h6>
                    <h4>{(modelPerformance?.accuracy * 100).toFixed(2)}%</h4>
                  </div>
                  <FaCheckCircle className="fs-1" />
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-6 col-lg-3 mb-4">
            <div className="card bg-warning text-white">
              <div className="card-body">
                <div className="d-flex justify-content-between">
                  <div>
                    <h6 className="card-title">F1 Score</h6>
                    <h4>{(modelPerformance?.f1_score * 100).toFixed(2)}%</h4>
                  </div>
                  <FaChartBar className="fs-1" />
                </div>
              </div>
            </div>
          </div>

          <div className="col-md-6 col-lg-3 mb-4">
            <div className="card bg-info text-white">
              <div className="card-body">
                <div className="d-flex justify-content-between">
                  <div>
                    <h6 className="card-title">Training Data</h6>
                    <h4>{modelPerformance?.training_data_size?.toLocaleString() || 'N/A'}</h4>
                  </div>
                  <FaEye className="fs-1" />
                </div>
              </div>
            </div>
          </div>

          {/* Real-time Stats */}
          <div className="col-12 mb-4">
            <div className="card">
              <div className="card-header">
                <h5 className="mb-0">
                  <FaChartLine className="me-2" />
                  Real-time Statistics
                </h5>
              </div>
              <div className="card-body">
                <div className="row">
                  <div className="col-md-3">
                    <div className="text-center">
                      <h6>Hourly Transactions</h6>
                      <h4 className="text-primary">{mlStats?.hourly_transactions || 0}</h4>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="text-center">
                      <h6>Hourly Fraud Rate</h6>
                      <h4 className="text-danger">{mlStats?.hourly_fraud_rate?.toFixed(2) || 0}%</h4>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="text-center">
                      <h6>Active Users</h6>
                      <h4 className="text-success">{mlStats?.active_users || 0}</h4>
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="text-center">
                      <h6>Recent Alerts</h6>
                      <h4 className="text-warning">{mlStats?.recent_alerts || 0}</h4>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Model Training Tab */}
      {activeTab === 'training' && (
        <div className="row">
          <div className="col-12 mb-4">
            <div className="card">
              <div className="card-header">
                <h5 className="mb-0">
                  <FaCogs className="me-2" />
                  Model Training
                </h5>
              </div>
              <div className="card-body">
                <div className="row">
                  <div className="col-md-6">
                    <h6>Current Model Status</h6>
                    <div className="mb-3">
                      <strong>Model:</strong> {modelPerformance?.name || 'N/A'}<br />
                      <strong>Version:</strong> {modelPerformance?.version || 'N/A'}<br />
                      <strong>Last Updated:</strong> {modelPerformance?.created_at ? new Date(modelPerformance.created_at).toLocaleString() : 'N/A'}
                    </div>
                    
                    <button
                      className="btn btn-primary me-2"
                      onClick={handleTrainModel}
                      disabled={isTraining}
                    >
                      {isTraining ? (
                        <>
                          <div className="spinner-border spinner-border-sm me-2" />
                          Training...
                        </>
                      ) : (
                        <>
                          <FaPlay className="me-2" />
                          Train New Model
                        </>
                      )}
                    </button>
                    
                    <button
                      className="btn btn-outline-secondary"
                      onClick={handleGenerateReport}
                    >
                      <FaDownload className="me-2" />
                      Generate Report
                    </button>
                  </div>
                  
                  <div className="col-md-6">
                    <h6>Training Configuration</h6>
                    <div className="alert alert-info">
                      <FaInfoCircle className="me-2" />
                      <strong>Ensemble Model:</strong> Random Forest + Gradient Boosting + Logistic Regression + SVM<br />
                      <strong>Feature Selection:</strong> K-Best with F-score<br />
                      <strong>Cross-validation:</strong> 5-fold<br />
                      <strong>Auto-retraining:</strong> Weekly
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A/B Testing Tab */}
      {activeTab === 'ab-testing' && (
        <div className="row">
          <div className="col-12 mb-4">
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h5 className="mb-0">
                  <FaFlask className="me-2" />
                  A/B Testing
                </h5>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={handleSetupABTest}
                >
                  <FaCog className="me-2" />
                  Setup A/B Test
                </button>
              </div>
              <div className="card-body">
                {abTestActive && abTestResults ? (
                  <div className="row">
                    <div className="col-md-6">
                      <h6>Model A: {abTestResults.model_a.name}</h6>
                      <div className="card bg-light">
                        <div className="card-body">
                          <p><strong>Predictions:</strong> {abTestResults.model_a.predictions}</p>
                          <p><strong>Fraud Rate:</strong> {(abTestResults.model_a.fraud_rate * 100).toFixed(2)}%</p>
                          <p><strong>Avg Confidence:</strong> {(abTestResults.model_a.avg_confidence * 100).toFixed(2)}%</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="col-md-6">
                      <h6>Model B: {abTestResults.model_b.name}</h6>
                      <div className="card bg-light">
                        <div className="card-body">
                          <p><strong>Predictions:</strong> {abTestResults.model_b.predictions}</p>
                          <p><strong>Fraud Rate:</strong> {(abTestResults.model_b.fraud_rate * 100).toFixed(2)}%</p>
                          <p><strong>Avg Confidence:</strong> {(abTestResults.model_b.avg_confidence * 100).toFixed(2)}%</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="col-12 mt-3">
                      <div className="alert alert-info">
                        <strong>Test Duration:</strong> {Math.floor(abTestResults.duration.total_seconds() / 3600)} hours
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center">
                    <FaFlask className="fs-1 text-muted mb-3" />
                    <h6>No A/B Test Active</h6>
                    <p className="text-muted">Setup an A/B test to compare model performance</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Performance Tab */}
      {activeTab === 'performance' && (
        <div className="row">
          <div className="col-12 mb-4">
            <div className="card">
              <div className="card-header">
                <h5 className="mb-0">
                  <FaChartBar className="me-2" />
                  Model Performance Metrics
                </h5>
              </div>
              <div className="card-body">
                {modelPerformance ? (
                  <div className="row">
                    <div className="col-md-6">
                      <h6>Accuracy Metrics</h6>
                      <div className="table-responsive">
                        <table className="table table-striped">
                          <tbody>
                            <tr>
                              <td>Accuracy</td>
                              <td>{(modelPerformance.accuracy * 100).toFixed(2)}%</td>
                            </tr>
                            <tr>
                              <td>Precision</td>
                              <td>{(modelPerformance.precision * 100).toFixed(2)}%</td>
                            </tr>
                            <tr>
                              <td>Recall</td>
                              <td>{(modelPerformance.recall * 100).toFixed(2)}%</td>
                            </tr>
                            <tr>
                              <td>F1 Score</td>
                              <td>{(modelPerformance.f1_score * 100).toFixed(2)}%</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                    
                    <div className="col-md-6">
                      <h6>Model Information</h6>
                      <div className="table-responsive">
                        <table className="table table-striped">
                          <tbody>
                            <tr>
                              <td>Model Name</td>
                              <td>{modelPerformance.name}</td>
                            </tr>
                            <tr>
                              <td>Version</td>
                              <td>{modelPerformance.version}</td>
                            </tr>
                            <tr>
                              <td>Training Data Size</td>
                              <td>{modelPerformance.training_data_size?.toLocaleString()}</td>
                            </tr>
                            <tr>
                              <td>Created At</td>
                              <td>{new Date(modelPerformance.created_at).toLocaleString()}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center">
                    <FaExclamationTriangle className="fs-1 text-muted mb-3" />
                    <h6>No Performance Data Available</h6>
                    <p className="text-muted">Train a model to see performance metrics</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedMLDashboard;
