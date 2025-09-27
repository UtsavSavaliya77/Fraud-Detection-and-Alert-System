import requests
import json
import logging
from django.conf import settings
from .models import AuditLog
from datetime import datetime

logger = logging.getLogger(__name__)

class SMSService:
    def __init__(self):
        self.provider = getattr(settings, 'SMS_PROVIDER', 'twilio')
        self.enabled = getattr(settings, 'SMS_ENABLED', False)
        
        # Twilio configuration
        self.twilio_account_sid = getattr(settings, 'TWILIO_ACCOUNT_SID', '')
        self.twilio_auth_token = getattr(settings, 'TWILIO_AUTH_TOKEN', '')
        self.twilio_phone_number = getattr(settings, 'TWILIO_PHONE_NUMBER', '')
        
        # AWS SNS configuration
        self.aws_access_key = getattr(settings, 'AWS_ACCESS_KEY_ID', '')
        self.aws_secret_key = getattr(settings, 'AWS_SECRET_ACCESS_KEY', '')
        self.aws_region = getattr(settings, 'AWS_REGION', 'us-east-1')
        
        # MessageBird configuration
        self.messagebird_api_key = getattr(settings, 'MESSAGEBIRD_API_KEY', '')
        self.messagebird_originator = getattr(settings, 'MESSAGEBIRD_ORIGINATOR', '')
    
    def send_sms(self, phone_number, message, user=None):
        """Send SMS using configured provider"""
        if not self.enabled:
            logger.info(f"SMS disabled, would send to {phone_number}: {message}")
            return False
        
        # In development mode, log to console instead of sending real SMS
        if getattr(settings, 'DEBUG', False):
            logger.info(f"[DEV MODE] SMS would be sent to {phone_number}: {message}")
            print(f"\n=== SMS NOTIFICATION ===")
            print(f"To: {phone_number}")
            print(f"Message: {message}")
            print(f"User: {user.username if user else 'Unknown'}")
            print(f"=======================\n")
            self._log_sms_success(phone_number, message, 'console', 'dev_mode', user)
            return True
        
        try:
            if self.provider == 'twilio':
                return self._send_via_twilio(phone_number, message, user)
            elif self.provider == 'aws_sns':
                return self._send_via_aws_sns(phone_number, message, user)
            elif self.provider == 'messagebird':
                return self._send_via_messagebird(phone_number, message, user)
            else:
                logger.error(f"Unsupported SMS provider: {self.provider}")
                return False
                
        except Exception as e:
            logger.error(f"Error sending SMS: {e}")
            self._log_sms_failure(phone_number, message, str(e), user)
            return False
    
    def _send_via_twilio(self, phone_number, message, user):
        """Send SMS via Twilio"""
        try:
            import twilio
            from twilio.rest import Client
            
            client = Client(self.twilio_account_sid, self.twilio_auth_token)
            
            message_obj = client.messages.create(
                body=message,
                from_=self.twilio_phone_number,
                to=phone_number
            )
            
            self._log_sms_success(phone_number, message, 'twilio', message_obj.sid, user)
            return True
            
        except ImportError:
            logger.error("Twilio library not installed. Install with: pip install twilio")
            return False
        except Exception as e:
            logger.error(f"Twilio SMS error: {e}")
            return False
    
    def _send_via_aws_sns(self, phone_number, message, user):
        """Send SMS via AWS SNS"""
        try:
            import boto3
            
            sns = boto3.client(
                'sns',
                aws_access_key_id=self.aws_access_key,
                aws_secret_access_key=self.aws_secret_key,
                region_name=self.aws_region
            )
            
            response = sns.publish(
                PhoneNumber=phone_number,
                Message=message,
                MessageAttributes={
                    'AWS.SNS.SMS.SMSType': {
                        'DataType': 'String',
                        'StringValue': 'Transactional'
                    }
                }
            )
            
            self._log_sms_success(phone_number, message, 'aws_sns', response['MessageId'], user)
            return True
            
        except ImportError:
            logger.error("Boto3 library not installed. Install with: pip install boto3")
            return False
        except Exception as e:
            logger.error(f"AWS SNS SMS error: {e}")
            return False
    
    def _send_via_messagebird(self, phone_number, message, user):
        """Send SMS via MessageBird"""
        try:
            import messagebird
            
            client = messagebird.Client(self.messagebird_api_key)
            
            message_obj = client.message_create(
                self.messagebird_originator,
                phone_number,
                message
            )
            
            self._log_sms_success(phone_number, message, 'messagebird', message_obj.id, user)
            return True
            
        except ImportError:
            logger.error("MessageBird library not installed. Install with: pip install messagebird")
            return False
        except Exception as e:
            logger.error(f"MessageBird SMS error: {e}")
            return False
    
    def _log_sms_success(self, phone_number, message, provider, message_id, user):
        """Log successful SMS"""
        try:
            AuditLog.objects.create(
                user=user,
                action='sms_sent',
                description=f'SMS sent successfully via {provider}',
                metadata={
                    'phone_number': phone_number,
                    'provider': provider,
                    'message_id': message_id,
                    'message_length': len(message)
                }
            )
        except Exception as e:
            logger.error(f"Error logging SMS success: {e}")
    
    def _log_sms_failure(self, phone_number, message, error, user):
        """Log SMS failure"""
        try:
            AuditLog.objects.create(
                user=user,
                action='sms_failed',
                description=f'SMS sending failed: {error}',
                severity='error',
                metadata={
                    'phone_number': phone_number,
                    'error': error,
                    'message_length': len(message)
                }
            )
        except Exception as e:
            logger.error(f"Error logging SMS failure: {e}")
    
    def test_connection(self):
        """Test SMS service connection"""
        try:
            if not self.enabled:
                return {
                    'status': 'disabled',
                    'message': 'SMS service is disabled'
                }
            
            if self.provider == 'twilio':
                return self._test_twilio()
            elif self.provider == 'aws_sns':
                return self._test_aws_sns()
            elif self.provider == 'messagebird':
                return self._test_messagebird()
            else:
                return {
                    'status': 'error',
                    'message': f'Unsupported provider: {self.provider}'
                }
                
        except Exception as e:
            return {
                'status': 'error',
                'message': str(e)
            }
    
    def _test_twilio(self):
        """Test Twilio connection"""
        try:
            import twilio
            from twilio.rest import Client
            
            client = Client(self.twilio_account_sid, self.twilio_auth_token)
            account = client.api.accounts(self.twilio_account_sid).fetch()
            
            return {
                'status': 'success',
                'message': f'Twilio connected successfully. Account: {account.friendly_name}'
            }
        except Exception as e:
            return {
                'status': 'error',
                'message': f'Twilio connection failed: {str(e)}'
            }
    
    def _test_aws_sns(self):
        """Test AWS SNS connection"""
        try:
            import boto3
            
            sns = boto3.client(
                'sns',
                aws_access_key_id=self.aws_access_key,
                aws_secret_access_key=self.aws_secret_key,
                region_name=self.aws_region
            )
            
            # Test by getting platform applications
            response = sns.list_platform_applications()
            
            return {
                'status': 'success',
                'message': f'AWS SNS connected successfully. Region: {self.aws_region}'
            }
        except Exception as e:
            return {
                'status': 'error',
                'message': f'AWS SNS connection failed: {str(e)}'
            }
    
    def _test_messagebird(self):
        """Test MessageBird connection"""
        try:
            import messagebird
            
            client = messagebird.Client(self.messagebird_api_key)
            balance = client.balance()
            
            return {
                'status': 'success',
                'message': f'MessageBird connected successfully. Balance: {balance.amount} {balance.type}'
            }
        except Exception as e:
            return {
                'status': 'error',
                'message': f'MessageBird connection failed: {str(e)}'
            }

# Global SMS service instance
sms_service = SMSService()
