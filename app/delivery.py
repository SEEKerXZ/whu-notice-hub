"""HTTP delivery for the portal: no copies of streaming or static responses."""
from __future__ import annotations

import gzip
import hashlib
import re
from functools import lru_cache

from fastapi import Request
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates


class Assets(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if response.status_code in (200, 206, 304):
            request = Request(scope)
            if "authorization" in request.headers:
                control = "private, no-store"
            elif re.fullmatch(rb"v=[a-zA-Z0-9_.-]{1,48}", scope.get("query_string", b"")):
                # Asset references carry a new revision on every content change.
                control = "public, max-age=604800, immutable"
            else:
                control = "public, max-age=3600, must-revalidate"
            response.headers["Cache-Control"] = control
        return response


def _accepts_gzip(header: str) -> bool:
    for item in header.lower().split(","):
        coding, _, params = item.partition(";")
        if coding.strip() == "gzip":
            if not params:
                return True
            name, _, value = params.partition("=")
            try:
                return name.strip() == "q" and 0 < float(value) <= 1
            except ValueError:
                return False
    return False


@lru_cache(maxsize=48)
def _compressed(body: bytes) -> bytes:
    # The exact rendered bytes are the key. Never cache database results.
    return gzip.compress(body, compresslevel=5, mtime=0)


class Pages(Jinja2Templates):
    def TemplateResponse(self, request: Request, *args, **kwargs) -> Response:
        # Render and encode in the normal sync route's worker, before ASGI send.
        # Other responses (files, JSON, streams) need no buffering middleware.
        response = super().TemplateResponse(request, *args, **kwargs)
        headers = response.headers
        if (request.method != "GET" or response.status_code != 200
                or request.scope["path"].rstrip("/") == "/projects/new"
                or "authorization" in request.headers or "set-cookie" in headers):
            headers["Cache-Control"] = "private, no-store"
            return response
        body = response.body
        tag = 'W/"' + hashlib.sha256(body).hexdigest() + '"'
        headers["ETag"] = tag
        headers["Cache-Control"] = "no-cache"
        headers.add_vary_header("Accept-Encoding")
        tags = request.headers.get("if-none-match", "").split(",")
        if any(t.strip() == "*" or t.strip().removeprefix("W/") == tag[2:] for t in tags):
            return Response(status_code=304, headers={
                name: headers[name] for name in ("ETag", "Cache-Control", "Vary")
            })
        if len(body) > 1024 and _accepts_gzip(request.headers.get("accept-encoding", "")):
            reusable = (len(body) <= 98304 and not request.scope.get("query_string")
                        and "cookie" not in request.headers)
            response.body = _compressed(body) if reusable else gzip.compress(body, compresslevel=5, mtime=0)
            headers["Content-Length"] = str(len(response.body))
            headers["Content-Encoding"] = "gzip"
        return response
