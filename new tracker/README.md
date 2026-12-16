# SpendWise – Expense Tracker (Node.js + Express + MongoDB)

## Run it
1. Install Node.js and have a MongoDB database (local or MongoDB Atlas).
2. Open a terminal INSIDE this folder (where package.json is) and run:
       npm install
3. Copy `.env.example` to `.env` and put your MongoDB link in MONGO_URI:
       copy .env.example .env
4. Start:
       npm run dev
5. Open http://localhost:5000

## Pages (sidebar)
Dashboard · Expenses · Weekly Tracker · Monthly Report · Yearly Report · Recurring · Profile

## API (all under /api, login token required except register/login)
POST /register, POST /login
GET /expenses?search=&category=&from=&to=, POST /expense, PUT /expense/:id, DELETE /expense/:id
GET /expense/total, GET /expense/monthly, GET /expense/category
GET /profile, PUT /profile
GET /categories, POST /categories
GET /recurring, POST /recurring, DELETE /recurring/:id, POST /recurring/run

## Database collections
users, expenses, categories, recurrings
