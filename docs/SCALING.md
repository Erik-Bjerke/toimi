# PostgreSQL Scaling Guide

This document describes the scaling strategy for Toimi's PostgreSQL database. The philosophy is **vertical first** — tune the single node before adding complexity.

## 1. PostgreSQL Tuning

The tuning configuration lives in [`postgresql-tuning.conf`](./postgresql-tuning.conf) and is mounted into the PostgreSQL container via `docker-compose.yml`.

Key parameters (baseline: 1 GB RAM):

| Parameter | Value | Rule |
|---|---|---|
| `shared_buffers` | 256 MB | 25% of RAM |
| `effective_cache_size` | 768 MB | 75% of RAM |
| `work_mem` | 4 MB | Per-sort/hash operation |
| `maintenance_work_mem` | 128 MB | VACUUM, CREATE INDEX |
| `random_page_cost` | 1.1 | SSD-optimized |
| `effective_io_concurrency` | 200 | SSD-optimized |

See the scaling table in `postgresql-tuning.conf` for values at 2/4/8/16/32/64 GB RAM.

### Monitoring

Enable `pg_stat_statements` (already in `shared_preload_libraries`) and query it regularly:

```sql
-- Top 10 slowest queries by total time
SELECT query, calls, total_exec_time, mean_exec_time
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 10;
```

Set `log_min_duration_statement = 500` to log slow queries. Lower the threshold as you establish a baseline.


## 2. Table Partitioning with pg_partman

Large, append-heavy tables are partitioned monthly using `pg_partman` (migration: `009_partitioning.sql`).

| Table | Partition Column | Interval | Retention |
|---|---|---|---|
| `app.service_sessions` | `created_at` | Monthly | 24 months |
| `app.chat_messages` | `created_at` | Monthly | 12 months |
| `events.audit_log` | `created_at` | Monthly | 36 months |

### How it works

- `partman.create_parent()` converts each table into a partitioned parent with automatic child partition creation.
- `pg_cron` runs `partman.run_maintenance_proc()` every hour to create upcoming partitions (3 months ahead) and drop expired ones.
- Queries that include a `WHERE created_at` filter benefit from partition pruning — PostgreSQL only scans the relevant monthly partitions.

### Adding a new partitioned table

```sql
SELECT partman.create_parent(
  p_parent_table := 'schema.table_name',
  p_control      := 'created_at',
  p_interval     := '1 month',
  p_premake      := 3
);

UPDATE partman.part_config
SET retention = '12 months', retention_keep_table = false
WHERE parent_table = 'schema.table_name';
```

No additional `pg_cron` job is needed — the existing hourly `partman.run_maintenance_proc()` handles all configured tables.

## 3. Read Replica Configuration

When vertical scaling is insufficient for read-heavy workloads, add one or more streaming read replicas.

### Setting up streaming replication

1. **On the primary**, enable replication in `postgresql.conf`:

```
wal_level = replica
max_wal_senders = 5
wal_keep_size = '1GB'
```

2. **Create a replication user**:

```sql
CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD 'secure_password';
```

3. **Allow replication connections** in `pg_hba.conf`:

```
host replication replicator replica_ip/32 scram-sha-256
```

4. **On the replica**, use `pg_basebackup` to initialize:

```bash
pg_basebackup -h primary_host -U replicator -D /var/lib/postgresql/data -Fp -Xs -P
```

5. **Create `standby.signal`** in the replica's data directory (PostgreSQL 12+):

```bash
touch /var/lib/postgresql/data/standby.signal
```

6. **Configure the replica** in `postgresql.conf`:

```
primary_conninfo = 'host=primary_host port=5432 user=replicator password=secure_password'
hot_standby = on
```

### Query routing to replicas

Route these read-heavy workloads to replicas:

| Workload | Source | Why |
|---|---|---|
| Reports | `server/services/reportService.js` | Aggregation queries are expensive and don't need real-time data |
| Search | `pg_trgm` fuzzy search, `tsvector` full-text | GIN index scans under load benefit from a dedicated replica |
| Cache reads | `cache.cache_entries` lookups | High-frequency reads that don't need write consistency |

### Adding a read-only connection pool

Add a third pool in `server/db/index.js` that points to the replica via PgBouncer:

```javascript
/**
 * Read replica connection — for reports, search, and cache reads.
 * Routes through PgBouncer pointing at the read replica (port 6434).
 * Falls back to the primary transaction pool if no replica is configured.
 *
 * @type {import('postgres').Sql}
 */
export const sqlReadReplica = postgres({
  host: process.env.PGBOUNCER_REPLICA_HOST || process.env.PGBOUNCER_TX_HOST || 'localhost',
  port: Number(process.env.PGBOUNCER_REPLICA_PORT) || 6434,
  database: process.env.PGBOUNCER_DB || 'db',
  username: process.env.PGBOUNCER_USER || 'user',
  password: process.env.PGBOUNCER_PASSWORD || 'password',
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
})
```

Then use `sqlReadReplica` in report and search query functions:

```javascript
// server/services/reportService.js
import { sqlReadReplica } from '~/server/db/index.js'

export async function getMonthlyRevenue(companyId, month) {
  return sqlReadReplica`
    SELECT ... FROM app.service_sessions
    WHERE company_id = ${companyId} AND ...
  `
}
```


## 4. High Availability: PgBouncer + Patroni

For production HA, use Patroni for automatic failover and PgBouncer for connection routing.

### Architecture

```
App → PgBouncer → Patroni Leader (primary)
                → Patroni Replica (read-only)
```

### Patroni setup

