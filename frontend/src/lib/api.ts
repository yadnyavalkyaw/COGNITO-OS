/**
 * COGNITO OS API Client
 * Handles all communication with the FastAPI backend
 * 
 * Features:
 *  - Request deduplication (prevents duplicate in-flight requests)
 *  - Response caching with TTL
 *  - Automatic retry with exponential backoff
 *  - Request timeout handling
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// ─── Cache & Deduplication ────────────────────────────────────

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

class RequestCache {
  private cache = new Map<string, CacheEntry<any>>();
  private pendingRequests = new Map<string, Promise<any>>();
  
  // Default TTL values (ms)
  private readonly defaultTTL = 60 * 1000; // 1 minute
  private readonly ttlConfig: Record<string, number> = {
    '/api/concepts/': 30 * 1000,      // 30 seconds
    '/api/graph/': 60 * 1000,          // 1 minute
    '/api/analytics/': 120 * 1000,     // 2 minutes
    '/api/weak-nodes/': 60 * 1000,     // 1 minute
  };
  
  getTTL(endpoint: string): number {
    for (const [prefix, ttl] of Object.entries(this.ttlConfig)) {
      if (endpoint.startsWith(prefix)) return ttl;
    }
    return this.defaultTTL;
  }
  
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.data as T;
  }
  
  set<T>(key: string, data: T, ttl?: number): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl: ttl || this.defaultTTL,
    });
  }
  
  invalidate(pattern?: string): void {
    if (!pattern) {
      this.cache.clear();
      return;
    }
    
    for (const key of this.cache.keys()) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    }
  }
  
  getPending(key: string): Promise<any> | undefined {
    return this.pendingRequests.get(key);
  }
  
  setPending(key: string, promise: Promise<any>): void {
    this.pendingRequests.set(key, promise);
  }
  
  clearPending(key: string): void {
    this.pendingRequests.delete(key);
  }
}

const requestCache = new RequestCache();

// ─── API Client ───────────────────────────────────────────────

class ApiClient {
  private token: string | null = null;
  private readonly timeout = 30000; // 30 seconds
  private readonly maxRetries = 2;

  setToken(token: string | null) {
    this.token = token;
    // Invalidate cache when token changes
    if (!token) {
      requestCache.invalidate();
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    config: { cache?: boolean; cacheTTL?: number; skipDedup?: boolean } = {}
  ): Promise<T> {
    const { cache = true, cacheTTL, skipDedup = false } = config;
    const method = options.method || 'GET';
    const cacheKey = `${method}:${endpoint}:${options.body || ''}`;
    
    // Only cache GET requests
    const shouldCache = cache && method === 'GET';
    
    // Check cache first
    if (shouldCache) {
      const cached = requestCache.get<T>(cacheKey);
      if (cached) {
        return cached;
      }
    }
    
    // Check for pending identical request (deduplication)
    if (shouldCache && !skipDedup) {
      const pending = requestCache.getPending(cacheKey);
      if (pending) {
        return pending;
      }
    }
    
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...((options.headers as Record<string, string>) || {}),
    };

    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    const fetchWithTimeout = async (retryCount = 0): Promise<T> => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);
      
      try {
        const response = await fetch(`${API_URL}${endpoint}`, {
          ...options,
          headers,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          // Handle rate limiting
          if (response.status === 429) {
            const retryAfter = response.headers.get('Retry-After');
            const waitTime = retryAfter ? parseInt(retryAfter) * 1000 : 1000;
            if (retryCount < this.maxRetries) {
              await new Promise(resolve => setTimeout(resolve, waitTime));
              return fetchWithTimeout(retryCount + 1);
            }
          }
          
          const error = await response.json().catch(() => ({}));
          throw new Error(error.detail || `API Error: ${response.status}`);
        }

        return response.json();
      } catch (error: any) {
        clearTimeout(timeoutId);
        
        // Retry on network errors
        if (error.name === 'AbortError' || error.name === 'TypeError') {
          if (retryCount < this.maxRetries) {
            const backoff = Math.pow(2, retryCount) * 1000;
            await new Promise(resolve => setTimeout(resolve, backoff));
            return fetchWithTimeout(retryCount + 1);
          }
        }
        
        throw error;
      }
    };

    // Create the request promise
    const requestPromise = fetchWithTimeout();
    
    // Register as pending for deduplication
    if (shouldCache && !skipDedup) {
      requestCache.setPending(cacheKey, requestPromise);
    }
    
    try {
      const result = await requestPromise;
      
      // Cache the result
      if (shouldCache) {
        const ttl = cacheTTL || requestCache.getTTL(endpoint);
        requestCache.set(cacheKey, result, ttl);
      }
      
      return result;
    } finally {
      // Clean up pending request
      if (shouldCache && !skipDedup) {
        requestCache.clearPending(cacheKey);
      }
    }
  }

  // Invalidate related cache entries when data changes
  private invalidateCache(patterns: string[]): void {
    patterns.forEach(pattern => requestCache.invalidate(pattern));
  }

  // ─── Auth ───────────────────────────────────────────────────

  async register(email: string, password: string, name: string) {
    return this.request<{
      access_token: string;
      user: { id: string; email: string; name: string; created_at: string };
    }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    }, { cache: false });
  }

  async login(email: string, password: string) {
    return this.request<{
      access_token: string;
      user: { id: string; email: string; name: string; created_at: string };
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }, { cache: false });
  }

  // ─── Content ────────────────────────────────────────────────

  async ingestContent(data: {
    title: string;
    body: string;
    content_type: string;
    source_url?: string;
    tags: string[];
  }) {
    return this.request("/api/content/", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async getContent(page = 1, pageSize = 20) {
    return this.request(
      `/api/content/?page=${page}&page_size=${pageSize}`
    );
  }

  async getContentById(id: string) {
    return this.request(`/api/content/${id}`);
  }

  // ─── Multi-Source Ingestion ─────────────────────────────────

  async ingestPdf(file: File, tags: string = "") {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("tags", tags);

    const headers: Record<string, string> = {};
    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_URL}/api/ingest/pdf`, {
      method: "POST",
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || `Upload failed: ${response.status}`);
    }

    return response.json();
  }

  async ingestYouTube(url: string, tags: string = "") {
    const formData = new FormData();
    formData.append("url", url);
    formData.append("tags", tags);

    const headers: Record<string, string> = {};
    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_URL}/api/ingest/youtube`, {
      method: "POST",
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || `YouTube ingestion failed: ${response.status}`);
    }

    return response.json();
  }

  async ingestUrl(url: string, tags: string = "") {
    const formData = new FormData();
    formData.append("url", url);
    formData.append("tags", tags);

    const headers: Record<string, string> = {};
    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_URL}/api/ingest/url`, {
      method: "POST",
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || `URL ingestion failed: ${response.status}`);
    }

    return response.json();
  }

  async getIngestionCapabilities() {
    return this.request("/api/ingest/capabilities");
  }

  // ─── Concepts ───────────────────────────────────────────────

  async getConcepts(category?: string) {
    const params = category ? `?category=${category}` : "";
    return this.request(`/api/concepts/${params}`);
  }

  async getDueConcepts(limit = 10) {
    return this.request(`/api/concepts/due?limit=${limit}`);
  }

  async searchConcepts(query: string, limit = 10) {
    return this.request(
      `/api/concepts/search?q=${encodeURIComponent(query)}&limit=${limit}`
    );
  }

  async getConceptDecay(conceptId: string) {
    return this.request(`/api/concepts/${conceptId}/decay`);
  }

  // ─── Knowledge Graph ────────────────────────────────────────

  async getKnowledgeGraph() {
    return this.request("/api/graph/");
  }

  async getGraphStats() {
    return this.request("/api/graph/stats");
  }

  // ─── Quiz ───────────────────────────────────────────────────

  async generateQuiz(count = 5, mode = "adaptive") {
    return this.request(
      `/api/quiz/generate?count=${count}&mode=${mode}`,
      { method: "POST" }
    );
  }

  async submitQuiz(sessionId: string, answers: any[]) {
    return this.request("/api/quiz/submit", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId, answers }),
    });
  }

  async getQuizSession(sessionId: string) {
    return this.request(`/api/quiz/session/${sessionId}`);
  }

  // ─── Analytics ──────────────────────────────────────────────

  async getDashboard() {
    return this.request("/api/analytics/dashboard");
  }

  async getOverview() {
    return this.request("/api/analytics/overview");
  }

  async getCategoryBreakdown() {
    return this.request("/api/analytics/categories");
  }

  async getEngagementMetrics() {
    return this.request("/api/analytics/metrics");
  }

  async trackAnalyticsEvent(eventName: string, properties?: Record<string, any>) {
    return this.request(`/api/analytics/track/${eventName}`, {
      method: "POST",
      body: JSON.stringify(properties || {}),
    });
  }

  // ─── Weak Node Detection ────────────────────────────────────

  async detectWeakNodes() {
    return this.request("/api/weak-nodes/detect");
  }

  async getReinforcementPlan(limit = 10) {
    return this.request(`/api/weak-nodes/reinforcement-plan?limit=${limit}`);
  }

  async getConceptConfidence(conceptId: string) {
    return this.request(`/api/weak-nodes/confidence/${conceptId}`);
  }

  async getAllConfidenceScores() {
    return this.request("/api/weak-nodes/confidence");
  }

  // ─── Revision Reminders & Priority ──────────────────────────

  async getRevisionReminders(limit = 20) {
    return this.request(`/api/weak-nodes/reminders?limit=${limit}`);
  }

  async getPriorityQueue(limit = 20) {
    return this.request(`/api/weak-nodes/priority-queue?limit=${limit}`);
  }

  async getReinforcementTasks(maxTasks = 10) {
    return this.request(`/api/weak-nodes/reinforcement-tasks?max_tasks=${maxTasks}`);
  }

  async getStudySession(durationMinutes = 30) {
    return this.request(`/api/weak-nodes/study-session?duration_minutes=${durationMinutes}`);
  }

  async getSmartRanking() {
    return this.request("/api/weak-nodes/smart-ranking");
  }

  // ─── Health ─────────────────────────────────────────────────

  async healthCheck() {
    return this.request("/api/health");
  }
}

export const api = new ApiClient();
