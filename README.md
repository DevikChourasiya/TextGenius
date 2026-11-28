# TextGenius — AI-Powered Text Generation Web Application

**TextGenius** is a modern, responsive, full-stack AI text generation web application built with **HTML5, CSS3, Bootstrap 5, Vanilla JavaScript, Node.js, Express.js, MongoDB (Mongoose)**, and real publicly available AI APIs (**Google Gemini**, **OpenAI**, or **Groq**).

---

## Key Features

- **Modern Responsive Dashboard UI**: Clean AI SaaS interface with desktop sidebar, mobile offcanvas navigation, Dark/Light theme persistence, and responsive layouts across desktop, tablet, and mobile.
- **4 Integrated Sections**:
  - **Home / Dashboard**: Live KPI stats (Total Generations, Words Generated, Top Content Type, AI Engine Status), Quick-Start Templates, and Recent Activity.
  - **Text Generator**: Large prompt workspace, 7 content types (*Blog Posts, Emails, Social Media Captions, Product Descriptions, Essay Writing, Short Stories, General Text*), 5 tones (*Professional, Friendly, Creative, Informative, Formal*), 4 output lengths (*Short, Medium, Long, Detailed*), 4 creativity/temperature presets, and optional additional instructions.
  - **Generation History**: Persistent MongoDB storage with live search, filtering by content type & tone, pagination, full-view modal, prompt reuse, single delete, and clear-all functionality.
  - **About**: Architecture overview, tech stack summary, and live `/api/health` diagnostics.
- **Productivity & UX**:
  - One-click **Copy to Clipboard** (with fallback)
  - **Regenerate** using the exact same prompt and settings
  - **Clear** input and output workspace
  - **Export (.txt)** generated text
  - Real-time **Word Count**, **Character Count**, and **Estimated Reading Time**
- **Secure Backend & Error Handling**:
  - API keys stored exclusively in backend `.env` environment variables (never exposed to frontend code)
  - Server-side input validation, Helmet security headers, and sliding-window rate limiting (HTTP `429`)
  - Structured error handling for missing API keys, authentication failures, rate limits, timeouts, empty AI responses, and database outages

---

## Project Structure

```text
TextGenius/
├── backend/
│   ├── config/
│   │   ├── ai.js                  # Real AI API integration (Gemini / OpenAI / Groq)
│   │   ├── constants.js           # Shared content types, tones, lengths & creativity presets
│   │   └── db.js                  # MongoDB Mongoose connection setup
│   ├── controllers/
│   │   ├── generateController.js  # Text generation & MongoDB persistence logic
│   │   └── historyController.js   # History list, stats, view & delete logic
│   ├── middleware/
│   │   ├── errorHandler.js        # Centralized error handling & AppError class
│   │   ├── rateLimiter.js         # Sliding-window rate limiter for /api/generate
│   │   └── validateRequest.js     # Request body, query & ObjectId validation
│   ├── models/
│   │   └── Generation.js          # Mongoose schema for generation history
│   ├── routes/
│   │   ├── generateRoutes.js      # POST /api/generate
│   │   ├── healthRoutes.js        # GET /api/health
│   │   └── historyRoutes.js       # GET/DELETE /api/history endpoints
│   ├── tests/
│   │   └── api.test.js            # Automated Node.js test suite
│   ├── app.js                     # Express application factory
│   └── server.js                  # Server entry point
├── frontend/
│   ├── css/
│   │   └── styles.css             # Custom CSS3 themes & responsive dashboard styling
│   ├── js/
│   │   ├── api.js                 # Fetch API client for Express backend
│   │   ├── app.js                 # Vanilla JS UI controller & state management
│   │   └── utils.js               # Metrics, XSS-safe formatting, clipboard & toasts
│   └── index.html                 # Semantic HTML5 + Bootstrap 5 dashboard
├── .env.example                   # Sample environment configuration
├── .gitignore
├── package.json
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested on Node.js v24)
- **MongoDB** (Local MongoDB Community Edition or [MongoDB Atlas](https://www.mongodb.com/atlas))
- **AI API Key** from one of the supported providers:
  - **Google Gemini (Recommended — Free Tier)**: Get an API key at [Google AI Studio](https://aistudio.google.com/apikey)
  - **Groq (Free Tier)**: Get an API key at [Groq Console](https://console.groq.com/keys)
  - **OpenAI**: Get an API key at [OpenAI Platform](https://platform.openai.com/api-keys)

---

## Setup & Configuration

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and set your MongoDB URI and AI API key. Example using Google Gemini:

   ```env
   PORT=3000
   MONGODB_URI=mongodb://127.0.0.1:27017/textgenius

   AI_PROVIDER=gemini
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```

   > **Switching to OpenAI or Groq:** Set `AI_PROVIDER=openai` (with `OPENAI_API_KEY`) or `AI_PROVIDER=groq` (with `GROQ_API_KEY`).

3. **Ensure MongoDB is running**

   If using local MongoDB on macOS (Homebrew):

   ```bash
   brew services start mongodb-community
   ```

   Or point `MONGODB_URI` to your MongoDB Atlas cluster.

4. **Start the application**

   ```bash
   npm start
   ```

   For development with automatic reload:

   ```bash
   npm run dev
   ```

5. **Open in your browser**

   Visit `http://localhost:3000`.

---

## RESTful API Endpoints

| Method | Endpoint | Description | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Server, MongoDB, and AI configuration status | `200` |
| `POST` | `/api/generate` | Generate text via configured AI API & save to MongoDB | `201`, `400`, `429`, `502`, `503`, `504` |
| `GET` | `/api/history` | List saved generations (`?page=&limit=&contentType=&tone=&search=`) | `200`, `400`, `503` |
| `GET` | `/api/history/stats` | Dashboard metrics (totals, top type, recent items) | `200`, `503` |
| `GET` | `/api/history/:id` | Retrieve a single saved generation by ID | `200`, `400`, `404`, `503` |
| `DELETE` | `/api/history/:id` | Delete a specific generation record | `200`, `400`, `404`, `503` |
| `DELETE` | `/api/history` | Clear all generation history | `200`, `503` |

### Sample `POST /api/generate` Request Body

```json
{
  "prompt": "Write a short welcome email for new computer science students.",
  "contentType": "email",
  "tone": "friendly",
  "length": "short",
  "creativity": "balanced",
  "additionalInstructions": "Include 3 tips for succeeding in the first semester."
}
```

---

## Running Automated Tests

Run the built-in Node.js test suite (tests validation, AI API contract, error handling, rate limiting, and MongoDB CRUD):

```bash
npm test
```

---

## Security Best Practices Implemented

- No hardcoded API keys or fake/mock AI responses.
- `.env` is ignored via `.gitignore`; only `.env.example` is committed.
- Frontend JS communicates solely with `/api/*` endpoints — zero secrets in client code.
- Helmet HTTP security headers, request body size limits, and input sanitization.
- HTML escaping in `frontend/js/utils.js` protects rendered AI output against XSS.
