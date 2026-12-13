import React, { useState } from 'react';
import ReportDownload from '../components/ReportDownload';
import { useAuth } from '../context/AuthContext';
import { FaChartBar, FaUser, FaInfoCircle } from 'react-icons/fa';

const Reports = () => {
  const { userData } = useAuth();
  const [selectedReport, setSelectedReport] = useState('user_activity');

  const reportTypes = {
    user_activity: {
      name: 'User Activity Report',
      description: 'Detailed user activity and security logs.',
      icon: <FaUser />,
      details: 'Format Details: User activity timeline with security events.'
    },
  };

  return (
    <div className="container-fluid">
      <div className="row">
        {/* Sidebar */}
        <div className="col-md-3 bg-primary text-white p-4 min-vh-100">
          <h4 className="mb-4">
            <FaChartBar className="me-2" />
            Report Types
          </h4>
          
          <div className="list-group list-group-flush">
            {Object.entries(reportTypes).map(([key, report]) => (
              <button
                key={key}
                className={`list-group-item list-group-item-action d-flex align-items-center p-3 mb-2 ${
                  selectedReport === key ? 'active' : 'bg-transparent text-white border-white'
                }`}
                onClick={() => setSelectedReport(key)}
              >
                <span className="me-3">{report.icon}</span>
                <div className="text-start">
                  <h6 className="mb-1">{report.name}</h6>
                  <small className="opacity-75">{report.description}</small>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-4 p-3 bg-white bg-opacity-10 rounded">
            <h6 className="mb-2">
              <FaInfoCircle className="me-2" />
              Report Information
            </h6>
            <small className="opacity-75">
              Select a report type to generate and download comprehensive reports for your transactions and security analysis.
            </small>
          </div>
        </div>

        {/* Main Content */}
        <div className="col-md-9 p-4">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <div>
              <h2 className="mb-2">
                <FaChartBar className="me-2" />
                Reports & Analytics
              </h2>
              <p className="text-muted">
                Generate and download comprehensive reports for your transactions and security analysis.
              </p>
            </div>
          </div>

          <ReportDownload 
            reportType={selectedReport} 
            userData={userData}
          />
        </div>
      </div>
    </div>
  );
};

export default Reports;
