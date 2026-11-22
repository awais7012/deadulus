#!/bin/bash
# Provision databases and least-privilege users. Runs once on first container start.
set -euo pipefail

: "${MYSQL_ROOT_PASSWORD:?}"
: "${MYSQL_APP_PASSWORD:?}"
: "${MYSQL_CTL_PASSWORD:?}"

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
CREATE DATABASE IF NOT EXISTS daedalus_app_ref  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS daedalus_app_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS daedalus_knowledge CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS daedalus_registry  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS daedalus_research  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Application user: only the generated-app databases. No access to meta databases.
CREATE USER IF NOT EXISTS 'daedalus_app'@'%' IDENTIFIED BY '${MYSQL_APP_PASSWORD}';
GRANT ALL PRIVILEGES ON \`daedalus\_app\_%\`.* TO 'daedalus_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, INDEX, ALTER, REFERENCES, CREATE TEMPORARY TABLES
  ON \`daedalus\_app\_%\`.* TO 'daedalus_app'@'%';

-- Controller user: the meta databases plus the ability to create per-run app databases.
CREATE USER IF NOT EXISTS 'daedalus_ctl'@'%' IDENTIFIED BY '${MYSQL_CTL_PASSWORD}';
GRANT ALL PRIVILEGES ON daedalus_knowledge.* TO 'daedalus_ctl'@'%';
GRANT ALL PRIVILEGES ON daedalus_registry.*  TO 'daedalus_ctl'@'%';
GRANT ALL PRIVILEGES ON daedalus_research.*  TO 'daedalus_ctl'@'%';
GRANT ALL PRIVILEGES ON \`daedalus\_app\_%\`.* TO 'daedalus_ctl'@'%';

FLUSH PRIVILEGES;
SQL
