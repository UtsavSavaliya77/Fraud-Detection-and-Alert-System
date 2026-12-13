import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

import { 
  FaSearch, FaChartLine, FaShieldAlt,
  FaBolt, FaClock, FaUsers, FaDollarSign,
  FaArrowRight
} from 'react-icons/fa';

const Home = () => {
  const { isAuthenticated } = useAuth();
  const [counters, setCounters] = useState({
    accuracy: 0,
    transactions: 0,
    fraudPrevented: 0,
    clients: 0,
    responseTime: 0,
    uptime: 0,
    reductionRate: 0,
    monitoring: 0
  });

  useEffect(() => {
    // Animate counters
    const animateCounters = () => {
      const targets = {
        accuracy: 99.9,
        transactions: 50,
        fraudPrevented: 2000,
        clients: 90000,
        responseTime: 50,
        uptime: 99.9,
        reductionRate: 90,
        monitoring: 24
      };

      const duration = 2000; // 2 seconds
      const steps = 60;
      const stepDuration = duration / steps;

      let currentStep = 0;

      const interval = setInterval(() => {
        currentStep++;
        const progress = currentStep / steps;

        setCounters({
          accuracy: Math.round(targets.accuracy * progress * 10) / 10,
          transactions: Math.round(targets.transactions * progress),
          fraudPrevented: Math.round(targets.fraudPrevented * progress),
          clients: Math.round(targets.clients * progress),
          responseTime: Math.round(targets.responseTime * progress),
          uptime: Math.round(targets.uptime * progress * 100) / 100,
          reductionRate: Math.round(targets.reductionRate * progress),
          monitoring: Math.round(targets.monitoring * progress)
        });

        if (currentStep >= steps) {
          clearInterval(interval);
          // Set final values
          setCounters(targets);
        }
      }, stepDuration);

      return () => clearInterval(interval);
    };

    // Start animation when component mounts
    const timer = setTimeout(animateCounters, 500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div>

      
      {/* Hero Section */}
      <div className="row mb-5" data-aos="fade-up">
        <div className="col-lg-6 d-flex flex-column justify-content-center">
          <h1 className="display-4 fw-bold mb-3">Shield Your Business from Financial Fraud</h1>
          <p className="fs-5 mb-4 text-muted">
            Leverage advanced machine learning to detect suspicious transactions in real time with 99.9% accuracy — keeping you ahead of fraudsters.
          </p>
          <div className="d-grid gap-2 d-md-flex justify-content-md-start">
            {isAuthenticated ? (
              <Link to="/detect" className="btn btn-primary btn-lg px-4 me-md-2">
                <FaSearch className="me-2" />
                Detect Fraud
              </Link>
            ) : (
              <Link to="/register" className="btn btn-primary btn-lg px-4 me-md-2">
                Get Started
              </Link>
            )}
            <Link to="/dashboard" className="btn btn-outline-secondary btn-lg px-4">
              <FaChartLine className="me-2" />
              View Dashboard
            </Link>
          </div>
        </div>
        <div className="col-lg-6" data-aos="fade-left" data-aos-delay="200">
          <img 
            src="https://img.freepik.com/free-vector/global-data-security-personal-data-security-cyber-data-security-online-concept-illustration-internet-security-information-privacy-protection_1150-37336.jpg" 
            alt="Fraud Detection" 
            className="img-fluid rounded shadow-lg"
          />
        </div>
      </div>

      {/* Statistics Section */}
      <div className="row mb-5 py-5 bg-light rounded-3" data-aos="fade-up">
        <div className="col-12 text-center mb-4">
          <h2 className="fw-bold">Our Impact</h2>
          <p className="lead text-muted">Protecting businesses worldwide from financial fraud since 2020</p>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="card border-0 bg-transparent">
            <div className="card-body">
              <div className="display-4 fw-bold text-primary mb-2">
                {counters.accuracy}%
              </div>
              <p className="text-muted">Detection Accuracy</p>
              <small className="text-muted">Based on 2023 performance data</small>
            </div>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="card border-0 bg-transparent">
            <div className="card-body">
              <div className="display-4 fw-bold text-primary mb-2">
                {counters.transactions}M+
              </div>
              <p className="text-muted">Transactions Analyzed</p>
              <small className="text-muted">Daily transaction volume</small>
            </div>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="card border-0 bg-transparent">
            <div className="card-body">
              <div className="display-4 fw-bold text-primary mb-2">
                ${counters.fraudPrevented}M
              </div>
              <p className="text-muted">Fraud Prevented</p>
              <small className="text-muted">In the last 12 months</small>
            </div>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="card border-0 bg-transparent">
            <div className="card-body">
              <div className="display-4 fw-bold text-primary mb-2">
                {counters.clients.toLocaleString()}+
              </div>
              <p className="text-muted">Active Clients</p>
              <small className="text-muted">Across 50+ countries</small>
            </div>
          </div>
        </div>
      </div>

      {/* Additional Statistics Row */}
      <div className="row mb-5" data-aos="fade-up" data-aos-delay="100">
        <div className="col-md-3 text-center mb-4">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body p-4">
              <FaBolt className="text-primary fa-2x mb-3" />
              <h3 className="fw-bold text-primary">
                {counters.responseTime}ms
              </h3>
              <p className="text-muted mb-0">Average Response Time</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body p-4">
              <FaShieldAlt className="text-primary fa-2x mb-3" />
              <h3 className="fw-bold text-primary">
                {counters.uptime}%
              </h3>
              <p className="text-muted mb-0">System Uptime</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body p-4">
              <FaChartLine className="text-primary fa-2x mb-3" />
              <h3 className="fw-bold text-primary">
                {counters.reductionRate}%
              </h3>
              <p className="text-muted mb-0">Fraud Reduction Rate</p>
            </div>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body p-4">
              <FaClock className="text-primary fa-2x mb-3" />
              <h3 className="fw-bold text-primary">
                {counters.monitoring}/7
              </h3>
              <p className="text-muted mb-0">Monitoring & Support</p>
            </div>
          </div>
        </div>
      </div>

      {/* How It Works Section */}
      <div className="row mb-5" data-aos="fade-up">
        <div className="col-12 text-center mb-4">
          <h2 className="fw-bold">How It Works</h2>
          <p className="lead text-muted">Simple steps to protect your business</p>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="step-card">
            <div className="step-number">1</div>
            <h5>Connect</h5>
            <p className="text-muted">Connect your payment system to our platform</p>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="step-card">
            <div className="step-number">2</div>
            <h5>Monitor</h5>
            <p className="text-muted">Our AI monitors all transactions in real-time</p>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="step-card">
            <div className="step-number">3</div>
            <h5>Detect</h5>
            <p className="text-muted">Suspicious transactions are flagged instantly</p>
          </div>
        </div>
        <div className="col-md-3 text-center mb-4">
          <div className="step-card">
            <div className="step-number">4</div>
            <h5>Protect</h5>
            <p className="text-muted">Take action to prevent fraud and protect your business</p>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="row mb-5" data-aos="fade-up">
        <div className="col-12">
          <div className="card bg-primary text-white text-center">
            <div className="card-body p-5">
              <h2 className="fw-bold mb-3">Ready to Protect Your Business?</h2>
              <p className="lead mb-4">
                Join thousands of businesses that trust our platform to detect and prevent fraud.
              </p>
              {isAuthenticated ? (
                <Link to="/detect" className="btn btn-light btn-lg">
                  <FaSearch className="me-2" />
                  Start Detecting Fraud
                  <FaArrowRight className="ms-2" />
                </Link>
              ) : (
                <Link to="/register" className="btn btn-light btn-lg">
                  <FaUsers className="me-2" />
                  Get Started Today
                  <FaArrowRight className="ms-2" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Testimonials Section */}
      <div className="row mb-5" data-aos="fade-up">
        <div className="col-12 text-center mb-4">
          <h2 className="fw-bold">What Our Clients Say</h2>
          <p className="lead text-muted">Trusted by businesses worldwide</p>
        </div>
        <div className="col-md-4 mb-4">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body p-4">
              <div className="mb-3">
                <FaDollarSign className="text-primary fa-2x" />
              </div>
              <p className="card-text">
                "This platform has saved us millions in potential fraud losses. The real-time detection is incredible."
              </p>
              <div className="d-flex align-items-center">
                <div className="avatar bg-primary text-white rounded-circle me-3">
                  <FaUsers />
                </div>
                <div>
                  <h6 className="mb-0">John Smith</h6>
                  <small className="text-muted">CEO, TechCorp</small>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-4 mb-4">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body p-4">
              <div className="mb-3">
                <FaShieldAlt className="text-primary fa-2x" />
              </div>
              <p className="card-text">
                "The machine learning capabilities are outstanding. It gets smarter every day."
              </p>
              <div className="d-flex align-items-center">
                <div className="avatar bg-primary text-white rounded-circle me-3">
                  <FaUsers />
                </div>
                <div>
                  <h6 className="mb-0">Sarah Johnson</h6>
                  <small className="text-muted">CTO, FinanceHub</small>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-4 mb-4">
          <div className="card h-100 border-0 shadow-sm">
            <div className="card-body p-4">
              <div className="mb-3">
                <FaChartLine className="text-primary fa-2x" />
              </div>
              <p className="card-text">
                "Easy to integrate and the dashboard provides excellent insights into our transaction patterns."
              </p>
              <div className="d-flex align-items-center">
                <div className="avatar bg-primary text-white rounded-circle me-3">
                  <FaUsers />
                </div>
                <div>
                  <h6 className="mb-0">Mike Davis</h6>
                  <small className="text-muted">COO, RetailPlus</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
