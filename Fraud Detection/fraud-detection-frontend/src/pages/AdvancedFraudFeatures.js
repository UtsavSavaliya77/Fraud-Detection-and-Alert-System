import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import apiService from '../services/api';
import { toast } from 'react-toastify';
import { Card, Row, Col, Button, Form, Alert, Badge, ProgressBar } from 'react-bootstrap';

const AdvancedFraudFeatures = () => {
    const { isAuthenticated } = useAuth();
    const [testData, setTestData] = useState({
        amount: 5000,
        receiver_account_number: '1234567890',
        receiver_bank_name: 'Test Bank',
        receiver_ifsc_code: 'TEST0001234',
        remarks: 'Test transaction for advanced features'
    });
    const [advancedFeatures, setAdvancedFeatures] = useState(null);
    const [riskAnalysis, setRiskAnalysis] = useState(null);
    const [featureImportance, setFeatureImportance] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isAuthenticated) {
            loadFeatureImportance();
        }
    }, [isAuthenticated]);

    const loadFeatureImportance = async () => {
        try {
            const response = await apiService.makeRequest('/api/feature-importance/', {
                method: 'GET'
            });
            if (response.success) {
                setFeatureImportance(response.feature_importance);
            }
        } catch (error) {
            console.error('Error loading feature importance:', error);
        }
    };

    const testAdvancedFeatures = async () => {
        setLoading(true);
        try {
            // Test advanced features
            const featuresResponse = await apiService.makeRequest('/api/advanced-features/', {
                method: 'POST',
                body: JSON.stringify(testData)
            });

            if (featuresResponse.success) {
                setAdvancedFeatures(featuresResponse.features);
                toast.success('Advanced features calculated successfully!');
            }

            // Test risk analysis
            const riskResponse = await apiService.makeRequest('/api/risk-analysis/', {
                method: 'POST',
                body: JSON.stringify(testData)
            });

            if (riskResponse.success) {
                setRiskAnalysis(riskResponse.risk_analysis);
                toast.success('Risk analysis completed!');
            }

        } catch (error) {
            console.error('Error testing advanced features:', error);
            toast.error('Error testing advanced features');
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setTestData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const getRiskColor = (score) => {
        if (score < 30) return 'success';
        if (score < 60) return 'warning';
        return 'danger';
    };

    const getRiskLabel = (score) => {
        if (score < 30) return 'Low Risk';
        if (score < 60) return 'Medium Risk';
        return 'High Risk';
    };

    if (!isAuthenticated) {
        return (
            <div className="container mt-4">
                <Alert variant="warning">
                    Please log in to access advanced fraud detection features.
                </Alert>
            </div>
        );
    }

    return (
        <div className="container mt-4">
            <h2 className="mb-4">🔍 Advanced Fraud Detection Features</h2>
            
            {/* Feature Importance */}
            {featureImportance && (
                <Card className="mb-4">
                    <Card.Header>
                        <h5>📊 Feature Importance</h5>
                    </Card.Header>
                    <Card.Body>
                        <Row>
                            {Object.entries(featureImportance).map(([feature, importance]) => (
                                <Col md={6} key={feature} className="mb-3">
                                    <div className="d-flex justify-content-between align-items-center">
                                        <span className="text-capitalize">{feature.replace('_', ' ')}</span>
                                        <div className="d-flex align-items-center">
                                            <ProgressBar 
                                                now={importance * 100} 
                                                className="me-2" 
                                                style={{ width: '100px' }}
                                                variant={importance > 0.15 ? 'danger' : importance > 0.08 ? 'warning' : 'success'}
                                            />
                                            <span className="small">{(importance * 100).toFixed(1)}%</span>
                                        </div>
                                    </div>
                                </Col>
                            ))}
                        </Row>
                    </Card.Body>
                </Card>
            )}

            {/* Test Form */}
            <Card className="mb-4">
                <Card.Header>
                    <h5>🧪 Test Advanced Features</h5>
                </Card.Header>
                <Card.Body>
                    <Form>
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Amount</Form.Label>
                                    <Form.Control
                                        type="number"
                                        name="amount"
                                        value={testData.amount}
                                        onChange={handleInputChange}
                                        placeholder="Enter amount"
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Receiver Account Number</Form.Label>
                                    <Form.Control
                                        type="text"
                                        name="receiver_account_number"
                                        value={testData.receiver_account_number}
                                        onChange={handleInputChange}
                                        placeholder="Enter account number"
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Bank Name</Form.Label>
                                    <Form.Control
                                        type="text"
                                        name="receiver_bank_name"
                                        value={testData.receiver_bank_name}
                                        onChange={handleInputChange}
                                        placeholder="Enter bank name"
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>IFSC Code</Form.Label>
                                    <Form.Control
                                        type="text"
                                        name="receiver_ifsc_code"
                                        value={testData.receiver_ifsc_code}
                                        onChange={handleInputChange}
                                        placeholder="Enter IFSC code"
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                        <Form.Group className="mb-3">
                            <Form.Label>Remarks</Form.Label>
                            <Form.Control
                                as="textarea"
                                name="remarks"
                                value={testData.remarks}
                                onChange={handleInputChange}
                                placeholder="Enter transaction remarks"
                                rows={2}
                            />
                        </Form.Group>
                        <Button 
                            variant="primary" 
                            onClick={testAdvancedFeatures}
                            disabled={loading}
                        >
                            {loading ? 'Testing...' : 'Test Advanced Features'}
                        </Button>
                    </Form>
                </Card.Body>
            </Card>

            {/* Risk Analysis Results */}
            {riskAnalysis && (
                <Card className="mb-4">
                    <Card.Header>
                        <h5>⚠️ Risk Analysis</h5>
                    </Card.Header>
                    <Card.Body>
                        <div className="mb-3">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <h6>Total Risk Score</h6>
                                <Badge bg={getRiskColor(riskAnalysis.total_risk_score)}>
                                    {riskAnalysis.total_risk_score.toFixed(1)}% - {getRiskLabel(riskAnalysis.total_risk_score)}
                                </Badge>
                            </div>
                            <ProgressBar 
                                now={riskAnalysis.total_risk_score} 
                                variant={getRiskColor(riskAnalysis.total_risk_score)}
                                className="mb-3"
                            />
                        </div>

                        <h6>Risk Factors Breakdown:</h6>
                        <Row>
                            {Object.entries(riskAnalysis.risk_factors).map(([factor, score]) => (
                                <Col md={6} key={factor} className="mb-2">
                                    <div className="d-flex justify-content-between align-items-center">
                                        <span className="text-capitalize">{factor.replace('_', ' ')}</span>
                                        <Badge bg={getRiskColor(score)}>{score.toFixed(1)}%</Badge>
                                    </div>
                                </Col>
                            ))}
                        </Row>

                        {riskAnalysis.recommendations.length > 0 && (
                            <div className="mt-3">
                                <h6>Recommendations:</h6>
                                <ul>
                                    {riskAnalysis.recommendations.map((rec, index) => (
                                        <li key={index}>{rec}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </Card.Body>
                </Card>
            )}

            {/* Advanced Features Results */}
            {advancedFeatures && (
                <Card>
                    <Card.Header>
                        <h5>🔬 Advanced Features Analysis</h5>
                    </Card.Header>
                    <Card.Body>
                        <Row>
                            {/* Velocity Features */}
                            <Col md={6} className="mb-3">
                                <h6>🚀 Velocity Features</h6>
                                {Object.entries(advancedFeatures.velocity_features).map(([key, value]) => (
                                    <div key={key} className="d-flex justify-content-between mb-1">
                                        <span className="text-capitalize">{key.replace('_', ' ')}</span>
                                        <span className="text-muted">{typeof value === 'number' ? value.toFixed(2) : value}</span>
                                    </div>
                                ))}
                            </Col>

                            {/* Device Features */}
                            <Col md={6} className="mb-3">
                                <h6>📱 Device Features</h6>
                                {Object.entries(advancedFeatures.device_features).map(([key, value]) => (
                                    <div key={key} className="d-flex justify-content-between mb-1">
                                        <span className="text-capitalize">{key.replace('_', ' ')}</span>
                                        <span className="text-muted">{typeof value === 'number' ? value.toFixed(2) : value}</span>
                                    </div>
                                ))}
                            </Col>

                            {/* Temporal Features */}
                            <Col md={6} className="mb-3">
                                <h6>⏰ Temporal Features</h6>
                                {Object.entries(advancedFeatures.temporal_features).map(([key, value]) => (
                                    <div key={key} className="d-flex justify-content-between mb-1">
                                        <span className="text-capitalize">{key.replace('_', ' ')}</span>
                                        <span className="text-muted">{value}</span>
                                    </div>
                                ))}
                            </Col>

                            {/* Amount Features */}
                            <Col md={6} className="mb-3">
                                <h6>💰 Amount Features</h6>
                                {Object.entries(advancedFeatures.amount_features).map(([key, value]) => (
                                    <div key={key} className="d-flex justify-content-between mb-1">
                                        <span className="text-capitalize">{key.replace('_', ' ')}</span>
                                        <span className="text-muted">{typeof value === 'number' ? value.toFixed(2) : value}</span>
                                    </div>
                                ))}
                            </Col>

                            {/* Merchant Features */}
                            <Col md={6} className="mb-3">
                                <h6>🏪 Merchant Features</h6>
                                {Object.entries(advancedFeatures.merchant_features).map(([key, value]) => (
                                    <div key={key} className="d-flex justify-content-between mb-1">
                                        <span className="text-capitalize">{key.replace('_', ' ')}</span>
                                        <span className="text-muted">{typeof value === 'number' ? value.toFixed(2) : value}</span>
                                    </div>
                                ))}
                            </Col>

                            {/* Geographic Features */}
                            <Col md={6} className="mb-3">
                                <h6>🌍 Geographic Features</h6>
                                {Object.entries(advancedFeatures.geographic_features).map(([key, value]) => (
                                    <div key={key} className="d-flex justify-content-between mb-1">
                                        <span className="text-capitalize">{key.replace('_', ' ')}</span>
                                        <span className="text-muted">{typeof value === 'number' ? value.toFixed(2) : value}</span>
                                    </div>
                                ))}
                            </Col>
                        </Row>
                    </Card.Body>
                </Card>
            )}
        </div>
    );
};

export default AdvancedFraudFeatures;
