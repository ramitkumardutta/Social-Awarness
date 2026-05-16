# CivicOS Backend Setup

This folder contains the backend API for CivicOS with MongoDB.

## Required setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy environment variables:
   ```bash
   copy .env.example .env
   ```

3. Edit `backend/.env` and fill in your values:
   - `DATABASE_URL` = MongoDB connection string (e.g., `mongodb://localhost:27017/civicos`)
   - `JWT_SECRET`
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`

4. Ensure MongoDB is running locally or accessible:
   ```bash
   # On Windows with MongoDB installed
   mongod
   ```

5. Run the MongoDB schema setup:
   ```bash
   npm run setup-db
   ```

6. Start the backend:
   ```bash
   npm run dev
   ```

## Routes

See the `routes/` folder for available endpoints.

## Notes

- MongoDB collections and indexes are created automatically by `setup-db.js`.
- No SQL schema file is needed — all setup is handled in code.
- `user.sql` is kept for reference but is no longer used.
