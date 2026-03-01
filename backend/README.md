# COGNITO OS Backend

## Setup

```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Download spaCy model
python -m spacy download en_core_web_sm

# Copy and configure environment variables
cp .env.example .env
# Edit .env with your API keys

# Run development server
uvicorn app.main:app --reload --port 8000
```

## API Documentation

Once running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and get token

### Content
- `POST /api/content/` - Ingest content (triggers AI extraction)
- `GET /api/content/` - List user content
- `GET /api/content/{id}` - Get specific content

### Concepts
- `GET /api/concepts/` - List all concepts
- `GET /api/concepts/due` - Get concepts due for review
- `GET /api/concepts/search?q=query` - Semantic search
- `GET /api/concepts/{id}/decay` - Get forgetting curve data

### Knowledge Graph
- `GET /api/graph/` - Get full graph (nodes + edges)
- `GET /api/graph/stats` - Graph statistics

### Quiz
- `POST /api/quiz/generate?count=5&mode=adaptive` - Generate quiz
- `POST /api/quiz/submit` - Submit quiz answers
- `GET /api/quiz/session/{id}` - Get session details

### Analytics
- `GET /api/analytics/dashboard` - Full dashboard data
- `GET /api/analytics/overview` - Overview metrics
- `GET /api/analytics/categories` - Category breakdown
