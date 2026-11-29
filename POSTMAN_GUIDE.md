# FileHub Postman Testing Guide

Mark a test `[x]` only after you ran it and saw the expected result.
An API is not "working" until its test has passed.

## 1. Setup

1. Start MongoDB and the backend (`npm run dev` in `back_end`).
2. In Postman create an **Environment** called `FileHub` and select it. Add these variables:

| Variable | Value |
|---|---|
| baseUrl | http://localhost:5000 |
| token | (filled by the login script) |
| fileId | (you paste an id from the upload answer) |
| shareId | (filled by the share script) |
| shareToken | (filled by the share script) |

3. In the **Login** request, open the **Scripts** tab (or **Tests** in older Postman) and write:

```js
pm.environment.set("token", pm.response.json().accessToken);
```

4. In every protected request: **Authorization** tab, type **Bearer Token**, token `{{token}}`.
5. In the **Create share** request, use this script:

```js
const share = pm.response.json().share;
pm.environment.set("shareId", share.id);
pm.environment.set("shareToken", share.token);
```

6. Cookies: Postman keeps the refresh cookie by itself (see the **Cookies** link under the Send button).
7. File upload: **Body**, **form-data**, key `files`, change the key type from Text to **File**.
8. The access token lasts 15 minutes. If you get `401 Access token expired`, log in again.

Use two users: `ali_123` (normal user, used as the owner) and `sara_456` (a second user, for "other person" tests).

## 2. Workflows

### 2.1 Register a user

| | Request | Expected |
|---|---|---|
| [ ] | `POST {{baseUrl}}/api/auth/register` body `{"username":"ali_123","email":"ali@test.com","password":"Test1234"}` | `201`, no `passwordHash` in the answer |
| [ ] | Same request again | `409` |
| [ ] | Password `abc` | `400` |
| [ ] | Username `ab` | `400` |
| [ ] | Email `not-an-email` | `400` |
| [ ] | Add `"role":"admin"` with a new username and email | `201`, but the role is `user` |
| [ ] | Register `sara_456` / `sara@test.com` / `Test1234` | `201` |

### 2.2 Log in

| | Request | Expected |
|---|---|---|
| [ ] | `POST {{baseUrl}}/api/auth/login` body `{"identifier":"ali_123","password":"Test1234"}` | `200`, `accessToken`, cookie set |
| [ ] | Same with `"identifier":"ali@test.com"` | `200` (email works too) |
| [ ] | Wrong password | `401` |
| [ ] | Body with `email` instead of `identifier` | `400` |
| [ ] | 11 wrong passwords in a row | the 11th gives `429` (restart the server to reset) |

### 2.3 Access a protected route

| | Request | Expected |
|---|---|---|
| [ ] | `GET {{baseUrl}}/api/auth/me` with the Bearer token | `200` |
| [ ] | Same without a token | `401 Please log in first` |
| [ ] | Bearer token `abc` | `401 Invalid token` |

### 2.3b Refresh the access token

| | Request | Expected |
|---|---|---|
| [ ] | `POST {{baseUrl}}/api/auth/refresh` (no body, cookie is sent by Postman) | `200`, new `accessToken`, new cookie |

### 2.4 Rotate refresh tokens (reuse detection)

| | Step | Expected |
|---|---|---|
| [ ] | Log in. Open **Cookies**, copy the value of `refreshToken` (call it OLD). | |
| [ ] | Call refresh once | `200` |
| [ ] | Put the OLD value back in the cookie and call refresh again | `401` (reuse detected, all sessions cancelled) |
| [ ] | Call refresh once more | `401`. Log in again. |

### 2.5 Log out

| | Request | Expected |
|---|---|---|
| [ ] | `POST {{baseUrl}}/api/auth/logout` | `200` |
| [ ] | Then `POST /api/auth/refresh` | `401` |

### 2.6 Normal user and admin permissions

