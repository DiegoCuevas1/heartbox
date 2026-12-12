"""Private storage for photos and videos. Only the API serves new uploads."""
import io
import logging
import re
from uuid import uuid4

import cloudinary.uploader
import cloudinary.utils
import requests
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.http import FileResponse, Http404, HttpResponse, StreamingHttpResponse
from django.urls import reverse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe
from PIL import Image, ImageOps

from .models import Family, Post, UserProfile

logger = logging.getLogger(__name__)

MEDIA_PATH = (
    r'(?P<storage>local|cloud)/(?P<folder>profile_pictures|family_pictures|post_media)/'
    r'(?P<key>[a-f0-9]{32})\.(?P<extension>webp|mp4|webm|mov)'
)
CONTENT_TYPES = {'webp': 'image/webp', 'mp4': 'video/mp4', 'webm': 'video/webm', 'mov': 'video/quicktime'}


def prepare_photo(file, folder):
    if file.size > settings.MAX_IMAGE_UPLOAD_BYTES:
        raise ValueError(f'Images must be under {settings.MAX_IMAGE_UPLOAD_BYTES // (1024 * 1024)}MB.')
    try:
        with Image.open(file, formats=['JPEG', 'PNG', 'WEBP', 'GIF']) as image:
            if image.width * image.height > 50_000_000:
                raise ValueError('Please select a photo under 50 megapixels.')
            side = 512 if folder == 'profile_pictures' else 2048
            image.thumbnail((side, side), Image.Resampling.LANCZOS)
            # Respect phone orientation and omit sensitive EXIF data, such as GPS.
            output = io.BytesIO()
            ImageOps.exif_transpose(image).save(output, 'WEBP', quality=86)
            return ContentFile(output.getvalue(), name='photo.webp')
    except (OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise ValueError('Choose a valid JPEG, PNG, WebP or GIF photo.') from exc


def video_extension(file):
    if file.size > settings.MAX_VIDEO_UPLOAD_BYTES:
        raise ValueError(f'Videos must be under {settings.MAX_VIDEO_UPLOAD_BYTES // (1024 * 1024)}MB.')
    # Do not trust the user-provided filename or MIME type for inline delivery.
    header = file.read(128)
    file.seek(0)
    if header.startswith(b'\x1aE\xdf\xa3') and b'webm' in header:
        return 'webm'
    if header[4:8] == b'ftyp':
        if header[8:12] == b'qt  ':
            return 'mov'
        if header[8:12] in (b'isom', b'mp41', b'mp42', b'avc1', b'M4V ', b'dash', b'msdh') or header[8:11] == b'iso':
            return 'mp4'
    raise ValueError('Choose an MP4, MOV or WebM video.')


def upload_media(file, media_type, folder):
    if media_type == 'IMAGE':
        file, extension = prepare_photo(file, folder), 'webp'
    elif media_type == 'VIDEO':
        extension = video_extension(file)
    else:
        raise ValueError('Unsupported media type.')

    key = uuid4().hex
    public_id = f'{folder}/{key}'
    try:
        if settings.USE_CLOUDINARY:
            # A signed Cloudinary URL must never become a permanent share link.
            cloudinary.uploader.upload(
                file, public_id=public_id, resource_type=media_type.lower(),
                type='authenticated', overwrite=False,
            )
            storage = 'cloud'
        else:
            default_storage.save(f'{public_id}.{extension}', file)
            storage = 'local'
    except Exception as exc:
        logger.exception('Media upload failed')
        raise ValueError('We could not save that file. Please try again.') from exc
    return reverse('private_media', args=[storage, folder, key, extension])


def discard_media(url):
    """Clean up replaced or deleted files after the database write commits."""
    match = re.fullmatch('/api/media/' + MEDIA_PATH, url or '')
    if not match:  # Never delete shared default images or legacy files.
        return
    storage, folder, key, extension = match.groups()

    def remove():
        if storage == 'local':
            default_storage.delete(f'{folder}/{key}.{extension}')
        elif settings.USE_CLOUDINARY:
            cloudinary.uploader.destroy(
                f'{folder}/{key}', type='authenticated',
                resource_type=CONTENT_TYPES[extension].split('/')[0], invalidate=True,
            )

    transaction.on_commit(remove, robust=True)


def local_response(name, mime, range_header):
    """Stream a file, supporting the single byte ranges used by video players."""
    try:
        source = default_storage.open(name, 'rb')
    except FileNotFoundError as exc:
        raise Http404 from exc
    match = re.fullmatch(r'bytes=(\d{0,18})-(\d{0,18})', range_header)
    if not match or not any(match.groups()):
        return FileResponse(source, content_type=mime)
    size = source.size
    first, last = match.groups()
    start = int(first) if first else max(0, size - int(last))
    end = min(int(last), size - 1) if first and last else size - 1
    if start > end:
        source.close()
        return HttpResponse(status=416, headers={'Content-Range': f'bytes */{size}'})

    def chunks():
        with source:
            source.seek(start)
            remaining = end - start + 1
            while remaining:
                chunk = source.read(min(remaining, 64 * 1024))
                if not chunk:
                    break
                remaining -= len(chunk)
                yield chunk

    return StreamingHttpResponse(chunks(), status=206, content_type=mime, headers={
        'Content-Length': end - start + 1,
        'Content-Range': f'bytes {start}-{end}/{size}',
    })


def cloud_response(public_id, mime, range_header):
    if not settings.USE_CLOUDINARY:
        raise Http404
    url, _ = cloudinary.utils.cloudinary_url(
        public_id, resource_type=mime.split('/')[0], type='authenticated',
        sign_url=True, secure=True,
    )
    try:
        upstream = requests.get(
            url, stream=True, timeout=20,
            headers={'Range': range_header} if range_header else {},
        )
    except requests.RequestException:
        return HttpResponse(status=502)
    if upstream.status_code not in (200, 206):
        upstream.close()
        return HttpResponse(status=upstream.status_code if upstream.status_code in (404, 416) else 502)
    headers = {h: upstream.headers[h] for h in ('Content-Length', 'Content-Range') if h in upstream.headers}
    return StreamingHttpResponse(upstream.iter_content(64 * 1024), status=upstream.status_code, content_type=mime, headers=headers)


@never_cache
@require_safe
def private_media(request, storage, folder, key, extension):
    user = request.user
    if not user.is_authenticated:
        raise Http404
    if folder == 'post_media':
        allowed = Post.objects.visible_to(user).filter(media_url=request.path)
    elif folder == 'family_pictures':
        allowed = Family.objects.filter(members=user, family_picture=request.path)
    else:
        allowed = UserProfile.objects.visible_to(user).filter(profile_picture=request.path)
    if not allowed.exists():
        raise Http404

    name = f'{folder}/{key}.{extension}'
    mime = CONTENT_TYPES[extension]
    byte_range = request.headers.get('Range', '') if request.method == 'GET' else ''
    serve = cloud_response if storage == 'cloud' else local_response
    response = serve(name, mime, byte_range)
    response['Accept-Ranges'] = 'bytes'
    response['Cross-Origin-Resource-Policy'] = 'same-origin'
    return response
