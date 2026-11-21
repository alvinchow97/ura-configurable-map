-- Separate database for API integration tests (#3, #5+), so test runs never touch dev data.
-- Runs once, when the pgdata volume is first initialised. To rerun it: pnpm db:reset.
CREATE DATABASE configmap_test;
