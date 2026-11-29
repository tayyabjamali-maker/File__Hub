# FileHub API

Base URL: `http://localhost:5000`

## Rules for every endpoint

- Bodies are JSON (`Content-Type: application/json`), except the file upload (`multipart/form-data`).
- Protected routes need the header `Authorization: Bearer <accessToken>`.
- Every error has this shape: `{ "success": false, "message": "..." }`.
- `429` can come from any route when a rate limit is reached.
- A wrong id format (like `abc`) gives `400 Invalid id`.

## Contents

- [Health](#health)
- [Authentication](#authentication)
- [Files](#files)
- [Sharing (owner)](#sharing-owner)
- [Public links](#public-links)
- [Admin](#admin)

---

## Health

### GET /api/health

- **Purpose:** check that the server is running
- **Login:** no
- **Success:** `200` `{ "success": true, "message": "FileHub API is running" }`

---

## Authentication

### POST /api/auth/register

- **Purpose:** create an account
- **Login:** no
- **Body:**
  ```json
  { "username": "ali_123", "email": "ali@test.com", "password": "Test1234" }
  ```
  Username 3 to 30 (letters, numbers, underscore). Password 8 to 72 with a letter and a number.
- **Success:** `201` `{ "success": true, "message": "Account created. Please log in.", "user": { "_id": "...", "username": "ali_123", "email": "ali@test.com", "role": "user" } }`
- **Errors:** `400` input rules not met, `409` username or email already in use, `429` too many accounts
- **Note:** a `role` sent in the body is ignored. Everyone starts as `user`.

### POST /api/auth/login

- **Purpose:** log in with email or username
- **Login:** no
- **Body:** `{ "identifier": "ali_123", "password": "Test1234" }`
- **Success:** `200` `{ "success": true, "message": "Login successful", "accessToken": "...", "user": { ... } }`
  and a `refreshToken` HttpOnly cookie (path `/api/auth`)
- **Errors:** `400` missing fields, `401` Invalid email/username or password, `429` too many attempts

### POST /api/auth/refresh

- **Purpose:** get a new access token (the refresh token is replaced too: rotation)
- **Login:** the refresh cookie
- **Success:** `200` `{ "success": true, "accessToken": "..." }` and a new cookie
- **Errors:** `401` Refresh token missing / Invalid refresh token. Please log in again / User no longer exists
- **Note:** using an old refresh token again cancels all refresh tokens of that user.

### POST /api/auth/logout

- **Purpose:** cancel the refresh token and remove the cookie
- **Login:** the refresh cookie (optional)
- **Success:** `200` `{ "success": true, "message": "Logged out" }`

### GET /api/auth/me

- **Purpose:** the logged-in user's own information
- **Login:** yes (Bearer token)
- **Success:** `200` `{ "success": true, "user": { ... } }`
- **Errors:** `401` Please log in first / Access token expired / Invalid token / User no longer exists

---

## Files

All file routes need a Bearer token. A file that belongs to someone else gives `404 File not found`.

### POST /api/files

- **Purpose:** upload up to 6 files
- **Body:** `multipart/form-data`, field name `files` (one or more files)
- **Allowed:** images (jpg, png, webp, gif), videos (mp4, webm, mov), PDF
- **Limits:** per user 3 images, 1 video, 2 PDFs. Size limits come from `MAX_FILE_MB` and `MAX_VIDEO_MB`.
- **Success:** `201` `{ "success": true, "message": "Files uploaded successfully", "files": [ { "_id": "...", "originalName": "photo.png", "mimeType": "image/png", "category": "image", "size": 12345 } ] }`
- **Errors:**
  - `400` no file, wrong field name, more than 6 files, type not allowed, not a real file of that type, or a per-user limit reached
  - `413` file too large
  - `401`, `429`

### GET /api/files

- **Purpose:** list your files, newest first
- **Query:** optional `?category=image` (or `video`, `pdf`)
- **Success:** `200` `{ "success": true, "count": 2, "files": [ ... ] }`

### GET /api/files/stats

- **Purpose:** counts and storage for the dashboard
- **Success:** `200` `{ "success": true, "stats": { "totalFiles": 3, "images": 2, "videos": 0, "pdfs": 1, "storageUsedBytes": 123456 } }`

### GET /api/files/:id/download

- **Purpose:** download one of your files
- **Success:** `200` the file (with its original name)
- **Errors:** `404` File not found / File is missing from storage, `400` Invalid id

### GET /api/files/:id/preview

- **Purpose:** show one of your images
- **Success:** `200` the image
- **Errors:** `400` Preview is available only for images, `404`

### DELETE /api/files/:id

- **Purpose:** delete a file (disk, share links and record)
- **Success:** `200` `{ "success": true, "message": "File deleted" }`
- **Errors:** `404`, `400` Invalid id

---

## Sharing (owner)

### POST /api/files/:id/share

- **Purpose:** create a share link for your file
- **Login:** yes, owner of the file
- **Body (all optional):**
  ```json
  { "isPublic": true, "password": "abc12345", "expiresAt": "2026-12-31T23:59:00.000Z" }
  ```
  `isPublic` defaults to `true`. Password 4 to 72 characters. `expiresAt` must be in the future.
- **Success:** `201`
  ```json
  { "success": true, "message": "Share link created",
    "share": { "id": "...", "file": "...", "token": "...", "isPublic": true, "hasPassword": true,
               "expiresAt": null, "revokedAt": null, "createdAt": "...", "status": "active" } }
  ```
- **Errors:** `400` input rules not met, `404` File not found, `401`

### GET /api/files/:id/shares

- **Purpose:** all links of your file
- **Success:** `200` `{ "success": true, "count": 1, "shares": [ ... ] }` (`status` is `active`, `expired` or `revoked`)

### DELETE /api/shares/:id

- **Purpose:** revoke a link (use the share `id`, not the token)
- **Success:** `200` `{ "success": true, "message": "Share link revoked" }`
- **Errors:** `404` Share link not found (also for someone else's link)

---

## Public links

These need no login, except for private links (the owner's Bearer token is needed).

### GET /api/s/:token

- **Purpose:** information about a shared file
- **Success:** `200`
  - No password: `{ "success": true, "requiresPassword": false, "file": { "name": "...", "category": "...", "mimeType": "...", "size": 123, "sharedAt": "...", "expiresAt": null } }`
  - With password: `{ "success": true, "requiresPassword": true }` (no file details yet)
- **Errors:** `404` link not found or file gone, `410` This link has been revoked / has expired, `403` This link is private

### POST /api/s/:token/access

- **Purpose:** unlock a password-protected link
- **Body:** `{ "password": "abc12345" }`
- **Success:** `200` `{ "success": true, "requiresPassword": true, "file": { ... } }`
- **Errors:** `401` Password required / Wrong password, `400`, `403`, `404`, `410`, `429` (20 failed attempts in 15 minutes)

### GET /api/s/:token/download

- **Purpose:** download the file (links without a password)
- **Success:** `200` the file
- **Errors:** `401` Password required (when the link has a password), `403`, `404`, `410`, `429`

### POST /api/s/:token/download

- **Purpose:** download the file of a password-protected link
- **Body:** `{ "password": "abc12345" }`
- **Success:** `200` the file
- **Errors:** same as above, `401 Wrong password`

---

## Admin

All admin routes need a Bearer token of a user whose role is `admin`.
No token gives `401`. A normal user gives `403`.

Admin policy: an admin can see users and system information and delete normal
users. An admin cannot open or download other people's files, cannot delete
their own account or another admin, and cannot change roles through the API.

### GET /api/admin/stats

- **Purpose:** basic system information
- **Success:** `200`
  ```json
  { "success": true, "stats": {
      "users": { "total": 5, "admins": 1 },
      "files": { "total": 12, "storageBytes": 1234567 },
      "shares": { "total": 4, "active": 3 },
      "server": { "nodeVersion": "v20.0.0", "environment": "development",
                  "uptimeSeconds": 120, "database": "connected" } } }
  ```

### GET /api/admin/users

- **Purpose:** list users
- **Query:** `page` (default 1), `limit` (default 20, at most 100), `search` (username or email)
- **Success:** `200` `{ "success": true, "page": 1, "limit": 20, "total": 5, "totalPages": 1, "users": [ { "_id": "...", "username": "...", "email": "...", "role": "user", "fileCount": 2, "storageBytes": 1234 } ] }`

### GET /api/admin/users/:id

- **Purpose:** one user with usage
- **Success:** `200` `{ "success": true, "user": { ... }, "usage": { "totalFiles": 3, "images": 2, "videos": 0, "pdfs": 1, "storageBytes": 1234, "shareLinks": 2 } }`
- **Errors:** `404` User not found, `400` Invalid id

### DELETE /api/admin/users/:id

- **Purpose:** delete a normal user with their files, share links and sessions
- **Success:** `200` `{ "success": true, "message": "User and all their data deleted" }`
- **Errors:** `403` You cannot delete your own account here / Admin accounts cannot be deleted from the API, `404` User not found