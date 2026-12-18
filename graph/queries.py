"""Requêtes Cypher (toutes paramétrées). Aucune fonction ici : voir graph_builder / graph_retriever."""

RELATION_TYPES = ("REFERENCES", "EXCEPTS", "COMPLEMENTS", "AMENDS", "REPEALS")

CONSTRAINTS = [
    "CREATE CONSTRAINT document_id_unique IF NOT EXISTS FOR (d:Document) REQUIRE d.document_id IS UNIQUE",
    "CREATE CONSTRAINT article_id_unique IF NOT EXISTS FOR (a:Article) REQUIRE a.article_id IS UNIQUE",
    "CREATE INDEX article_number_idx IF NOT EXISTS FOR (a:Article) ON (a.document_id, a.article_number)",
    "CREATE FULLTEXT INDEX article_content_ft IF NOT EXISTS FOR (a:Article) ON EACH [a.content]",
]

UPSERT_DOCUMENT = """
MERGE (d:Document {document_id: $doc.document_id})
SET d += $doc
"""

UPSERT_ARTICLES = """
MATCH (d:Document {document_id: $document_id})
UNWIND $articles AS art
MERGE (a:Article {article_id: art.article_id})
SET a += art
MERGE (d)-[:CONTAINS]->(a)
"""

# Supprime les relations sortantes extraites précédemment pour ce document (ré-ingestion idempotente).
DELETE_DOCUMENT_RELATIONS = """
MATCH (:Document {document_id: $document_id})-[:CONTAINS]->(a:Article)-[r]->(:Article)
WHERE type(r) IN $types
DELETE r
"""

# Le type de relation ne peut pas être paramétré en Cypher : une requête par type (liste blanche).
UPSERT_RELATIONS = {
    rtype: f"""
UNWIND $relations AS rel
MATCH (s:Article {{article_id: rel.source_article_id}})
MATCH (t:Article {{article_id: rel.target_article_id}})
MERGE (s)-[r:{rtype}]->(t)
SET r += rel.props
"""
    for rtype in RELATION_TYPES
}

DELETE_DOCUMENT_REPEALS = """
MATCH (:Document)-[r:REPEALS]->(:Document) DELETE r
"""

UPSERT_DOCUMENT_REPEALS = """
UNWIND $relations AS rel
MATCH (s:Document {document_id: rel.source})
MATCH (t:Document {document_id: rel.target})
MERGE (s)-[r:REPEALS]->(t)
SET r += rel.props
"""

MARK_REPEALED = """
MATCH (d:Document {document_id: $document_id})
SET d.status = $status, d.repealed_by = $by
WITH d
MATCH (d)-[:CONTAINS]->(a:Article)
SET a.status = $status, a.repealed_by = $by
"""

GET_DOCUMENT = """
MATCH (d:Document {document_id: $document_id})
OPTIONAL MATCH (d)-[r:REPEALS]-(o:Document)
RETURN d {.*} AS document,
       collect(CASE WHEN o IS NULL THEN NULL ELSE {relation_type: type(r),
               direction: CASE WHEN startNode(r) = d THEN 'out' ELSE 'in' END,
               other_document_id: o.document_id, other_title: o.title,
               validation_status: r.validation_status, evidence_text: r.evidence_text,
               evidence_article_id: r.evidence_article_id} END) AS relations
"""

GET_ARTICLE = """
MATCH (a:Article {article_id: $article_id})
OPTIONAL MATCH (d:Document)-[:CONTAINS]->(a)
RETURN a {.*} AS article, d {.*} AS document
"""

# Relations sortantes et entrantes autour des articles de départ (1 saut).
RELATED = """
UNWIND $article_ids AS seed_id
MATCH (seed:Article {article_id: seed_id})-[r]-(other:Article)
WHERE type(r) IN $types
  AND ($include_to_verify OR r.validation_status = 'verified')
RETURN seed_id,
       type(r)                AS relation_type,
       startNode(r).article_id AS source_article_id,
       endNode(r).article_id   AS target_article_id,
       properties(r)          AS rel,
       other {.*}             AS other
ORDER BY seed_id, CASE r.validation_status WHEN 'verified' THEN 0 ELSE 1 END,
         r.confidence DESC, other.article_id
LIMIT $limit
"""

OUTGOING_REFERENCES = """
MATCH (a:Article {article_id: $article_id})-[r]->(t:Article)
WHERE type(r) IN $types
RETURN type(r) AS relation_type, properties(r) AS rel, t {.*} AS target
ORDER BY t.article_id
"""

SUBGRAPH = """
MATCH (a:Article) WHERE a.article_id IN $article_ids
OPTIONAL MATCH (a)-[r]-(b:Article)
WHERE type(r) IN $types
RETURN a.article_id AS a_id, a.article_number AS a_num,
       b.article_id AS b_id, b.article_number AS b_num,
       type(r) AS relation_type, startNode(r).article_id AS source, endNode(r).article_id AS target,
       r.validation_status AS validation_status, r.source_method AS source_method
"""

STATS = """
RETURN COUNT { MATCH (d:Document) } AS documents,
       COUNT { MATCH (a:Article) } AS articles,
       COUNT { MATCH (:Document)-[:CONTAINS]->(:Article) } AS contains,
       COUNT { MATCH (:Article)-[r]->(:Article) } AS relations
"""

RELATION_COUNTS = """
MATCH (:Article)-[r]->(:Article)
RETURN type(r) AS relation_type, r.validation_status AS validation_status, count(*) AS n
ORDER BY relation_type, validation_status
"""
