# FileHub

FileHub is a small cloud-style file manager. People can create an account, upload
images, videos and PDF documents, and share them through links that can have a
password and an expiry date. An admin role can see basic system information and
manage users.

It was built as a learning project with Node.js, Express and MongoDB on the
backend, and plain HTML, CSS and JavaScript on the frontend.

## Features

- Registration and login with hashed passwords
- Short-lived access token and a refresh token in an HttpOnly cookie, with token rotation
- Upload images, videos and PDFs (type, extension, size and file signature are checked)
- Per-user limits: 3 images, 1 video and 2 PDF documents
- List, preview (images), download and delete your own files
- Share links with public or private access, an optional password, an expiry date, and revoke
- Admin page: system information, users list with search and pages, delete a user
- Rate limiting, Helmet, CORS, input validation and safe error messages

## Tech stack

| Part | Technology |
|---|---|
| Backend | Node.js, Express, MongoDB, Mongoose |
| Security | JWT, bcryptjs, Helmet, CORS, express-rate-limit, express-validator |
| Uploads | Multer, local disk storage |
| Frontend | HTML5, CSS3, vanilla JavaScript (Fetch API) |

## Project structure

```
file_Hub/
├── back_end/
│   ├── server.js
│   ├── package.json
│   ├── .env.example
│   ├── docker-compose.yml
│   └── src/
│       ├── app.js
│       ├── configs/        settings and database connection
│       ├── controllers/    the work for each request
│       ├── middleware/     login check, upload, limits, errors
│       ├── models/         User, RefreshToken, File, Share
│       ├── routes/         URLs
│       ├── services/       tokens, disk storage, file ownership
│       ├── utils/          small helpers
│       ├── validator/      input rules
│       ├── scripts/        makeAdmin.js
│       └── uploads/        stored files (not shared on GitHub)
├── front_end/
│   ├── index.html, register.html, login.html
│   ├── dashboard.html, share.html, admin.html
│   ├── css/style.css
│   └── js/                 api.js, auth.js, files.js, shares.js,
│                           dashboard.js, public-share.js, admin.js
├── README.md
├── API.md
└── POSTMAN_GUIDE.md
```

## Requirements

- Node.js 18 or newer (check with `node -v`)
- MongoDB 7, or Docker to run it in a container
- A modern browser

## Setup on Linux Mint

### 1. Get the code

```bash
git clone <your-repository-url>
cd file_Hub
```

### 2. Start MongoDB

With Docker:

```bash
cd back_end
docker compose up -d
```

Or, if MongoDB is installed on your computer:

```bash
sudo systemctl start mongod
```

### 3. Start the backend

```bash
cd back_end
npm install
cp .env.example .env
```

Open `.env` and fill in the two secrets. Make each one with this command
(run it twice, and use a different result for each secret):

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Then start the server:

```bash
npm run dev
```

You should see `MongoDB connected` and `Server running on http://localhost:5000`.
Open http://localhost:5000/api/health to check that it answers.

### 4. Start the frontend

```bash
cd front_end
python3 -m http.server 5500
```

Open http://localhost:5500 in your browser. (VS Code Live Server works too.)
Use the same host name for the page and the API (`localhost` with `localhost`),
otherwise the login cookie will not be sent. The frontend does this by itself.

### 5. Make an admin (optional)

Create a normal account first, then run this in the `back_end` folder:

```bash
node src/scripts/makeAdmin.js you@example.com
```

An admin link then appears on the dashboard. The role can only be given from
the terminal, never through the website.

## Settings (`back_end/.env`)

| Name | Meaning |
|---|---|
| PORT | Port of the server (default 5000) |
| NODE_ENV | `development` or `production` |
| MONGO_URI | MongoDB address |
| JWT_ACCESS_SECRET, JWT_REFRESH_SECRET | Two different secrets, each at least 32 characters |
| ACCESS_TOKEN_EXPIRES | Access token life (default 15m) |
| REFRESH_TOKEN_DAYS | Refresh token life (default 7) |
| CLIENT_URL | Frontend addresses allowed by CORS, separated by commas |
| MAX_FILE_MB | Limit for images and PDFs, below 100 (default 50) |
| MAX_VIDEO_MB | Limit for videos (default 500) |

## Documentation

- [API.md](API.md): every endpoint with requests and responses
- [POSTMAN_GUIDE.md](POSTMAN_GUIDE.md): step by step testing guide

## Storage choice

Files are stored on the local disk (`back_end/src/uploads`). This is free,
simple and works offline. The disk code is mostly in `services/storage.service.js`
and `middleware/upload.middleware.js`, so a cloud provider can be added later
by changing those two files.

## Security notes

- Passwords and share passwords are hashed with bcrypt.
- Refresh tokens are stored only as hashes. Using an old refresh token again
  cancels all sessions of that user.
- Every file action checks that the file belongs to the logged-in user.
- Share tokens are random (256 bit). Their value is hidden in the server logs.
- An admin can manage users but cannot open other people's files.

## Known limitations

This project has been tested by hand only. There is no automatic test suite and
no security audit, so please do not describe it as completely secure.

- After logout, an old access token works until it expires (up to 15 minutes).
- Two uploads at exactly the same moment could pass the file count check together.
- A large non-video file is written to disk before it is rejected for its size.
- Rate limit counters live in the server memory and reset when it restarts.
- No email verification, password reset or account lock.
- Local storage has no backup.
- HTTPS and the production cookie settings have not been tested.

## Putting it online

GitHub only stores the code. To run the app for other people you need hosting
for the backend (Node.js), a hosted MongoDB, and a place for the frontend.
Local disk storage may not survive restarts on some hosts, and the cookie
settings need HTTPS. Check the current limits of each provider before choosing.