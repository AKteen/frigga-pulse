# Pulse

Internal production-incident management platform for a single engineering team (MERN stack).

## Structure

- `server/` — Node.js + Express (CommonJS) API, Mongoose models, service layer, Jest + Supertest tests
- `client/` — React + Vite + React Router + Axios + Tailwind CSS frontend

## Local Setup (Checkpoint 1)

1. Copy `server/.env.example` to `server/.env` and fill in your MongoDB Atlas URI, JWT secret, and admin seed credentials.
2. Install server dependencies and seed the initial admin:
   ```bash
   cd server
   npm install
   npm run seed:admin
   npm run dev
   ```
3. Install client dependencies and start the dev server:
   ```bash
   cd client
   npm install
   npm run dev
   ```
4. Run server tests:
   ```bash
   cd server
   npm test
   ```
