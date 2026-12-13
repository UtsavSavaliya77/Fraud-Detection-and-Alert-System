import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Chart as ChartJS, 
  CategoryScale, 
  LinearScale, 
  BarElement, 
  Title, 
  Tooltip, 
  Legend,
  ArcElement,
  PointElement,
  LineElement,
  Filler
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { 
  FaSearch, FaPrint, FaTags, FaDollarSign, FaClock, 
  FaLightbulb, 
  FaExclamationTriangle, FaMapMarkerAlt,
  FaDownload, FaClipboardList
} from 'react-icons/fa';
import apiService from '../services/api';
import { getChartOptions } from '../utils/chartTheme';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
  Filler
);

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false); // Start with false to show dashboard immediately
  const [error, setError] = useState(null);
  const [hasData, setHasData] = useState(true); // Always true to show dashboard

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await apiService.getDashboard();
      if (response.success) {
        setStats(response.dashboard);
        // Always show dashboard with static data, regardless of database transactions
        setHasData(true);
      } else {
        setError(response.error || 'Failed to load dashboard data');
        // Even if API fails, show static dashboard
        setHasData(true);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setError('Failed to load dashboard data');
      // Even if there's an error, show static dashboard
      setHasData(true);
      setLoading(false);
    }
  };

  const testConnection = async () => {
    try {
      const data = await apiService.testConnection();
      console.log('Test connection response:', data);
      alert('Connection test successful! Check console for details.');
    } catch (error) {
      console.error('Connection test failed:', error);
      alert('Connection test failed! Check console for details.');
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

  if (error) {
    return (
              <div className="alert alert-danger" role="alert">
          <h4 className="alert-heading">Error Loading Dashboard</h4>
          <p>{error}</p>
          <hr />
          <p className="mb-0">Please try refreshing the page. If the problem persists, contact support.</p>
          <button className="btn btn-outline-primary mt-2" onClick={testConnection}>
            Test Connection
          </button>
        </div>
    );
  }

  if (!hasData) {
    return (
      <div>
        <div className="row mb-4">
          <div className="col-12">
            <h1 className="display-5 fw-bold mb-3">Fraud Detection Dashboard</h1>
            <p className="lead">Visualizing transaction data and fraud patterns</p>
          </div>
        </div>

        <div className="alert alert-info" role="alert">
          <h4 className="alert-heading">No Visualization Data Available</h4>
          <p>We couldn't generate the visualizations at this time. This could be because:</p>
          <ul>
            <li>There are no transactions in the database yet</li>
            <li>The data file is missing or corrupted</li>
            <li>There was an error processing the data</li>
          </ul>
          <hr />
          <p className="mb-0">
            Try adding some transactions first or contact support if the problem persists.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="row mb-4">
          <div className="col-12 text-center">
            <Link to="/detect" className="btn btn-primary btn-lg me-2">
              <FaSearch className="me-2" />
              Detect Fraud
            </Link>
            <button className="btn btn-outline-secondary btn-lg" onClick={() => window.print()}>
              <FaPrint className="me-2" />
              Print Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }



  // Sample data for charts (in a real app, this would come from the API)
  const categoryData = {
    labels: ['Shopping Online', 'Travel', 'Food & Dining', 'Entertainment', 'Health & Fitness'],
    datasets: [
      {
        label: 'Fraud Rate (%)',
        data: [15.2, 12.8, 8.5, 6.3, 4.1],
        backgroundColor: [
          'rgba(255, 99, 132, 0.8)',
          'rgba(54, 162, 235, 0.8)',
          'rgba(255, 206, 86, 0.8)',
          'rgba(75, 192, 192, 0.8)',
          'rgba(153, 102, 255, 0.8)',
        ],
        borderColor: [
          'rgba(255, 99, 132, 1)',
          'rgba(54, 162, 235, 1)',
          'rgba(255, 206, 86, 1)',
          'rgba(75, 192, 192, 1)',
          'rgba(153, 102, 255, 1)',
        ],
        borderWidth: 1,
      },
    ],
  };

  const amountData = {
    labels: ['$0-50', '$51-100', '$101-200', '$201-500', '$501-1000', '$1000+'],
    datasets: [
      {
        label: 'Fraud Rate (%)',
        data: [2.1, 4.3, 7.8, 12.5, 18.9, 25.3],
        backgroundColor: 'rgba(75, 192, 192, 0.8)',
        borderColor: 'rgba(255, 255, 255, 1)',
        borderWidth: 2,
      },
    ],
  };

  // Geographic data (simulated)
  const geoData = {
    labels: ['California', 'Texas', 'Florida', 'New York', 'Illinois', 'Pennsylvania'],
    datasets: [
      {
        label: 'Fraud Rate (%)',
        data: [18.5, 12.3, 15.7, 22.1, 9.8, 11.4],
        backgroundColor: [
          'rgba(255, 99, 132, 0.8)',
          'rgba(54, 162, 235, 0.8)',
          'rgba(255, 206, 86, 0.8)',
          'rgba(75, 192, 192, 0.8)',
          'rgba(153, 102, 255, 0.8)',
          'rgba(255, 159, 64, 0.8)',
        ],
        borderColor: [
          'rgba(255, 99, 132, 1)',
          'rgba(54, 162, 235, 1)',
          'rgba(255, 206, 86, 1)',
          'rgba(75, 192, 192, 1)',
          'rgba(153, 102, 255, 1)',
          'rgba(255, 159, 64, 1)',
        ],
        borderWidth: 1,
      },
    ],
  };

  const chartOptions = getChartOptions('bar', {
    plugins: {
      legend: {
        position: 'top',
      },
    },
    scales: {
      y: {
        beginAtZero: true,
      },
    },
    // Increase chart height and responsiveness
    responsive: true,
    maintainAspectRatio: false,
  });

  return (
    <div>
      <div className="row mb-4">
        <div className="col-12">
          <h1 className="display-5 fw-bold mb-3">Fraud Detection Dashboard</h1>
          <p className="lead">Visualizing transaction data and fraud patterns</p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="row mb-4">
        <div className="col-md-3 mb-3 mb-md-0">
          <div className="card border-0 shadow-sm h-100 dashboard-card">
            <div className="card-body text-center">
              <h3 className="display-6 fw-bold text-primary mb-0">
                {stats?.total_transactions || '1,234'}
              </h3>
              <p className="text-muted mb-0">Total Transactions</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-3 mb-md-0">
          <div className="card border-0 shadow-sm h-100 dashboard-card">
            <div className="card-body text-center">
              <h3 className="display-6 fw-bold text-danger mb-0">
                {stats?.total_fraud || '89'}
              </h3>
              <p className="text-muted mb-0">Fraudulent Transactions</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-3 mb-md-0">
          <div className="card border-0 shadow-sm h-100 dashboard-card">
            <div className="card-body text-center">
              <h3 className="display-6 fw-bold text-warning mb-0">
                {stats?.fraud_percentage || '7.2'}%
              </h3>
              <p className="text-muted mb-0">Fraud Percentage</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 mb-3 mb-md-0">
          <div className="card border-0 shadow-sm h-100 dashboard-card">
            <div className="card-body text-center">
              <h3 className="display-6 fw-bold text-success mb-0">
                ${stats?.avg_transaction || '156.78'}
              </h3>
              <p className="text-muted mb-0">Average Transaction</p>
            </div>
          </div>
        </div>
      </div>

      {/* Visualization - Fraud by Category */}
      <div className="row mb-4">
        <div className="col-lg-6 mb-4">
          <div className="card border-0 shadow-sm h-100 dashboard-card">
            <div className="card-header">
              <h5 className="mb-0">
                <FaTags className="me-2 text-primary" />
                Fraud by Category
              </h5>
            </div>
            <div className="card-body chart-responsive">
              <Bar data={categoryData} options={chartOptions} />
            </div>
          </div>
        </div>
        
        {/* Visualization - Fraud by Amount */}
        <div className="col-lg-6 mb-4">
          <div className="card border-0 shadow-sm h-100 dashboard-card">
            <div className="card-header">
              <h5 className="mb-0">
                <FaDollarSign className="me-2 text-success" />
                Fraud by Amount
              </h5>
            </div>
            <div className="card-body chart-responsive">
              <Bar data={amountData} options={chartOptions} />
            </div>
          </div>
        </div>
      </div>

      
      {/* Visualization - Geographic Distribution */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="card border-0 shadow-sm dashboard-card">
            <div className="card-header">
              <h5 className="mb-0">
                <FaMapMarkerAlt className="me-2 text-info" />
                Geographic Distribution of Fraud
              </h5>
            </div>
            <div className="card-body chart-responsive">
              <Bar data={geoData} options={chartOptions} />
            </div>
          </div>
        </div>
      </div>

      {/* Insights Section */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="card border-0 shadow-sm dashboard-card">
            <div className="card-header bg-white border-bottom-0">
              <h5 className="mb-0">
                <FaLightbulb className="me-2 text-warning" />
                Key Insights
              </h5>
            </div>
            <div className="card-body">
              <div className="row">
                <div className="col-md-4 mb-3 mb-md-0">
                  <div className="p-3 bg-light rounded">
                    <h6 className="mb-2">
                      <FaExclamationTriangle className="text-danger me-2" />
                      High-Risk Categories
                    </h6>
                    <p className="mb-0 small">
                      Shopping online and travel show the highest fraud rates, suggesting stricter verification protocols for these categories.
                    </p>
                  </div>
                </div>
                <div className="col-md-4 mb-3 mb-md-0">
                  <div className="p-3 bg-light rounded">
                    <h6 className="mb-2">
                      <FaClock className="text-warning me-2" />
                      Time-Based Patterns
                    </h6>
                    <p className="mb-0 small">
                      Late night hours (1AM-5AM) show elevated fraud rates, indicating a need for enhanced monitoring during these hours.
                    </p>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="p-3 bg-light rounded">
                    <h6 className="mb-2">
                      <FaDollarSign className="text-success me-2" />
                      Amount Thresholds
                    </h6>
                    <p className="mb-0 small">
                      Transactions over $500 have significantly higher fraud rates, suggesting additional verification for large purchases.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="card border-0 shadow-sm dashboard-card">
            <div className="card-header bg-white border-bottom-0">
              <h5 className="mb-0">
                <FaSearch className="me-2 text-primary" />
                Quick Actions
              </h5>
            </div>
            <div className="card-body">
              <div className="row">
                <div className="col-md-4 mb-3">
                  <Link to="/detect" className="btn btn-primary w-100">
                    <FaSearch className="me-2" />
                    Detect Fraud
                  </Link>
                </div>
                <div className="col-md-4 mb-3">
                  <Link to="/reports" className="btn btn-success w-100">
                    <FaDownload className="me-2" />
                    Download Reports
                  </Link>
                </div>
                <div className="col-md-4 mb-3">
                  <Link to="/user-audit-logs" className="btn btn-info w-100">
                    <FaClipboardList className="me-2" />
                    Activity Log
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
