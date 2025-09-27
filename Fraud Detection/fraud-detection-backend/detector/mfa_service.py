import pyotp
import qrcode
import base64
from io import BytesIO
from django.conf import settings
from django.core.cache import cache
from .models import CustomUser, AuditLog
import secrets
import hashlib

class MFAService:
    def __init__(self):
        self.totp_issuer = getattr(settings, 'TOTP_ISSUER', 'Fraud Detection System')
        self.backup_codes_count = 10
    
    def generate_totp_secret(self):
        """Generate a new TOTP secret"""
        return pyotp.random_base32()
    
    def generate_totp_uri(self, user, secret):
        """Generate TOTP URI for QR code generation"""
        totp = pyotp.TOTP(secret)
        return totp.provisioning_uri(
            name=user.email,
            issuer_name=self.totp_issuer
        )
    
    def generate_qr_code(self, uri):
        """Generate QR code for TOTP setup"""
        try:
            qr = qrcode.QRCode(
                version=1,
                error_correction=qrcode.constants.ERROR_CORRECT_L,
                box_size=10,
                border=4,
            )
            qr.add_data(uri)
            qr.make(fit=True)
            
            img = qr.make_image(fill_color="black", back_color="white")
            
            # Convert to base64
            buffer = BytesIO()
            img.save(buffer, format='PNG')
            img_str = base64.b64encode(buffer.getvalue()).decode()
            
            return f"data:image/png;base64,{img_str}"
            
        except Exception as e:
            print(f"Error generating QR code: {e}")
            return None
    
    def verify_totp(self, secret, token):
        """Verify TOTP token"""
        try:
            totp = pyotp.TOTP(secret)
            return totp.verify(token)
        except Exception as e:
            print(f"Error verifying TOTP: {e}")
            return False
    
    def generate_backup_codes(self):
        """Generate backup codes for MFA"""
        codes = []
        for _ in range(self.backup_codes_count):
            # Generate 8-character alphanumeric codes
            code = secrets.token_hex(4).upper()
            codes.append(code)
        return codes
    
    def verify_backup_code(self, user, code):
        """Verify backup code"""
        try:
            # Get stored backup codes from user model
            stored_codes = getattr(user, 'backup_codes', [])
            if not stored_codes:
                return False
            
            # Check if code exists and remove it if found
            if code in stored_codes:
                stored_codes.remove(code)
                user.backup_codes = stored_codes
                user.save()
                return True
            
            return False
            
        except Exception as e:
            print(f"Error verifying backup code: {e}")
            return False
    
    def setup_mfa(self, user):
        """Setup MFA for a user"""
        try:
            # Generate TOTP secret
            secret = self.generate_totp_secret()
            
            # Generate backup codes
            backup_codes = self.generate_backup_codes()
            
            # Store in user model (you'll need to add these fields)
            user.totp_secret = secret
            user.backup_codes = backup_codes
            user.mfa_enabled = True
            user.save()
            
            # Generate QR code
            uri = self.generate_totp_uri(user, secret)
            qr_code = self.generate_qr_code(uri)
            
            # Log the MFA setup
            AuditLog.objects.create(
                user=user,
                action='mfa_setup',
                description='MFA setup completed',
                metadata={'backup_codes_count': len(backup_codes)}
            )
            
            return {
                'secret': secret,
                'backup_codes': backup_codes,
                'qr_code': qr_code,
                'uri': uri
            }
            
        except Exception as e:
            print(f"Error setting up MFA: {e}")
            return None
    
    def verify_mfa(self, user, token):
        """Verify MFA token (TOTP or backup code)"""
        try:
            # Check if it's a backup code first
            if self.verify_backup_code(user, token):
                AuditLog.objects.create(
                    user=user,
                    action='mfa_backup_used',
                    description='MFA backup code used',
                    metadata={'code_used': token}
                )
                return True
            
            # Check if it's a TOTP token
            if hasattr(user, 'totp_secret') and user.totp_secret:
                if self.verify_totp(user.totp_secret, token):
                    AuditLog.objects.create(
                        user=user,
                        action='mfa_totp_used',
                        description='MFA TOTP token used',
                        metadata={'token_verified': True}
                    )
                    return True
            
            return False
            
        except Exception as e:
            print(f"Error verifying MFA: {e}")
            return False
    
    def disable_mfa(self, user):
        """Disable MFA for a user"""
        try:
            user.mfa_enabled = False
            user.totp_secret = None
            user.backup_codes = []
            user.save()
            
            AuditLog.objects.create(
                user=user,
                action='mfa_disabled',
                description='MFA disabled',
                metadata={'disabled_by': user.username}
            )
            
            return True
            
        except Exception as e:
            print(f"Error disabling MFA: {e}")
            return False
    
    def regenerate_backup_codes(self, user):
        """Regenerate backup codes for a user"""
        try:
            backup_codes = self.generate_backup_codes()
            user.backup_codes = backup_codes
            user.save()
            
            AuditLog.objects.create(
                user=user,
                action='mfa_backup_regenerated',
                description='MFA backup codes regenerated',
                metadata={'new_codes_count': len(backup_codes)}
            )
            
            return backup_codes
            
        except Exception as e:
            print(f"Error regenerating backup codes: {e}")
            return None
    
    def is_mfa_required(self, user):
        """Check if MFA is required for a user"""
        return getattr(user, 'mfa_enabled', False)
    
    def get_mfa_status(self, user):
        """Get MFA status for a user"""
        return {
            'enabled': getattr(user, 'mfa_enabled', False),
            'totp_setup': bool(getattr(user, 'totp_secret', None)),
            'backup_codes_count': len(getattr(user, 'backup_codes', [])),
            'backup_codes_remaining': len(getattr(user, 'backup_codes', []))
        }

# Global MFA service instance
mfa_service = MFAService()
