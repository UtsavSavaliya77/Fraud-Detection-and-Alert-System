# Advanced Fraud Detection System

A comprehensive full-stack fraud detection system built with Django REST API backend and React frontend, featuring advanced machine learning models, real-time monitoring, and multi-factor authentication.

## 🚀 Features

### Core Functionality
- **Real-time Fraud Detection**: Advanced ML models for transaction fraud detection
- **Multi-Factor Authentication (MFA)**: TOTP-based 2FA with backup codes
- **Bank Account Management**: Secure account creation and management
- **Transaction Processing**: Complete transaction lifecycle with fraud screening
- **User Management**: Comprehensive user registration and authentication

### Advanced Features
- **Machine Learning Dashboard**: Model performance monitoring and A/B testing
- **Real-time Notifications**: WebSocket-based real-time alerts
- **Audit Logging**: Comprehensive activity tracking and compliance
- **Performance Monitoring**: System metrics and cache management
- **Report Generation**: PDF/Excel export capabilities
- **SMS Integration**: Multi-provider SMS notifications
- **Geographic Analysis**: Location-based fraud detection
- **Risk Scoring**: Advanced risk assessment algorithms

### Security Features
- **Enhanced Authentication**: IP tracking, device fingerprinting
- **Account Lockout**: Automatic account protection
- **Session Management**: Secure session handling
- **Data Encryption**: Secure data storage and transmission
- **Compliance**: Audit trails and regulatory compliance

## 🏗️ Architecture

### Backend (Django)
- **Framework**: Django 4.2.7 with Django REST Framework
- **Database**: SQLite (development) / PostgreSQL (production)
- **Authentication**: Custom user model with enhanced security
- **ML Models**: Scikit-learn based fraud detection
- **Caching**: Redis for performance optimization
- **WebSockets**: Django Channels for real-time features

### Frontend (React)
- **Framework**: React 19.1.1 with React Router
- **UI Components**: Bootstrap 5 with custom styling
- **Charts**: Chart.js for data visualization
- **Maps**: Leaflet for geographic visualization
- **State Management**: Context API for authentication

## 📁 Project Structure

```
fraud-detection-system/
├── cred/
│   ├── fraud-detection-backend/          # Django Backend
│   │   ├── detector/                    # Main Django app
│   │   │   ├── models.py               # Database models
│   │   │   ├── views.py                # API endpoints
│   │   │   ├── ml_model.py             # ML model implementation
│   │   │   ├── advanced_ml_service.py  # Advanced ML features
│   │   │   ├── notification_service.py # Notification system
│   │   │   ├── mfa_service.py          # MFA implementation
│   │   │   └── management/commands/    # Django management commands
│   │   ├── transaction_detector/       # Transaction-specific app
│   │   ├── frauddetection/            # Django project settings
│   │   └── requirements.txt           # Python dependencies
│   └── fraud-detection-frontend/       # React Frontend
│       ├── src/
│       │   ├── components/            # Reusable React components
│       │   ├── pages/                # Page components
│       │   ├── services/              # API services
│       │   └── context/               # React context
│       └── package.json              # Node.js dependencies
```

## 🛠️ Installation & Setup

### Prerequisites
- Python 3.8+
- Node.js 16+
- Redis (for caching)
- Git

### Backend Setup

1. **Navigate to backend directory**:
   ```bash
   cd cred/fraud-detection-backend
   ```

2. **Create virtual environment**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Run migrations**:
   ```bash
   python manage.py makemigrations
   python manage.py migrate
   ```

5. **Create superuser**:
   ```bash
   python manage.py createsuperuser
   ```

6. **Load sample data** (optional):
   ```bash
   python manage.py add_dummy_data
   ```

7. **Start the server**:
   ```bash
   python manage.py runserver
   ```

### Frontend Setup

1. **Navigate to frontend directory**:
   ```bash
   cd cred/fraud-detection-frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start development server**:
   ```bash
   npm start
   ```

## 🔧 Configuration

### Environment Variables
Create a `.env` file in the backend directory:

```env
SECRET_KEY=your-secret-key-here
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
DATABASE_URL=sqlite:///db.sqlite3
REDIS_URL=redis://localhost:6379/0

