# PC Hardware Shop Management System - Instructions

## Project Overview
This is a standalone desktop application built with Electron (Frontend) and Django (Backend API).

## How to Run (Development)
1. **Backend**:
   ```bash
   cd backend
   source venv/bin/activate
   python manage.py runserver
   ```
2. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## How to Package for Delivery
To create a standalone executable for the client:
1. **Bundle Django**:
   Use `PyInstaller` to bundle the backend into a single executable located in `frontend/resources/server`.
2. **Build Electron App**:
   ```bash
   cd frontend
   npm run build
   ```
   This will generate a `.exe` (Windows), `.AppImage` (Linux), or `.dmg` (Mac) in the `frontend/dist` directory.

## Core Features
1. **Dashboard**: Live statistics of sales, repairs, and debts.
2. **Inventory**: Manage products, prices, and stock levels.
3. **POS**: Create sales, handle partial payments, and generate invoices.
4. **Repairs**: Track device repair status and client info.
5. **Debts**: Monitor unpaid balances and record payments.

## Database
The system uses a local `SQLite` database located at `backend/db.sqlite3`.
