"""Image storage service supporting Cloudinary, Supabase Storage, and local fallback."""
from __future__ import annotations

import hashlib
import time
import uuid
from pathlib import Path
from typing import Tuple

import requests
from fastapi import HTTPException, UploadFile

from app.core.config import get_settings

settings = get_settings()
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_FILE_BYTES = 5 * 1024 * 1024  # 5 MB


def save_uploaded_image(file: UploadFile) -> Tuple[str, str]:
    """Upload image to Cloudinary, Supabase Storage, or local /uploads. Returns (url, provider)."""
    filename = file.filename or "food.jpg"
    ext = Path(filename).suffix.lower() or ".jpg"
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image format '{ext}'. Allowed: jpg, jpeg, png, webp, gif.",
        )

    content = file.file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=400, detail="Image size exceeds 5 MB limit.")

    unique_name = f"food_{uuid.uuid4().hex}{ext}"

    # 1. Cloudinary if configured
    if settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET:
        try:
            timestamp = str(int(time.time()))
            sig_base = f"folder=food-bridge&timestamp={timestamp}{settings.CLOUDINARY_API_SECRET}"
            signature = hashlib.sha1(sig_base.encode("utf-8")).hexdigest()
            resp = requests.post(
                f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/image/upload",
                data={
                    "api_key": settings.CLOUDINARY_API_KEY,
                    "timestamp": timestamp,
                    "folder": "food-bridge",
                    "signature": signature,
                },
                files={"file": (unique_name, content, file.content_type or "image/jpeg")},
                timeout=20,
            )
            if resp.ok:
                url = resp.json().get("secure_url")
                if url:
                    return url, "cloudinary"
        except Exception:
            pass

    # 2. Supabase Storage if configured
    if settings.SUPABASE_URL and settings.SUPABASE_SERVICE_KEY:
        try:
            endpoint = (
                f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/"
                f"{settings.SUPABASE_BUCKET}/{unique_name}"
            )
            resp = requests.post(
                endpoint,
                headers={
                    "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
                    "Content-Type": file.content_type or "image/jpeg",
                    "x-upsert": "true",
                },
                data=content,
                timeout=20,
            )
            if resp.ok:
                public_url = (
                    f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1/object/public/"
                    f"{settings.SUPABASE_BUCKET}/{unique_name}"
                )
                return public_url, "supabase"
        except Exception:
            pass

    # 3. Local disk fallback (always reliable for local dev/demo)
    target_path = settings.UPLOAD_DIR / unique_name
    target_path.write_bytes(content)
    return f"/uploads/{unique_name}", "local"
