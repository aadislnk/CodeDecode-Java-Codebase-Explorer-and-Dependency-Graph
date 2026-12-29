# CodeDecode Frontend

React + Vite (JavaScript) web application for CodeDecode.

## Setup

1. Copy `.env.example` to `.env` in the `frontend` directory and set the backend URL if needed:

   ```sh
   cp .env.example .env
   ```

   Required / supported variable:
   - `VITE_API_BASE_URL` (defaults to `http://localhost:8080`)

2. Install dependencies:

   ```sh
   npm install
   ```

3. Start the Spring Boot backend on port `8080` (with `CORS_ALLOWED_ORIGINS=http://localhost:5173`), then start the Vite dev server:

   ```sh
   npm run dev
   ```

## Authentication Notes

- Uses JWT bearer authentication against `/api/auth/register` and `/api/auth/login`.
- Session tokens are stored in `localStorage` (`codedecode.auth`) and automatically cleared on sign-out, token expiration, or `401 Unauthorized` responses.
