"""Create the first HeartBox owner and their HeartBox, then print the invite code.

Registration is invite-only, so the first account cannot sign up the normal way.
Run this once on a fresh deployment to bootstrap the first owner. The invite
code is the last line of output, so a script can capture it with ``tail -n1``.

    python manage.py bootstrap_heartbox \
        --email owner@example.com --password 'a-strong-password' \
        --first-name Ada --last-name Lovelace --box-name 'Lovelace family'
"""
from django.core.management.base import BaseCommand

from api.models import Family, UserProfile


class Command(BaseCommand):
    help = "Create/reuse an owner account and their first HeartBox, printing the invite code."

    def add_arguments(self, parser):
        parser.add_argument('--email', required=True, help='Owner email address (login name).')
        parser.add_argument('--password', required=True, help='Owner password.')
        parser.add_argument('--first-name', default='HeartBox')
        parser.add_argument('--last-name', default='Owner')
        parser.add_argument('--box-name', default='My HeartBox')

    def handle(self, *args, **options):
        email = options['email'].strip().lower()
        user, created = UserProfile.objects.get_or_create(
            email=email,
            defaults={
                'first_name': options['first_name'],
                'last_name': options['last_name'],
            },
        )
        user.set_password(options['password'])
        user.save()

        family = Family.objects.filter(family_name=options['box_name'], creator=user).first()
        if family is None:
            family = Family.objects.create_family(options['box_name'], '', creator=user)

        self.stdout.write(f'{"Created" if created else "Reused"} owner {email}.')
        self.stdout.write(f'HeartBox "{family.family_name}" (id {family.pk}).')
        self.stdout.write('Invite code:')
        self.stdout.write(family.invite_code)
