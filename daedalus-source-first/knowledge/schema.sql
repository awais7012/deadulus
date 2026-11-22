-- Engineering knowledge graph (daedalus_knowledge). Records are reused engineering
-- guidance and integration recipes; provenance distinguishes source-backed, authored
-- and experimentally-verified records.

CREATE TABLE IF NOT EXISTS knowledge_nodes (
  id VARCHAR(40) NOT NULL,
  kind VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  source VARCHAR(300) NOT NULL,
  provenance ENUM('source-backed', 'authored', 'experimentally-verified') NOT NULL,
  related JSON NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  FULLTEXT KEY knowledge_fts (title, body)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS knowledge_edges (
  src VARCHAR(40) NOT NULL,
  rel VARCHAR(30) NOT NULL,
  dst VARCHAR(160) NOT NULL,
  PRIMARY KEY (src, rel, dst),
  KEY knowledge_edges_dst (dst)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
