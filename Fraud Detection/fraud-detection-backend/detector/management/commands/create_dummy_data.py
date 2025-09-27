from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from detector.models import CustomUser, BankAccount, BankTransaction
from datetime import datetime, timedelta
import random
import json

User = get_user_model()

class Command(BaseCommand):
    help = 'Create dummy data for testing the fraud detection system'

    def add_arguments(self, parser):
        parser.add_argument(
            '--users',
            type=int,
            default=5,
            help='Number of users to create (default: 5)'
        )
        parser.add_argument(
            '--transactions',
            type=int,
            default=50,
            help='Number of transactions per user to create (default: 50)'
        )
        parser.add_argument(
            '--clear',
            action='store_true',
            help='Clear existing data before creating new data'
        )

    def handle(self, *args, **options):
        num_users = options['users']
        num_transactions = options['transactions']
        clear_existing = options['clear']

        if clear_existing:
            self.stdout.write('Clearing existing data...')
            BankTransaction.objects.all().delete()
            BankAccount.objects.all().delete()
            CustomUser.objects.filter(is_superuser=False).delete()
            self.stdout.write(self.style.SUCCESS('Existing data cleared'))

        self.stdout.write(f'Creating {num_users} users with {num_transactions} transactions each...')

        # Sample data for realistic transactions
        bank_names = ['HDFC Bank', 'ICICI Bank', 'SBI Bank', 'Axis Bank', 'Kotak Bank', 'Yes Bank', 'PNB', 'Canara Bank']
        cities = ['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Kolkata', 'Hyderabad', 'Pune', 'Ahmedabad']
        transaction_types = ['transfer', 'payment', 'withdrawal']
        statuses = ['completed', 'pending', 'failed']
        
        # Create users and their data
        for i in range(num_users):
            try:
                with transaction.atomic():
                    # Create user
                    username = f'testuser{i+1}'
                    email = f'{username}@example.com'
                    
                    if not CustomUser.objects.filter(username=username).exists():
                        user = CustomUser.objects.create_user(
                            username=username,
                            email=email,
                            password='testpass123',
                            first_name=f'Test{i+1}',
                            last_name='User',
                            phone_number=f'98765{43210-i:05d}'
                        )
                        self.stdout.write(f'Created user: {username}')
                    else:
                        user = CustomUser.objects.get(username=username)
                        self.stdout.write(f'User already exists: {username}')

                    # Create bank account for user
                    if not BankAccount.objects.filter(user=user).exists():
                        bank_account = BankAccount.objects.create(
                            user=user,
                            account_holder_name=f'{user.first_name} {user.last_name}',
                            account_number=f'{random.randint(1000000000, 9999999999)}',
                            bank_name=random.choice(bank_names),
                            ifsc_code=f'{random.choice(["HDFC", "ICIC", "SBIN", "AXIS"])}000{random.randint(1000, 9999)}',
                            branch_name=f'{random.choice(cities)} Branch',
                            mobile_number=user.phone_number,
                            current_balance=random.randint(10000, 1000000),
                            is_primary=True
                        )
                        self.stdout.write(f'Created bank account: {bank_account.account_number}')

                        # Create transactions for this user
                        for j in range(num_transactions):
                            # Generate random transaction date within last 30 days
                            days_ago = random.randint(0, 30)
                            transaction_date = datetime.now() - timedelta(days=days_ago)
                            
                            # Generate realistic transaction data
                            amount = random.randint(100, 50000)
                            risk_percentage = random.uniform(5.0, 95.0)
                            
                            # Higher amounts tend to have higher risk
                            if amount > 10000:
                                risk_percentage = min(95.0, risk_percentage + 20)
                            elif amount > 5000:
                                risk_percentage = min(95.0, risk_percentage + 10)
                            
                            # Create transaction with unique reference ID
                            reference_id = f"TXN{timezone.now().strftime('%Y%m%d%H%M%S')}{bank_account.id}{j}"
                            
                            bank_transaction = BankTransaction.objects.create(
                                sender=bank_account,
                                receiver_account_number=f'{random.randint(1000000000, 9999999999)}',
                                receiver_bank_name=random.choice(bank_names),
                                receiver_ifsc_code=f'{random.choice(["HDFC", "ICIC", "SBIN", "AXIS"])}000{random.randint(1000, 9999)}',
                                amount=amount,
                                remarks=f'Transaction {j+1} - {random.choice(["Payment", "Transfer", "Purchase", "Service"])}',
                                status=random.choice(statuses),
                                reference_id=reference_id,
                                risk_percentage=risk_percentage,
                                is_fraudulent=risk_percentage > 80,
                                device_id=f'DEVICE-{random.randint(100, 999)}',
                                ip_address=f'{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}',
                                transaction_type=random.choice(transaction_types),
                                category=random.choice(['shopping', 'food', 'transport', 'entertainment', 'utilities', 'healthcare']),
                                location_data={
                                    'city': random.choice(cities),
                                    'state': random.choice(['MH', 'DL', 'KA', 'TN', 'WB', 'TG', 'GJ']),
                                    'country': 'IN'
                                }
                            )
                        
                        self.stdout.write(f'Created {num_transactions} transactions for user {username}')
                    else:
                        self.stdout.write(f'Bank account already exists for user {username}')

            except Exception as e:
                self.stdout.write(self.style.ERROR(f'Error creating data for user {i+1}: {str(e)}'))

        self.stdout.write(self.style.SUCCESS(f'Successfully created dummy data for {num_users} users'))
        
        # Print summary
        total_users = CustomUser.objects.filter(is_superuser=False).count()
        total_accounts = BankAccount.objects.count()
        total_transactions = BankTransaction.objects.count()
        
        self.stdout.write('\nData Summary:')
        self.stdout.write(f'Total Users: {total_users}')
        self.stdout.write(f'Total Bank Accounts: {total_accounts}')
        self.stdout.write(f'Total Transactions: {total_transactions}')
        
        # Show some sample transactions
        sample_transactions = BankTransaction.objects.all()[:5]
        self.stdout.write('\nSample Transactions:')
        for tx in sample_transactions:
            self.stdout.write(f'  {tx.sender.user.username} -> {tx.receiver_account_number} | ₹{tx.amount} | Risk: {tx.risk_percentage:.1f}% | Status: {tx.status}')