| | Request | Expected |
|---|---|---|
| [ ] | `GET {{baseUrl}}/api/admin/stats` with ali's token | `403` |
| [ ] | Same without a token | `401` |
| [ ] | In the terminal (`back_end` folder): `node src/scripts/makeAdmin.js ali@test.com` | "ali_123 is now an admin" |
| [ ] | Same `GET /api/admin/stats` with the same token | `200` (the role is read on every request) |
| [ ] | `GET {{baseUrl}}/api/admin/users` | `200`, `fileCount` and `storageBytes`, no `passwordHash` |
| [ ] | `GET {{baseUrl}}/api/admin/users?search=sara` | only sara |
| [ ] | `GET {{baseUrl}}/api/admin/users?page=1&limit=1` | one user, correct `totalPages` |
| [ ] | `GET {{baseUrl}}/api/admin/users/<sara's id>` | `200` with `usage` |
| [ ] | `GET {{baseUrl}}/api/admin/users/abc` | `400` |
| [ ] | `DELETE {{baseUrl}}/api/admin/users/<ali's own id>` | `403` |

### 2.7 Upload an image, a video and a PDF

Use the `files` form-data field. Log in as ali (now admin) or use sara for these tests.

| | Request | Expected |
|---|---|---|
| [ ] | `POST {{baseUrl}}/api/files` with a jpg or png | `201`, no `storedName` in the answer, a random-named file appears in `src/uploads` |
| [ ] | A small mp4 video | `201` |
| [ ] | A PDF | `201` |
| [ ] | A second video | `400` (limit: 1 video) |
| [ ] | A 4th image after 3 images | `400`, and no new file left in `src/uploads` |
| [ ] | A `.txt` file | `400` |
| [ ] | A `.txt` renamed to `fake.png` | `400 ... is not a real image file` |
| [ ] | Key named `photo` instead of `files` | `400` |
| [ ] | No token | `401` |
| [ ] | Optional: set `MAX_FILE_MB=1`, restart, upload a 2 MB PDF | `413` (set it back afterwards) |

### 2.8 List files and statistics

| | Request | Expected |
|---|---|---|
| [ ] | `GET {{baseUrl}}/api/files` | `200`, your files |
| [ ] | `GET {{baseUrl}}/api/files?category=image` | only images |
| [ ] | `GET {{baseUrl}}/api/files/stats` | counts and `storageUsedBytes` |
| [ ] | Log in as sara and list files | sara does not see ali's files |

### 2.9 Download and preview

Copy a file `_id` from the list into the `fileId` variable.

| | Request | Expected |
|---|---|---|
| [ ] | `GET {{baseUrl}}/api/files/{{fileId}}/download` (use **Send and Download**) | the file |
| [ ] | `GET {{baseUrl}}/api/files/{{fileId}}/preview` (an image) | the image |
| [ ] | Preview of a PDF | `400` |
| [ ] | Download with sara's token | `404` |
| [ ] | Admin (ali) downloads sara's file | `404` (admins cannot open other people's files) |
| [ ] | `GET {{baseUrl}}/api/files/abc/download` | `400 Invalid id` |
| [ ] | Delete a file by hand from `src/uploads`, then download it | `404 File is missing from storage` |

### 2.10 Delete a file

| | Request | Expected |
|---|---|---|
| [ ] | `DELETE {{baseUrl}}/api/files/{{fileId}}` | `200`, the file is gone from `src/uploads` |
| [ ] | Same request again | `404` |
| [ ] | Delete ali's file with sara's token | `404` |

### 2.11 Generate a share link

| | Request | Expected |
|---|---|---|
| [ ] | `POST {{baseUrl}}/api/files/{{fileId}}/share` body `{}` | `201`, `status: "active"`, `hasPassword: false` |
| [ ] | Body `{"password":"abc12345"}` | `201`, `hasPassword: true`, no `passwordHash` |
| [ ] | Body `{"password":"ab"}` | `400` |
| [ ] | Body `{"expiresAt":"2020-01-01T00:00:00.000Z"}` | `400` (must be in the future) |
| [ ] | Body `{"isPublic":"maybe"}` | `400` |
| [ ] | Without a token | `401` |
| [ ] | sara creates a share for ali's file | `404` |
| [ ] | `GET {{baseUrl}}/api/files/{{fileId}}/shares` | all links with their `status` |

### 2.12 Open a public link (no token)

