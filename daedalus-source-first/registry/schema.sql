-- Component registry (daedalus_registry). Source lives in Git; MySQL stores searchable
-- metadata and the capability graph. Hashes are computed from disk at seed time.

CREATE TABLE IF NOT EXISTS components (
  id VARCHAR(80) NOT NULL,
  version VARCHAR(20) NOT NULL,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(60) NOT NULL,
  summary VARCHAR(500) NOT NULL,
  status ENUM('verified', 'pending-verification', 'rejected') NOT NULL DEFAULT 'pending-verification',
  license VARCHAR(200) NOT NULL,
  attribution VARCHAR(300) NOT NULL,
  source_app VARCHAR(200) NOT NULL,
  source_path VARCHAR(300) NOT NULL,
  source_sha256 CHAR(64) NOT NULL,
  canonical_path VARCHAR(300) NOT NULL,
  canonical_sha256 CHAR(64) NOT NULL,
  design JSON NOT NULL,
  suitable_for JSON NOT NULL,
  unsuitable_for JSON NOT NULL,
  limitations JSON NOT NULL,
  verification JSON NOT NULL,
  screenshots JSON NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  FULLTEXT KEY components_fts (name, summary, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS component_files (
  component_id VARCHAR(80) NOT NULL,
  rel_path VARCHAR(300) NOT NULL,
  role ENUM('source', 'canonical') NOT NULL,
  sha256 CHAR(64) NOT NULL,
  PRIMARY KEY (component_id, rel_path, role),
  CONSTRAINT component_files_fk FOREIGN KEY (component_id) REFERENCES components (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS component_props (
  component_id VARCHAR(80) NOT NULL,
  prop VARCHAR(80) NOT NULL,
  type VARCHAR(160) NOT NULL,
  required TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (component_id, prop),
  CONSTRAINT component_props_fk FOREIGN KEY (component_id) REFERENCES components (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS component_events (
  component_id VARCHAR(80) NOT NULL,
  event VARCHAR(80) NOT NULL,
  payload VARCHAR(200) NOT NULL,
  PRIMARY KEY (component_id, event),
  CONSTRAINT component_events_fk FOREIGN KEY (component_id) REFERENCES components (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS graph_edges (
  src VARCHAR(120) NOT NULL,
  rel VARCHAR(30) NOT NULL,
  dst VARCHAR(160) NOT NULL,
  PRIMARY KEY (src, rel, dst),
  KEY graph_edges_dst (dst),
  KEY graph_edges_rel (rel)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS component_tokens (
  component_id VARCHAR(80) NOT NULL,
  token VARCHAR(80) NOT NULL,
  PRIMARY KEY (component_id, token),
  CONSTRAINT component_tokens_fk FOREIGN KEY (component_id) REFERENCES components (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
