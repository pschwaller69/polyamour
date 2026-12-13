#!/usr/bin/env bash
# Teste les migrations sur un PostgreSQL local (sans Supabase).
# Usage : PGHOST=/tmp PGPORT=5433 PGUSER=postgres ./supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
P="psql -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists polyamour_test" >/dev/null
$P -c "create database polyamour_test" >/dev/null
$P -d polyamour_test -f tests/00_stub_supabase.sql 2>/dev/null
for f in migrations/*.sql; do $P -d polyamour_test -f "$f"; done
$P -d polyamour_test -f tests/10_scenarios.sql
