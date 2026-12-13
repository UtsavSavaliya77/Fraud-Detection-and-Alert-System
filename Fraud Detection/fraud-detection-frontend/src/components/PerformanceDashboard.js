import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  FaTachometerAlt, FaServer, FaDatabase, FaMemory,
  FaNetworkWired, FaChartLine, FaExclamationTriangle, FaCheckCircle,
  FaClock, FaUsers, FaShieldAlt, FaSync,
  FaThermometerHalf, FaBolt, FaSpinner
} from 'react-icons/fa';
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
import { Line, Bar } from 'react-chartjs-2';
import apiService from '../services/api';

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

const PerformanceDashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(30); // seconds

  useEffect(() => {
    fetchPerformanceMetrics();
    
    if (autoRefresh) {
      const interval = setInterval(fetchPerformanceMetrics, refreshInterval * 1000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval]);

  const fetchPerformanceMetrics = async () => {
    try {
      const response = await apiService.getPerformanceMetrics();
      if (response.success) {
        setMetrics(response.metrics);
      } else {
        toast.error('Failed to fetch performance metrics');
      }
    } catch (error) {
      console.error('Error fetching performance metrics:', error);
      toast.error('Error fetching performance metrics');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (value, thresholds) => {
    if (value >= thresholds.critical) return 'danger';
    if (value >= thresholds.warning) return 'warning';
    return 'success';
  };

  const getStatusIcon = (value, thresholds) => {
    if (value >= thresholds.critical) return <FaExclamationTriangle className="text-danger" />;
    if (value >= thresholds.warning) return <FaExclamationTriangle className="text-warning" />;
    return <FaCheckCircle className="text-success" />;
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatPercentage = (value) => `${value.toFixed(1)}%`;

  const formatUptime = (seconds) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${days}d ${hours}h ${minutes}m`;
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <FaSpinner className="fa-spin fa-2x text-primary" />
        <p className="mt-2">Loading performance metrics...</p>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="text-center py-5">
        <FaExclamationTriangle className="fa-2x text-warning" />
        <p className="mt-2">No performance data available</p>
      </div>
    );
  }

  // Chart data for CPU usage
  const cpuChartData = {
    labels: metrics.cpu_history?.map(point => new Date(point.timestamp).toLocaleTimeString()) || [],
    datasets: [{
      label: 'CPU Usage (%)',
      data: metrics.cpu_history?.map(point => point.value) || [],
      borderColor: 'rgb(75, 192, 192)',
      backgroundColor: 'rgba(75, 192, 192, 0.2)',
      tension: 0.1
    }]
  };

  // Chart data for memory usage
  const memoryChartData = {
    labels: metrics.memory_history?.map(point => new Date(point.timestamp).toLocaleTimeString()) || [],
    datasets: [{
      label: 'Memory Usage (%)',
      data: metrics.memory_history?.map(point => point.value) || [],
      borderColor: 'rgb(255, 99, 132)',
      backgroundColor: 'rgba(255, 99, 132, 0.2)',
      tension: 0.1
    }]
  };

  // Chart data for system load
  const loadChartData = {
    labels: ['1 min', '5 min', '15 min'],
    datasets: [{
      label: 'System Load',
      data: [
        metrics.current?.load_average_1min || 0,
        metrics.current?.load_average_5min || 0,
        metrics.current?.load_average_15min || 0
      ],
      backgroundColor: [
        'rgba(255, 99, 132, 0.8)',
        'rgba(54, 162, 235, 0.8)',
        'rgba(255, 205, 86, 0.8)'
      ]
    }]
  };

  return (
    <div className="performance-dashboard">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="mb-1">
            <FaTachometerAlt className="me-2 text-primary" />
            Performance Dashboard
          </h3>
          <p className="text-muted mb-0">
            Real-time system performance monitoring and analytics
          </p>
        </div>
        <div className="d-flex gap-2">
          <div className="form-check form-switch">
            <input
              className="form-check-input"
              type="checkbox"
              id="autoRefresh"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            <label className="form-check-label" htmlFor="autoRefresh">
              Auto Refresh
            </label>
          </div>
          <select
            className="form-select form-select-sm"
            style={{ width: 'auto' }}
            value={refreshInterval}
            onChange={(e) => setRefreshInterval(parseInt(e.target.value))}
          >
            <option value={10}>10s</option>
            <option value={30}>30s</option>
            <option value={60}>1m</option>
            <option value={300}>5m</option>
          </select>
          <button
            className="btn btn-outline-primary btn-sm"
            onClick={fetchPerformanceMetrics}
          >
            <FaSync className="me-1" />
            Refresh
          </button>
        </div>
      </div>

      {/* System Overview Cards */}
      <div className="row mb-4">
        <div className="col-md-3 mb-3">
          <div className={`card border-${getStatusColor(metrics.current?.cpu_usage || 0, { warning: 70, critical: 90 })}`}>
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title text-muted">CPU Usage</h6>
                  <h3 className="mb-0">{formatPercentage(metrics.current?.cpu_usage || 0)}</h3>
                </div>
                <div className="text-end">
                  {getStatusIcon(metrics.current?.cpu_usage || 0, { warning: 70, critical: 90 })}
                  <div className="small text-muted">Load: {metrics.current?.load_average_1min?.toFixed(2) || 0}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3 mb-3">
          <div className={`card border-${getStatusColor(metrics.current?.memory_usage || 0, { warning: 80, critical: 95 })}`}>
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title text-muted">Memory Usage</h6>
                  <h3 className="mb-0">{formatPercentage(metrics.current?.memory_usage || 0)}</h3>
                </div>
                <div className="text-end">
                  {getStatusIcon(metrics.current?.memory_usage || 0, { warning: 80, critical: 95 })}
                  <div className="small text-muted">{formatBytes(metrics.current?.memory_available * 1024 * 1024 * 1024 || 0)} free</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3 mb-3">
          <div className={`card border-${getStatusColor(metrics.current?.disk_usage || 0, { warning: 85, critical: 95 })}`}>
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title text-muted">Disk Usage</h6>
                  <h3 className="mb-0">{formatPercentage(metrics.current?.disk_usage || 0)}</h3>
                </div>
                <div className="text-end">
                  {getStatusIcon(metrics.current?.disk_usage || 0, { warning: 85, critical: 95 })}
                  <div className="small text-muted">{formatBytes(metrics.current?.disk_free * 1024 * 1024 * 1024 || 0)} free</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3 mb-3">
          <div className="card border-success">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title text-muted">Uptime</h6>
                  <h3 className="mb-0">{formatUptime(metrics.current?.uptime_seconds || 0)}</h3>
                </div>
                <div className="text-end">
                  <FaClock className="text-success" />
                  <div className="small text-muted">System running</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Application Metrics */}
      <div className="row mb-4">
        <div className="col-md-3 mb-3">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title">Active Users</h6>
                  <h3 className="mb-0">{metrics.current?.active_users || 0}</h3>
                </div>
                <FaUsers className="fa-2x opacity-50" />
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3 mb-3">
          <div className="card bg-success text-white">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title">Transactions/Hour</h6>
                  <h3 className="mb-0">{metrics.current?.transactions_last_hour || 0}</h3>
                </div>
                <FaBolt className="fa-2x opacity-50" />
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3 mb-3">
          <div className="card bg-warning text-white">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title">Fraud Rate</h6>
                  <h3 className="mb-0">{formatPercentage(metrics.current?.fraud_rate || 0)}</h3>
                </div>
                <FaShieldAlt className="fa-2x opacity-50" />
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3 mb-3">
          <div className="card bg-info text-white">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h6 className="card-title">DB Queries</h6>
                  <h3 className="mb-0">{metrics.current?.db_query_count || 0}</h3>
                </div>
                <FaDatabase className="fa-2x opacity-50" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Charts */}
      <div className="row mb-4">
        <div className="col-md-6 mb-3">
          <div className="card">
            <div className="card-header">
              <h6 className="mb-0">
                <FaThermometerHalf className="me-2" />
                CPU Usage Trend
              </h6>
            </div>
            <div className="card-body">
              <Line 
                data={cpuChartData}
                options={{
                  responsive: true,
                  scales: {
                    y: {
                      beginAtZero: true,
                      max: 100
                    }
                  }
                }}
              />
            </div>
          </div>
        </div>

        <div className="col-md-6 mb-3">
          <div className="card">
            <div className="card-header">
              <h6 className="mb-0">
                <FaMemory className="me-2" />
                Memory Usage Trend
              </h6>
            </div>
            <div className="card-body">
              <Line 
                data={memoryChartData}
                options={{
                  responsive: true,
                  scales: {
                    y: {
                      beginAtZero: true,
                      max: 100
                    }
                  }
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* System Load and Network */}
      <div className="row mb-4">
        <div className="col-md-4 mb-3">
          <div className="card">
            <div className="card-header">
              <h6 className="mb-0">
                <FaServer className="me-2" />
                System Load
              </h6>
            </div>
            <div className="card-body">
              <Bar 
                data={loadChartData}
                options={{
                  responsive: true,
                  scales: {
                    y: {
                      beginAtZero: true
                    }
                  }
                }}
              />
            </div>
          </div>
        </div>

        <div className="col-md-4 mb-3">
          <div className="card">
            <div className="card-header">
              <h6 className="mb-0">
                <FaNetworkWired className="me-2" />
                Network I/O
              </h6>
            </div>
            <div className="card-body">
              <div className="row text-center">
                <div className="col-6">
                  <h5 className="text-primary">{formatBytes(metrics.current?.network_bytes_sent || 0)}</h5>
                  <small className="text-muted">Sent</small>
                </div>
                <div className="col-6">
                  <h5 className="text-success">{formatBytes(metrics.current?.network_bytes_recv || 0)}</h5>
                  <small className="text-muted">Received</small>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-4 mb-3">
          <div className="card">
            <div className="card-header">
              <h6 className="mb-0">
                <FaDatabase className="me-2" />
                Database Performance
              </h6>
            </div>
            <div className="card-body">
              <div className="row text-center">
                <div className="col-6">
                  <h5 className="text-info">{metrics.current?.db_avg_query_time?.toFixed(2) || 0}ms</h5>
                  <small className="text-muted">Avg Query Time</small>
                </div>
                <div className="col-6">
                  <h5 className="text-warning">{formatBytes(metrics.current?.db_size_mb * 1024 * 1024 || 0)}</h5>
                  <small className="text-muted">DB Size</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Alerts */}
      {metrics.alerts && metrics.alerts.length > 0 && (
        <div className="row mb-4">
          <div className="col-12">
            <div className="card border-warning">
              <div className="card-header bg-warning text-white">
                <h6 className="mb-0">
                  <FaExclamationTriangle className="me-2" />
                  Performance Alerts
                </h6>
              </div>
              <div className="card-body">
                {metrics.alerts.map((alert, index) => (
                  <div key={index} className={`alert alert-${alert.type === 'critical' ? 'danger' : 'warning'} mb-2`}>
                    <FaExclamationTriangle className="me-2" />
                    {alert.message}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Performance Trends */}
      <div className="row">
        <div className="col-12">
          <div className="card">
            <div className="card-header">
              <h6 className="mb-0">
                <FaChartLine className="me-2" />
                Performance Trends
              </h6>
            </div>
            <div className="card-body">
              <div className="row text-center">
                <div className="col-md-3">
                  <h6>CPU Trend</h6>
                  <span className={`badge bg-${metrics.trends?.cpu_trend === 'increasing' ? 'danger' : metrics.trends?.cpu_trend === 'decreasing' ? 'success' : 'secondary'}`}>
                    {metrics.trends?.cpu_trend || 'stable'}
                  </span>
                </div>
                <div className="col-md-3">
                  <h6>Memory Trend</h6>
                  <span className={`badge bg-${metrics.trends?.memory_trend === 'increasing' ? 'danger' : metrics.trends?.memory_trend === 'decreasing' ? 'success' : 'secondary'}`}>
                    {metrics.trends?.memory_trend || 'stable'}
                  </span>
                </div>
                <div className="col-md-3">
                  <h6>Response Time</h6>
                  <span className="badge bg-info">
                    {metrics.current?.db_avg_query_time?.toFixed(2) || 0}ms
                  </span>
                </div>
                <div className="col-md-3">
                  <h6>Cache Hit Rate</h6>
                  <span className="badge bg-success">
                    {metrics.current?.cache_enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PerformanceDashboard;
