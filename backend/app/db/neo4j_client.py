"""Neo4j database client for knowledge graph operations."""

from neo4j import AsyncGraphDatabase, AsyncDriver
from typing import Optional, Any
import logging

logger = logging.getLogger(__name__)


class Neo4jClient:
    """Async Neo4j client with connection pooling."""

    def __init__(self):
        self._driver: Optional[AsyncDriver] = None

    async def connect(self, uri: str, user: str, password: str) -> None:
        """Initialize Neo4j connection."""
        try:
            self._driver = AsyncGraphDatabase.driver(uri, auth=(user, password))
            await self._driver.verify_connectivity()
            logger.info("Connected to Neo4j successfully")
        except Exception as e:
            logger.error(f"Failed to connect to Neo4j: {e}")
            # Allow app to start without Neo4j for development
            self._driver = None

    async def close(self) -> None:
        """Close Neo4j connection."""
        if self._driver:
            await self._driver.close()
            logger.info("Neo4j connection closed")

    async def setup_constraints(self) -> None:
        """Create database constraints and indexes."""
        if not self._driver:
            logger.warning("Neo4j not connected, skipping constraints setup")
            return

        constraints = [
            "CREATE CONSTRAINT user_id IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE",
            "CREATE CONSTRAINT content_id IF NOT EXISTS FOR (c:Content) REQUIRE c.id IS UNIQUE",
            "CREATE CONSTRAINT concept_id IF NOT EXISTS FOR (c:Concept) REQUIRE c.id IS UNIQUE",
            "CREATE INDEX concept_name IF NOT EXISTS FOR (c:Concept) ON (c.name)",
            "CREATE INDEX concept_category IF NOT EXISTS FOR (c:Concept) ON (c.category)",
            "CREATE INDEX content_user IF NOT EXISTS FOR (c:Content) ON (c.user_id)",
        ]

        async with self._driver.session() as session:
            for constraint in constraints:
                try:
                    await session.run(constraint)
                except Exception as e:
                    logger.warning(f"Constraint may already exist: {e}")

        logger.info("Neo4j constraints and indexes created")

    async def execute_query(
        self, query: str, params: dict = None, db: str = None
    ) -> list[dict]:
        """Execute a Cypher query and return results."""
        if not self._driver:
            logger.warning("Neo4j not connected")
            return []

        async with self._driver.session(database=db) as session:
            result = await session.run(query, params or {})
            records = await result.data()
            return records

    async def execute_write(
        self, query: str, params: dict = None, db: str = None
    ) -> list[dict]:
        """Execute a write Cypher query."""
        if not self._driver:
            logger.warning("Neo4j not connected")
            return []

        async with self._driver.session(database=db) as session:

            async def _write_tx(tx):
                result = await tx.run(query, params or {})
                return await result.data()

            return await session.execute_write(
                lambda tx: _write_tx(tx)
            )

    # ─── Content Operations ──────────────────────────────────────

    async def create_content(self, user_id: str, content: dict) -> dict:
        """Store content node linked to user."""
        query = """
        MATCH (u:User {id: $user_id})
        CREATE (c:Content {
            id: $id,
            title: $title,
            body: $body,
            content_type: $content_type,
            source_url: $source_url,
            tags: $tags,
            concepts_extracted: 0,
            user_id: $user_id,
            created_at: datetime(),
            updated_at: datetime()
        })
        CREATE (u)-[:OWNS]->(c)
        RETURN c {.*, created_at: toString(c.created_at), updated_at: toString(c.updated_at)} AS content
        """
        params = {**content, "user_id": user_id}
        result = await self.execute_write(query, params)
        return result[0]["content"] if result else {}

    async def get_user_content(
        self, user_id: str, page: int = 1, page_size: int = 20
    ) -> tuple[list[dict], int]:
        """Get paginated content for user."""
        skip = (page - 1) * page_size

        count_query = """
        MATCH (u:User {id: $user_id})-[:OWNS]->(c:Content)
        RETURN count(c) AS total
        """

        query = """
        MATCH (u:User {id: $user_id})-[:OWNS]->(c:Content)
        RETURN c {.*, created_at: toString(c.created_at), updated_at: toString(c.updated_at)} AS content
        ORDER BY c.created_at DESC
        SKIP $skip LIMIT $limit
        """

        count_result = await self.execute_query(count_query, {"user_id": user_id})
        total = count_result[0]["total"] if count_result else 0

        items = await self.execute_query(
            query, {"user_id": user_id, "skip": skip, "limit": page_size}
        )
        return [r["content"] for r in items], total

    async def get_content_by_id(self, content_id: str, user_id: str) -> Optional[dict]:
        """Get single content item."""
        query = """
        MATCH (u:User {id: $user_id})-[:OWNS]->(c:Content {id: $content_id})
        RETURN c {.*, created_at: toString(c.created_at), updated_at: toString(c.updated_at)} AS content
        """
        result = await self.execute_query(
            query, {"content_id": content_id, "user_id": user_id}
        )
        return result[0]["content"] if result else None

    # ─── Concept Operations ──────────────────────────────────────

    async def create_concept(self, user_id: str, concept: dict) -> dict:
        """Create or merge a concept node."""
        query = """
        MATCH (u:User {id: $user_id})
        MERGE (c:Concept {name: $name, user_id: $user_id})
        ON CREATE SET
            c.id = $id,
            c.description = $description,
            c.category = $category,
            c.confidence_score = $confidence_score,
            c.retrievability = 1.0,
            c.stability = $stability,
            c.review_count = 0,
            c.last_reviewed = datetime(),
            c.next_review = datetime() + duration('PT4H'),
            c.created_at = datetime(),
            c.updated_at = datetime()
        ON MATCH SET
            c.confidence_score = CASE
                WHEN $confidence_score > c.confidence_score
                THEN $confidence_score ELSE c.confidence_score END,
            c.description = CASE
                WHEN size($description) > size(c.description)
                THEN $description ELSE c.description END,
            c.updated_at = datetime()
        MERGE (u)-[:KNOWS]->(c)
        RETURN c {.*, created_at: toString(c.created_at), updated_at: toString(c.updated_at),
                   last_reviewed: toString(c.last_reviewed), next_review: toString(c.next_review)} AS concept
        """
        result = await self.execute_write(query, {**concept, "user_id": user_id})
        return result[0]["concept"] if result else {}

    async def link_concept_to_content(
        self, concept_id: str, content_id: str
    ) -> None:
        """Link a concept to its source content."""
        query = """
        MATCH (concept:Concept {id: $concept_id})
        MATCH (content:Content {id: $content_id})
        MERGE (concept)-[:EXTRACTED_FROM]->(content)
        WITH content
        SET content.concepts_extracted = content.concepts_extracted + 1
        """
        await self.execute_write(
            query, {"concept_id": concept_id, "content_id": content_id}
        )

    async def create_concept_relation(
        self, source_id: str, target_id: str, relation_type: str, weight: float
    ) -> None:
        """Create a relationship between two concepts."""
        query = """
        MATCH (s:Concept {id: $source_id})
        MATCH (t:Concept {id: $target_id})
        MERGE (s)-[r:RELATED_TO {type: $relation_type}]->(t)
        SET r.weight = $weight, r.updated_at = datetime()
        """
        await self.execute_write(
            query,
            {
                "source_id": source_id,
                "target_id": target_id,
                "relation_type": relation_type,
                "weight": weight,
            },
        )

    async def get_user_concepts(
        self, user_id: str, category: str = None
    ) -> list[dict]:
        """Get all concepts for a user."""
        where_clause = "WHERE u.id = $user_id"
        if category:
            where_clause += " AND c.category = $category"

        query = f"""
        MATCH (u:User {{id: $user_id}})-[:KNOWS]->(c:Concept)
        {where_clause.replace("WHERE u.id = $user_id AND", "WHERE")}
        OPTIONAL MATCH (c)-[:EXTRACTED_FROM]->(content:Content)
        RETURN c {{
            .*,
            created_at: toString(c.created_at),
            updated_at: toString(c.updated_at),
            last_reviewed: toString(c.last_reviewed),
            next_review: toString(c.next_review),
            source_content_ids: collect(DISTINCT content.id),
            related_concepts: [(c)-[:RELATED_TO]-(other) | other.name]
        }} AS concept
        ORDER BY c.retrievability ASC
        """
        params = {"user_id": user_id}
        if category:
            params["category"] = category

        result = await self.execute_query(query, params)
        return [r["concept"] for r in result]

    async def update_concept_after_review(
        self, concept_id: str, correct: bool, new_stability: float, new_retrievability: float, next_review_hours: float
    ) -> dict:
        """Update concept memory metrics after a quiz review."""
        query = """
        MATCH (c:Concept {id: $concept_id})
        SET c.review_count = c.review_count + 1,
            c.stability = $new_stability,
            c.retrievability = $new_retrievability,
            c.last_reviewed = datetime(),
            c.next_review = datetime() + duration('PT' + toString(toInteger($next_review_hours)) + 'H'),
            c.confidence_score = CASE
                WHEN $correct THEN CASE WHEN c.confidence_score + 0.05 > 1.0 THEN 1.0 ELSE c.confidence_score + 0.05 END
                ELSE CASE WHEN c.confidence_score - 0.1 < 0.0 THEN 0.0 ELSE c.confidence_score - 0.1 END
            END,
            c.updated_at = datetime()
        RETURN c {.*, created_at: toString(c.created_at), updated_at: toString(c.updated_at),
                   last_reviewed: toString(c.last_reviewed), next_review: toString(c.next_review)} AS concept
        """
        result = await self.execute_write(
            query,
            {
                "concept_id": concept_id,
                "correct": correct,
                "new_stability": new_stability,
                "new_retrievability": new_retrievability,
                "next_review_hours": next_review_hours,
            },
        )
        return result[0]["concept"] if result else {}

    # ─── Knowledge Graph ─────────────────────────────────────────

    async def get_knowledge_graph(self, user_id: str) -> dict:
        """Get full knowledge graph for visualization."""
        nodes_query = """
        MATCH (u:User {id: $user_id})-[:KNOWS]->(c:Concept)
        RETURN c {
            .id, .name, .category, .confidence_score, .retrievability, .stability, .review_count
        } AS node
        """

        edges_query = """
        MATCH (u:User {id: $user_id})-[:KNOWS]->(c1:Concept)-[r:RELATED_TO]->(c2:Concept)<-[:KNOWS]-(u)
        RETURN c1.id AS source, c2.id AS target, r.type AS relation_type, r.weight AS weight
        """

        nodes_result = await self.execute_query(nodes_query, {"user_id": user_id})
        edges_result = await self.execute_query(edges_query, {"user_id": user_id})

        nodes = []
        for r in nodes_result:
            n = r["node"]
            nodes.append({
                "id": n["id"],
                "label": n["name"],
                "category": n["category"],
                "confidence": n["confidence_score"],
                "retrievability": n["retrievability"],
                "size": max(20, n["confidence_score"] * 50 + n["review_count"] * 2),
            })

        edges = []
        for r in edges_result:
            edges.append({
                "source": r["source"],
                "target": r["target"],
                "relation_type": r["relation_type"],
                "weight": r["weight"],
            })

        return {
            "nodes": nodes,
            "edges": edges,
            "total_concepts": len(nodes),
            "total_relations": len(edges),
        }

    # ─── Analytics ───────────────────────────────────────────────

    async def get_analytics(self, user_id: str) -> dict:
        """Get cognitive analytics data."""
        query = """
        MATCH (u:User {id: $user_id})-[:KNOWS]->(c:Concept)
        WITH u, c,
             CASE WHEN c.retrievability < 0.5 THEN 1 ELSE 0 END AS at_risk,
             CASE WHEN c.confidence_score >= 0.85 THEN 1 ELSE 0 END AS mastered
        RETURN
            count(c) AS total_concepts,
            avg(c.confidence_score) AS avg_confidence,
            avg(c.retrievability) AS avg_retrievability,
            sum(at_risk) AS concepts_at_risk,
            sum(mastered) AS concepts_mastered,
            sum(c.review_count) AS total_reviews,
            collect(DISTINCT c.category) AS categories
        """

        content_query = """
        MATCH (u:User {id: $user_id})-[:OWNS]->(c:Content)
        RETURN count(c) AS total_content
        """

        category_query = """
        MATCH (u:User {id: $user_id})-[:KNOWS]->(c:Concept)
        RETURN c.category AS category,
               count(c) AS count,
               avg(c.confidence_score) AS avg_confidence,
               avg(c.retrievability) AS avg_retrievability
        ORDER BY count DESC
        """

        due_query = """
        MATCH (u:User {id: $user_id})-[:KNOWS]->(c:Concept)
        WHERE c.next_review <= datetime()
        RETURN c {.id, .name, .retrievability, .confidence_score, .category,
                   next_review: toString(c.next_review)} AS concept
        ORDER BY c.retrievability ASC
        LIMIT 10
        """

        strongest_query = """
        MATCH (u:User {id: $user_id})-[:KNOWS]->(c:Concept)
        RETURN c {.id, .name, .confidence_score, .retrievability, .category} AS concept
        ORDER BY c.confidence_score DESC
        LIMIT 5
        """

        weakest_query = """
        MATCH (u:User {id: $user_id})-[:KNOWS]->(c:Concept)
        RETURN c {.id, .name, .confidence_score, .retrievability, .category} AS concept
        ORDER BY c.confidence_score ASC
        LIMIT 5
        """

        overview = await self.execute_query(query, {"user_id": user_id})
        content_count = await self.execute_query(content_query, {"user_id": user_id})
        categories = await self.execute_query(category_query, {"user_id": user_id})
        due = await self.execute_query(due_query, {"user_id": user_id})
        strongest = await self.execute_query(strongest_query, {"user_id": user_id})
        weakest = await self.execute_query(weakest_query, {"user_id": user_id})

        o = overview[0] if overview else {}
        tc = content_count[0]["total_content"] if content_count else 0

        total_concepts = o.get("total_concepts", 0)
        avg_conf = o.get("avg_confidence", 0)
        avg_ret = o.get("avg_retrievability", 0)

        return {
            "overview": {
                "total_concepts": total_concepts,
                "total_content": tc,
                "average_confidence": round(avg_conf, 3),
                "average_retrievability": round(avg_ret, 3),
                "concepts_at_risk": o.get("concepts_at_risk", 0),
                "concepts_mastered": o.get("concepts_mastered", 0),
                "total_reviews": o.get("total_reviews", 0),
                "streak_days": 0,
                "knowledge_score": round(
                    (avg_conf * 0.6 + avg_ret * 0.4) * 100, 1
                ) if total_concepts > 0 else 0,
            },
            "categories": [
                {
                    "category": c["category"],
                    "concept_count": c["count"],
                    "average_confidence": round(c["avg_confidence"], 3),
                    "average_retrievability": round(c["avg_retrievability"], 3),
                }
                for c in categories
            ],
            "due_concepts": [r["concept"] for r in due],
            "strongest_concepts": [r["concept"] for r in strongest],
            "weakest_concepts": [r["concept"] for r in weakest],
            "velocity": [],
            "retention_trend": [],
        }

    # ─── User Operations ─────────────────────────────────────────

    async def create_user(self, user: dict) -> dict:
        """Create a new user node."""
        query = """
        CREATE (u:User {
            id: $id,
            email: $email,
            name: $name,
            password_hash: $password_hash,
            created_at: datetime()
        })
        RETURN u {.id, .email, .name, created_at: toString(u.created_at)} AS user
        """
        result = await self.execute_write(query, user)
        return result[0]["user"] if result else {}

    async def get_user_by_email(self, email: str) -> Optional[dict]:
        """Find user by email."""
        query = """
        MATCH (u:User {email: $email})
        RETURN u {.id, .email, .name, .password_hash, created_at: toString(u.created_at)} AS user
        """
        result = await self.execute_query(query, {"email": email})
        return result[0]["user"] if result else None

    async def get_user_by_id(self, user_id: str) -> Optional[dict]:
        """Find user by ID."""
        query = """
        MATCH (u:User {id: $user_id})
        RETURN u {.id, .email, .name, created_at: toString(u.created_at)} AS user
        """
        result = await self.execute_query(query, {"user_id": user_id})
        return result[0]["user"] if result else None


# Singleton instance
neo4j_client = Neo4jClient()
