# IntraDocs AI — Company Knowledge Chatbot (RAG SaaS)

A multi-tenant enterprise AI chatbot that answers questions **only from company documents** with citations. Built with RAG (Retrieval Augmented Generation).

## ✨ Features

- **Multi-tenant SaaS** — Workspace isolation per company
- **Role-based access** — Admin (upload docs, manage team) + Employee (chat only)
- **Document ingestion** — Upload PDF, DOCX, TXT → auto-parsed, chunked, embedded
- **RAG pipeline** — Semantic search + Gemini LLM answers grounded in your docs
- **Citations** — Every answer shows source document + page number
- **Chat memory** — Follow-up questions work with conversation context
- **Admin dashboard** — Usage stats, team management, recent questions

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + Vite + TailwindCSS v4 |
| Backend | Node.js + Express |
| Database | MySQL |
| AI | Google Gemini API (embeddings + LLM) |
| File parsing | pdf-parse, mammoth |

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- MySQL running locally

### 1. Configure environment
```bash
cd server
# Edit .env — set your MySQL password and Gemini API key
```

### 2. Start the server
```bash
cd server
npm install
npm run dev
# Runs on http://localhost:3001
```

### 3. Start the client
```bash
cd client
npm install
npm run dev
# Runs on http://localhost:5173
```

### 4. Use the app
1. Open http://localhost:5173
2. Register your company (creates admin account + workspace)
3. Upload documents (PDF/DOCX/TXT)
4. Start chatting — get answers with citations!

## 📡 API Endpoints

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| POST | /api/auth/register | ❌ | — | Register company + admin |
| POST | /api/auth/login | ❌ | — | Login |
| GET | /api/auth/me | ✅ | any | Current user |
| POST | /api/workspace/invite | ✅ | admin | Invite employee |
| GET | /api/workspace/members | ✅ | any | List members |
| DELETE | /api/workspace/members/:id | ✅ | admin | Remove member |
| POST | /api/documents/upload | ✅ | admin | Upload document |
| GET | /api/documents | ✅ | any | List documents |
| DELETE | /api/documents/:id | ✅ | admin | Delete document |
| POST | /api/chat/message | ✅ | any | Send message (RAG) |
| GET | /api/chat/conversations | ✅ | any | List conversations |
| GET | /api/chat/history/:chatId | ✅ | any | Chat messages |
| DELETE | /api/chat/:chatId | ✅ | any | Delete chat |
| GET | /api/analytics/usage | ✅ | admin | Usage stats |
| GET | /api/analytics/popular-questions | ✅ | admin | Recent questions |

## 📁 Project Structure

```
rag-saas/
├── server/
│   ├── src/
│   │   ├── app.js                          # Express entry point
│   │   ├── config/db.js                    # MySQL + auto-schema
│   │   ├── middleware/auth.js              # JWT + role guards
│   │   ├── modules/
│   │   │   ├── auth/                       # Register, login, me
│   │   │   ├── workspace/                  # Invite, members
│   │   │   ├── documents/                  # Upload, list, delete
│   │   │   ├── embeddings/                 # Gemini embeddings
│   │   │   ├── vector/                     # Cosine similarity search
│   │   │   ├── chat/                       # RAG pipeline
│   │   │   └── analytics/                  # Usage stats
│   │   ├── jobs/documentProcessor.js       # Parse → chunk → embed
│   │   └── utils/
│   │       ├── parser.js                   # PDF/DOCX/TXT extraction
│   │       └── chunker.js                  # 500 token / 100 overlap
│   └── uploads/
├── client/
│   └── src/
│       ├── pages/
│       │   ├── Login.jsx                   # Auth with glassmorphism
│       │   ├── Chat.jsx                    # ChatGPT-style + citations
│       │   ├── Dashboard.jsx               # Admin stats + team mgmt
│       │   └── Documents.jsx               # Upload + status tracking
│       └── api/client.js                   # Axios + JWT interceptor
└── README.md
```
