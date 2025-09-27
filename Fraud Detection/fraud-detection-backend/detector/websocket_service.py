import json
import asyncio
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth.models import AnonymousUser
from .models import CustomUser, Notification, BankTransaction
from .notification_service import notification_service

logger = logging.getLogger(__name__)

class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        """Handle WebSocket connection"""
        self.user = self.scope["user"]
        
        if isinstance(self.user, AnonymousUser):
            await self.close()
            return
        
        # Join user-specific room
        self.room_name = f"user_{self.user.id}"
        self.room_group_name = f"notifications_{self.room_name}"
        
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        
        await self.accept()
        
        # Send connection confirmation
        await self.send(text_data=json.dumps({
            'type': 'connection_established',
            'message': 'Connected to real-time notifications',
            'user_id': self.user.id
        }))
        
        logger.info(f"WebSocket connected for user {self.user.username}")
    
    async def disconnect(self, close_code):
        """Handle WebSocket disconnection"""
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )
        logger.info(f"WebSocket disconnected for user {self.user.username}")
    
    async def receive(self, text_data):
        """Handle incoming WebSocket messages"""
        try:
            data = json.loads(text_data)
            message_type = data.get('type')
            
            if message_type == 'ping':
                await self.send(text_data=json.dumps({
                    'type': 'pong',
                    'timestamp': asyncio.get_event_loop().time()
                }))
            elif message_type == 'mark_read':
                notification_id = data.get('notification_id')
                await self.mark_notification_read(notification_id)
            elif message_type == 'get_notifications':
                await self.send_notifications()
            else:
                await self.send(text_data=json.dumps({
                    'type': 'error',
                    'message': 'Unknown message type'
                }))
                
        except json.JSONDecodeError:
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': 'Invalid JSON format'
            }))
        except Exception as e:
            logger.error(f"WebSocket receive error: {e}")
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': 'Internal server error'
            }))
    
    async def notification_message(self, event):
        """Send notification to WebSocket"""
        await self.send(text_data=json.dumps({
            'type': 'notification',
            'notification': event['notification']
        }))
    
    async def fraud_alert_message(self, event):
        """Send fraud alert to WebSocket"""
        await self.send(text_data=json.dumps({
            'type': 'fraud_alert',
            'alert': event['alert']
        }))
    
    async def transaction_update_message(self, event):
        """Send transaction update to WebSocket"""
        await self.send(text_data=json.dumps({
            'type': 'transaction_update',
            'transaction': event['transaction']
        }))
    
    @database_sync_to_async
    def mark_notification_read(self, notification_id):
        """Mark notification as read"""
        try:
            notification = Notification.objects.get(
                id=notification_id,
                user=self.user
            )
            notification.is_read = True
            notification.save()
            
            return True
        except Notification.DoesNotExist:
            return False
    
    @database_sync_to_async
    def get_user_notifications(self):
        """Get user's recent notifications"""
        notifications = Notification.objects.filter(
            user=self.user
        ).order_by('-created_at')[:10]
        
        return [
            {
                'id': notif.id,
                'title': notif.title,
                'message': notif.message,
                'type': notif.notification_type,
                'priority': notif.priority,
                'is_read': notif.is_read,
                'created_at': notif.created_at.isoformat()
            }
            for notif in notifications
        ]
    
    async def send_notifications(self):
        """Send current notifications to client"""
        notifications = await self.get_user_notifications()
        await self.send(text_data=json.dumps({
            'type': 'notifications_list',
            'notifications': notifications
        }))

class AdminConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        """Handle admin WebSocket connection"""
        self.user = self.scope["user"]
        
        if isinstance(self.user, AnonymousUser) or not self.user.is_staff:
            await self.close()
            return
        
        # Join admin room
        self.room_name = "admin_dashboard"
        self.room_group_name = "admin_notifications"
        
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        
        await self.accept()
        
        await self.send(text_data=json.dumps({
            'type': 'connection_established',
            'message': 'Connected to admin dashboard',
            'user_id': self.user.id
        }))
        
        logger.info(f"Admin WebSocket connected for user {self.user.username}")
    
    async def disconnect(self, close_code):
        """Handle admin WebSocket disconnection"""
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )
        logger.info(f"Admin WebSocket disconnected for user {self.user.username}")
    
    async def receive(self, text_data):
        """Handle incoming admin WebSocket messages"""
        try:
            data = json.loads(text_data)
            message_type = data.get('type')
            
            if message_type == 'ping':
                await self.send(text_data=json.dumps({
                    'type': 'pong',
                    'timestamp': asyncio.get_event_loop().time()
                }))
            elif message_type == 'get_dashboard_data':
                await self.send_dashboard_data()
            else:
                await self.send(text_data=json.dumps({
                    'type': 'error',
                    'message': 'Unknown message type'
                }))
                
        except json.JSONDecodeError:
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': 'Invalid JSON format'
            }))
        except Exception as e:
            logger.error(f"Admin WebSocket receive error: {e}")
            await self.send(text_data=json.dumps({
                'type': 'error',
                'message': 'Internal server error'
            }))
    
    async def admin_alert_message(self, event):
        """Send admin alert to WebSocket"""
        await self.send(text_data=json.dumps({
            'type': 'admin_alert',
            'alert': event['alert']
        }))
    
    async def fraud_detection_message(self, event):
        """Send fraud detection alert to admin"""
        await self.send(text_data=json.dumps({
            'type': 'fraud_detection',
            'detection': event['detection']
        }))
    
    @database_sync_to_async
    def get_dashboard_stats(self):
        """Get admin dashboard statistics"""
        from django.utils import timezone
        from datetime import timedelta
        
        now = timezone.now()
        last_24h = now - timedelta(hours=24)
        
        # Get recent statistics
        recent_transactions = BankTransaction.objects.filter(
            transaction_date__gte=last_24h
        ).count()
        
        recent_fraud = BankTransaction.objects.filter(
            transaction_date__gte=last_24h,
            is_fraudulent=True
        ).count()
        
        recent_users = CustomUser.objects.filter(
            date_joined__gte=last_24h
        ).count()
        
        return {
            'recent_transactions': recent_transactions,
            'recent_fraud': recent_fraud,
            'recent_users': recent_users,
            'timestamp': now.isoformat()
        }
    
    async def send_dashboard_data(self):
        """Send dashboard data to admin client"""
        stats = await self.get_dashboard_stats()
        await self.send(text_data=json.dumps({
            'type': 'dashboard_data',
            'stats': stats
        }))

# WebSocket routing
websocket_urlpatterns = [
    # Add this to your routing.py file
    # path('ws/notifications/', NotificationConsumer.as_asgi()),
    # path('ws/admin/', AdminConsumer.as_asgi()),
]