| | Request | Expected |
|---|---|---|
| [ ] | `GET {{baseUrl}}/api/s/{{shareToken}}` (no Authorization) | `200`, file information |
| [ ] | `GET {{baseUrl}}/api/s/{{shareToken}}/download` | the file |
| [ ] | `GET {{baseUrl}}/api/s/abc` | `404` |
| [ ] | `GET {{baseUrl}}/api/s/abc123/xyz`. Then look at the terminal. | `404`, and the terminal shows `/api/s/***/xyz` (the token is hidden) |

### 2.13 Open a password-protected link

Create a link with the password `abc12345` first.

| | Request | Expected |
|---|---|---|
| [ ] | `GET {{baseUrl}}/api/s/{{shareToken}}` | `requiresPassword: true`, no file details |
| [ ] | `POST {{baseUrl}}/api/s/{{shareToken}}/access` body `{"password":"wrong"}` | `401 Wrong password` |
| [ ] | Same with `{"password":"abc12345"}` | `200`, file information |
| [ ] | `GET {{baseUrl}}/api/s/{{shareToken}}/download` | `401 Password required` |
| [ ] | `POST {{baseUrl}}/api/s/{{shareToken}}/download` body `{"password":"abc12345"}` | the file |
| [ ] | 21 wrong passwords in a row | the 21st gives `429` |

### 2.14 Private links

| | Request | Expected |
|---|---|---|
| [ ] | Create a link with `{"isPublic":false}`. `GET /api/s/{{shareToken}}` with no token | `403 This link is private` |
| [ ] | Same with the owner's Bearer token | `200` |
| [ ] | Same with sara's Bearer token | `403` |

### 2.15 Expired link

Make a time one minute from now:

```bash
node -e "console.log(new Date(Date.now()+60000).toISOString())"
```

| | Request | Expected |
|---|---|---|
| [ ] | Create a link with `{"expiresAt":"<that time>"}`, open it at once | `200` |
| [ ] | Wait two minutes, open it again | `410 This link has expired` |
| [ ] | `GET /api/files/{{fileId}}/shares` | that link has `status: "expired"` |

### 2.16 Revoke a link

| | Request | Expected |
|---|---|---|
| [ ] | `DELETE {{baseUrl}}/api/shares/{{shareId}}` | `200` |
| [ ] | `GET {{baseUrl}}/api/s/{{shareToken}}` | `410 This link has been revoked` |
| [ ] | Revoke it again | `200` |
| [ ] | sara revokes ali's link | `404` |
| [ ] | Delete the shared file, then open its link | `404` |

### 2.17 Unauthorized access (a short list)

| | Request | Expected |
|---|---|---|
| [ ] | Any `/api/files...` route without a token | `401` |
| [ ] | `/api/admin/...` with a normal user's token | `403` |
| [ ] | `/api/auth/me` with an expired token | `401 Access token expired` |
| [ ] | Another user's file or link: download, preview, delete, share, revoke | `404` |

### 2.18 Delete a user as admin

| | Request | Expected |
|---|---|---|
| [ ] | sara uploads a file and creates a link. Then ali (admin) calls `DELETE {{baseUrl}}/api/admin/users/<sara's id>` | `200` |
| [ ] | `src/uploads` | sara's files are gone |
| [ ] | Sara's old link | `404` |
| [ ] | `GET /api/auth/me` with sara's old token | `401 User no longer exists` |
| [ ] | Delete another admin | `403` |

## 3. Common errors

| Message or code | Usual reason | What to do |
|---|---|---|
| `401 Please log in first` | The request has no Authorization header | Set Bearer Token in the Authorization tab of that request |
| `401 Invalid token` | Token copied wrongly, with quotes or spaces, or the secret changed | Log in again and copy the token again |
| `401 Access token expired` | 15 minutes passed | Log in again, or call refresh |
| `400` on login | The body uses `email` | Use `identifier` |
| `400` on upload | Wrong field name, or the type is not allowed | Use the key `files` of type File |
| `403` on an admin route | The user is not an admin | Run `makeAdmin.js` |
| `404 File not found` | Wrong id, or the file belongs to someone else | Copy `_id` from your own list |
| `429` | A rate limit was reached | Wait, or restart the server (limits are kept in memory) |
| Server stops at start | `.env` problem | Read the message: missing value, short secret, same secrets, or `MAX_FILE_MB` of 100 or more |

## 4. Result

When every box above is `[x]`, the backend has passed all manual tests.
That is still not a security audit.