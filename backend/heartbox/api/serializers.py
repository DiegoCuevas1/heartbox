from django.db.models import Exists, OuterRef, Q
from rest_framework import serializers

from .models import DEFAULT_PROFILE_PICTURE, Comment, Connection, Family, UserProfile


def user_summary(user, visible):
    return {
        'id': user.id,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'profile_picture': user.profile_picture if visible else DEFAULT_PROFILE_PICTURE,
    }


class UserProfileSerializer(serializers.ModelSerializer):
    connectionStatus = serializers.SerializerMethodField()
    isIncomingRequest = serializers.SerializerMethodField()
    connectionId = serializers.SerializerMethodField()
    connection_count = serializers.SerializerMethodField()

    class Meta:
        model = UserProfile
        fields = ['id', 'first_name', 'last_name', 'profile_picture', 'connectionStatus', 'isIncomingRequest',
                  'connectionId', 'connection_count']

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        connection = self._connection_with(instance)
        if connection and connection.status == "ACCEPTED":
            representation["relationship"] = (
                connection.from_label if connection.from_user_id == self._viewer().pk else connection.to_label
            )
        if not getattr(instance, 'profile_visible', True):
            representation['profile_picture'] = DEFAULT_PROFILE_PICTURE
            representation['connection_count'] = None
        request = self.context.get('request')
        if request and request.user == instance:
            # Families are only listed on your own profile.
            representation['families'] = FamilySerializer(
                instance.families.all(), many=True, context=self.context
            ).data
        return representation

    def _viewer(self):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return request.user
        return None

    def _connection_with(self, obj):
        """The viewer's connection with obj. All of the viewer's connections are loaded once per serializer."""
        viewer = self._viewer()
        if viewer is None:
            return None
        cache = self.context.get('_connections_by_user')
        if cache is None:
            cache = {}
            for connection in Connection.objects.filter(
                Q(from_user=viewer) | Q(to_user=viewer), status__in=['PENDING', 'ACCEPTED']
            ):
                other = connection.to_user_id if connection.from_user_id == viewer.pk else connection.from_user_id
                cache[other] = connection
            self.context['_connections_by_user'] = cache
        return cache.get(obj.pk)

    def get_connectionStatus(self, obj):
        if self._viewer() is None:
            return None
        connection = self._connection_with(obj)
        return connection.status if connection else 'none'

    def get_isIncomingRequest(self, obj):
        connection = self._connection_with(obj)
        return bool(connection and connection.status == 'PENDING' and connection.from_user_id == obj.pk)

    def get_connectionId(self, obj):
        connection = self._connection_with(obj)
        return str(connection.id) if connection else None

    def get_connection_count(self, obj):
        return Connection.objects.filter(Q(from_user=obj) | Q(to_user=obj), status='ACCEPTED').count()


class CommentSerializer(serializers.ModelSerializer):
    user_details = serializers.SerializerMethodField()
    parent_user = serializers.SerializerMethodField()
    replies = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = ['id', 'user', 'post', 'message', 'datePosted', 'user_details', 'parent', 'parent_user', 'replies']

    def get_user_details(self, obj):
        return user_summary(obj.user, obj.user_id in self.context['visible_authors'])

    def get_parent_user(self, obj):
        if obj.parent_id:
            return user_summary(obj.parent.user, obj.parent.user_id in self.context['visible_authors'])
        return None

    def get_replies(self, obj):
        replies = self.context.get('replies', {}).get(obj.pk, [])
        return CommentSerializer(replies, many=True, context=self.context).data


class FamilySerializer(serializers.ModelSerializer):
    invite_code = serializers.SerializerMethodField()
    invite_limit = serializers.IntegerField(read_only=True)
    invites_remaining = serializers.SerializerMethodField()
    members = serializers.SerializerMethodField()
    is_creator = serializers.SerializerMethodField()
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = Family
        fields = ['id', 'family_name', 'family_description', 'invite_code', 'members', 'family_picture',
                  'is_creator', 'member_count', 'invite_limit', 'invites_remaining']

    def _viewer_is_member(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.members.filter(pk=request.user.pk).exists()

    def get_members(self, obj):
        if not self._viewer_is_member(obj):
            return None
        viewer = self.context['request'].user
        members = obj.members.exclude(pk=viewer.pk).annotate(
            profile_visible=Exists(UserProfile.objects.visible_to(viewer).filter(pk=OuterRef('pk')))
        )
        return UserProfileSerializer(members, many=True, context={'request': self.context['request']}).data

    def get_invite_code(self, obj):
        return obj.invite_code if obj.invites_remaining and self._viewer_is_member(obj) else None

    def get_invites_remaining(self, obj):
        return obj.invites_remaining if self._viewer_is_member(obj) else None

    def get_is_creator(self, obj):
        request = self.context.get('request')
        return bool(request and obj.creator_id == request.user.pk)

    def get_member_count(self, obj):
        return obj.members.count()