Patroni manages a PostgreSQL cluster with automatic leader election via a distributed consensus store (etcd, Consul, or ZooKeeper).

1. **Install Patroni** on each PostgreSQL node:

```bash
pip install patroni[etcd]
```

2. **Configure `patroni.yml`** on each node:

```yaml
scope: toimi-cluster
name: node1

restapi:
  listen: 0.0.0.0:8008
  connect_address: node1_ip:8008

etcd3:
  hosts: etcd1:2379,etcd2:2379,etcd3:2379

bootstrap:
  dcs:
    ttl: 30
    loop_wait: 10
    retry_timeout: 10
    maximum_lag_on_failover: 1048576
    postgresql:
      use_pg_rewind: true
      parameters:
        wal_level: replica
        max_wal_senders: 5
        max_replication_slots: 5
        hot_standby: 'on'

postgresql:
  listen: 0.0.0.0:5432
  connect_address: node1_ip:5432
  data_dir: /var/lib/postgresql/data
  authentication:
    superuser:
      username: postgres
      password: secure_password
    replication:
      username: replicator
      password: secure_password
```

3. **Start Patroni** on each node:

```bash
patroni /etc/patroni/patroni.yml
```

Patroni automatically handles:
- Leader election on startup
- Automatic failover when the leader becomes unreachable
- Replica promotion with `pg_rewind` for minimal data loss
- Health endpoint at `:8008/health` for load balancer checks

### PgBouncer configuration for HA

PgBouncer routes connections to the current Patroni leader. Use health-check-based routing:

**Option A: HAProxy in front of PgBouncer**

```
[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = md5
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200

[databases]
db = host=haproxy_vip port=5432 dbname=db
```

HAProxy checks Patroni's REST API to route to the leader:

```
backend pg_primary
  option httpchk GET /primary
  http-check expect status 200
  server node1 node1_ip:5432 check port 8008
  server node2 node2_ip:5432 check port 8008
  server node3 node3_ip:5432 check port 8008

backend pg_replica
  option httpchk GET /replica
  http-check expect status 200
  server node1 node1_ip:5432 check port 8008
  server node2 node2_ip:5432 check port 8008
  server node3 node3_ip:5432 check port 8008
```

**Option B: Patroni callback to update PgBouncer**

Patroni can execute a callback script on failover that rewrites PgBouncer's `[databases]` section and sends a `RELOAD` command:

```yaml
# patroni.yml
postgresql:
  callbacks:
    on_start: /usr/local/bin/update_pgbouncer.sh
    on_role_change: /usr/local/bin/update_pgbouncer.sh
```

### Connection string management during failover

- PgBouncer absorbs the failover — application connections see a brief error window (typically 10-30 seconds) while Patroni promotes a replica.
- The application's `postgres.js` pool automatically retries failed connections. Configure `connect_timeout: 10` and handle transient errors gracefully.
- No application code changes are needed for failover — PgBouncer's backend host is updated by HAProxy or the Patroni callback.

### Alternative: pg_auto_failover

For simpler setups (2-3 nodes, no etcd dependency), `pg_auto_failover` is a lighter alternative:

```bash
# On the monitor node
pg_autoctl create monitor --pgdata /var/lib/postgresql/monitor --pgport 5000

# On each PostgreSQL node
pg_autoctl create postgres --pgdata /var/lib/postgresql/data \
  --monitor postgres://autoctl_node@monitor_ip:5000/pg_auto_failover
```

`pg_auto_failover` handles leader election and failover without an external consensus store. PgBouncer configuration is the same — point it at the current primary.

## 5. Monitoring Recommendations

| Tool | Purpose |
|---|---|
| `pg_stat_statements` | Query performance tracking (already enabled in tuning conf) |
| `pgaudit` | DDL/role audit trail (already enabled in tuning conf) |
| `pg_stat_user_tables` | Table bloat, sequential scan frequency, dead tuple count |
| `pg_stat_activity` | Active connections, long-running queries, lock waits |
| `pg_stat_replication` | Replica lag monitoring |
| PgBouncer `SHOW STATS` | Connection pool utilization, query counts |

### Key queries

```sql
-- Replica lag (run on primary)
SELECT client_addr, state, sent_lsn, write_lsn, flush_lsn, replay_lsn,
       pg_wal_lsn_diff(sent_lsn, replay_lsn) AS replay_lag_bytes
FROM pg_stat_replication;

-- Table bloat estimate
SELECT schemaname, relname, n_dead_tup, n_live_tup,
       round(n_dead_tup::numeric / greatest(n_live_tup, 1) * 100, 2) AS dead_pct
FROM pg_stat_user_tables
WHERE n_dead_tup > 1000
ORDER BY n_dead_tup DESC;

-- Long-running queries
SELECT pid, now() - pg_stat_activity.query_start AS duration, query, state
FROM pg_stat_activity
WHERE state != 'idle' AND now() - pg_stat_activity.query_start > interval '30 seconds'
ORDER BY duration DESC;
```

## 6. Scaling Roadmap

| Stage | Trigger | Action |
|---|---|---|
| 1. Tune | First deployment | Apply `postgresql-tuning.conf`, enable `pg_stat_statements` |
| 2. Partition | Tables exceed ~10M rows | Run `009_partitioning.sql` |
| 3. Read replica | Read queries saturate primary CPU | Add streaming replica, route reports/search |
| 4. HA | Production SLA requires uptime | Deploy Patroni + PgBouncer + HAProxy |
| 5. Horizontal shard | Single node can't hold the dataset | Evaluate Citus (not before this point) |