# SMS Configuration
TWILIO_ACCOUNT_SID=your-twilio-sid
TWILIO_AUTH_TOKEN=your-twilio-token
MESSAGEBIRD_API_KEY=your-messagebird-key

# Email Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_HOST_USER=your-email@gmail.com
EMAIL_HOST_PASSWORD=your-app-password
```

### Database Configuration
The system supports multiple databases:
- **SQLite** (default for development)
- **PostgreSQL** (recommended for production)
- **MongoDB** (via djongo)

## 📊 Machine Learning Models

### Fraud Detection Models
- **Random Forest Classifier**: Primary fraud detection model
- **Feature Engineering**: Advanced feature extraction
- **Model Versioning**: A/B testing and model comparison
- **Performance Monitoring**: Real-time model performance tracking

### Features Used
- Transaction amount and frequency
- Geographic location data
- Device fingerprinting
- User behavior patterns
- Time-based features
- Velocity checks

## 🔐 Security Features

### Authentication & Authorization
- Custom user model with enhanced security fields
- Multi-factor authentication (TOTP)
- Session management and tracking
- IP address and device tracking
- Account lockout mechanisms

### Data Protection
- Encrypted sensitive data storage
- Secure API endpoints
- CORS configuration
- Input validation and sanitization
- Audit logging for compliance

## 📈 Monitoring & Analytics

### Performance Monitoring
- System metrics tracking
- Cache performance monitoring
- Database query optimization
- Real-time performance dashboards

### Audit & Compliance
- Comprehensive audit logging
- User activity tracking
- Security event monitoring
- Compliance reporting

## 🚀 Deployment

### Production Deployment
1. **Configure production settings**:
   - Set `DEBUG = False`
   - Configure production database
   - Set up Redis for caching
   - Configure static file serving

2. **Use Gunicorn for WSGI**:
   ```bash
   gunicorn frauddetection.wsgi:application
   ```

3. **Use Daphne for WebSocket support**:
   ```bash
   daphne -b 0.0.0.0 -p 8001 frauddetection.asgi:application
   ```

### Docker Deployment
```dockerfile
# Backend Dockerfile
FROM python:3.9
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["gunicorn", "frauddetection.wsgi:application"]
```

## 📱 API Documentation

### Authentication Endpoints
- `POST /api/register/` - User registration
- `POST /api/login/` - User login
- `POST /api/logout/` - User logout

### Transaction Endpoints
- `POST /api/make-transaction/` - Create transaction
- `GET /api/transaction-history/` - Get transaction history
- `POST /api/detect-fraud/` - Fraud detection

### Admin Endpoints
- `GET /api/admin/dashboard/` - Admin dashboard data
- `GET /api/admin/users/` - User management
- `GET /api/admin/transactions/` - Transaction management

## 🧪 Testing

### Backend Testing
```bash
python manage.py test
coverage run --source='.' manage.py test
coverage report
```

### Frontend Testing
```bash
npm test
```

## 📊 Sample Data

The system includes sample data for testing:
- Pre-trained ML models
- Sample transaction data
- Dummy user accounts
- Test fraud scenarios

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new features
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the API endpoints

## 🔄 Version History

- **v1.0.0**: Initial release with basic fraud detection
- **v1.1.0**: Added MFA and enhanced security
- **v1.2.0**: Real-time notifications and WebSocket support
- **v1.3.0**: Advanced ML features and A/B testing
- **v1.4.0**: Performance monitoring and audit logging

## 🎯 Roadmap

- [ ] Mobile app integration
- [ ] Advanced analytics dashboard
- [ ] Machine learning model auto-retraining
- [ ] Enhanced geographic analysis
- [ ] Blockchain integration for audit trails
- [ ] Advanced threat intelligence integration

---

**Note**: This is a comprehensive fraud detection system designed for educational and demonstration purposes. For production use, ensure proper security configurations and compliance with relevant regulations.
