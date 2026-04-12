# Custom PostgreSQL 18 image with required extensions.
# Extensions not yet packaged for PG18 in Alpine are compiled from source.
#
# Included: pg_cron, pgaudit, pg_partman, pgjwt, pgmq
# Already in base image: pg_stat_statements, pg_trgm, pgcrypto, uuid-ossp

FROM postgres:18-alpine AS builder

RUN apk add --no-cache \
    build-base \
    clang19 \
    curl \
    git \
    icu-dev \
    krb5-dev \
    llvm19-dev \
    lz4-dev \
    openssl-dev \
    zstd-dev

# pg_cron — v1.6.6+ required for PG18 (PortalRun API change)
ARG PG_CRON_VERSION=1.6.7
RUN curl -fsSL "https://github.com/citusdata/pg_cron/archive/refs/tags/v${PG_CRON_VERSION}.tar.gz" \
    | tar xz -C /tmp \
    && cd /tmp/pg_cron-${PG_CRON_VERSION} \
    && make && make install

# pgaudit — version tracks PG major (18.0 for PG18)
ARG PGAUDIT_VERSION=18.0
RUN curl -fsSL "https://github.com/pgaudit/pgaudit/archive/refs/tags/${PGAUDIT_VERSION}.tar.gz" \
    | tar xz -C /tmp \
    && cd /tmp/pgaudit-${PGAUDIT_VERSION} \
    && make USE_PGXS=1 && make USE_PGXS=1 install

# pg_partman — v5.3.1+ has explicit PG18 support
ARG PG_PARTMAN_VERSION=5.4.3
RUN curl -fsSL "https://github.com/pgpartman/pg_partman/archive/refs/tags/v${PG_PARTMAN_VERSION}.tar.gz" \
    | tar xz -C /tmp \
    && cd /tmp/pg_partman-${PG_PARTMAN_VERSION} \
    && make && make install

# pgjwt — pure SQL extension (no .so), just control + sql files
RUN git clone --depth 1 https://github.com/michelp/pgjwt.git /tmp/pgjwt \
    && cd /tmp/pgjwt && make install

# pgmq — SQS-style message queue
ARG PGMQ_VERSION=1.5.0
RUN curl -fsSL "https://github.com/tembo-io/pgmq/archive/refs/tags/v${PGMQ_VERSION}.tar.gz" \
    | tar xz -C /tmp \
    && cd /tmp/pgmq-${PGMQ_VERSION}/pgmq-extension \
    && make && make install

# ── Final image ──────────────────────────────────────────────────────────────

FROM postgres:18-alpine

# Copy compiled extensions from builder
COPY --from=builder /usr/local/lib/postgresql/ /usr/local/lib/postgresql/
COPY --from=builder /usr/local/share/postgresql/extension/ /usr/local/share/postgresql/extension/
