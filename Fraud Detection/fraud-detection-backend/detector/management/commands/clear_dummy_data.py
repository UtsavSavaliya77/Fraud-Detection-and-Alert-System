from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from detector.models import BankAccount, BankTransaction

User = get_user_model()

class Command(BaseCommand):
    help = 'Clear all dummy accounts and transactions'

    def add_arguments(self, parser):
        parser.add_argument(
            '--confirm',
            action='store_true',
            help='Confirm deletion without prompting'
        )

    def handle(self, *args, **options):
        if not options['confirm']:
            confirm = input('Are you sure you want to delete all dummy data? This will remove all dummy users, accounts, and transactions. Type "yes" to confirm: ')
            if confirm.lower() != 'yes':
                self.stdout.write('Operation cancelled.')
                return

        # Count existing dummy data
        dummy_users = User.objects.filter(username__startswith='dummy_user_')
        dummy_accounts = BankAccount.objects.filter(user__in=dummy_users)
        dummy_transactions = BankTransaction.objects.filter(sender__in=dummy_accounts)

        user_count = dummy_users.count()
        account_count = dummy_accounts.count()
        transaction_count = dummy_transactions.count()

        self.stdout.write(f'Found {user_count} dummy users, {account_count} dummy accounts, and {transaction_count} dummy transactions.')

        if user_count == 0:
            self.stdout.write('No dummy data found to delete.')
            return

        # Delete in reverse order to avoid foreign key constraints
        self.stdout.write('Deleting dummy transactions...')
        dummy_transactions.delete()

        self.stdout.write('Deleting dummy bank accounts...')
        dummy_accounts.delete()

        self.stdout.write('Deleting dummy users...')
        dummy_users.delete()

        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully deleted {user_count} dummy users, {account_count} dummy accounts, and {transaction_count} dummy transactions!'
            )
        )
