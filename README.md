# COGNITO OS

## AI-Powered Personal Knowledge Operating System

COGNITO OS is a cognitive intelligence system that extracts concepts from user content, builds a knowledge graph, assigns confidence scores, predicts forgetting using Ebbinghaus-based decay, generates adaptive reinforcement quizzes, and provides a cognitive analytics dashboard.

## Architecture

```
Frontend (Next.js 14) → FastAPI Backend → AI Layer → Neo4j + Vector DB → ML Layer → Dashboard
```

## Tech Stack

### Frontend
- Next.js 14 (App Router)
- Tailwind CSS + shadcn/ui
- Lucide React (icons)
- Zustand (state management)
- Recharts (analytics)
- React Flow (knowledge graph visualization)

### Backend
- FastAPI (Python)
- OpenAI API (concept extraction)
- spaCy (entity recognition)
- Sentence Transformers (embeddings)
- Neo4j (graph database)
- ChromaDB (vector search)

### Authentication
- NextAuth.js

### Deployment
- Vercel (frontend)
- Railway (backend)

## Getting Started

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python -m spacy download en_core_web_sm
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Environment Variables

Copy `.env.example` files in both `backend/` and `frontend/` directories.

## Project Structure
```
cognito-os/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entry point
│   │   ├── config.py            # Configuration
│   │   ├── api/                 # API routes
│   │   ├── services/            # Business logic
│   │   ├── models/              # Pydantic models
│   │   ├── ai/                  # AI/ML processing
│   │   └── db/                  # Database connectors
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/                 # Next.js App Router
│   │   ├── components/          # React components
│   │   ├── lib/                 # Utilities
│   │   ├── stores/              # Zustand stores
│   │   └── types/               # TypeScript types
│   ├── package.json
│   └── Dockerfile
└── docker-compose.yml
```
