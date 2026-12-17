SET @genre_index_exists = (
    SELECT COUNT(*) FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'games'
      AND index_name = 'idx_games_genre'
);
SET @genre_index_sql = IF(@genre_index_exists = 0,
    'CREATE INDEX idx_games_genre ON games (genre)',
    'SELECT ''idx_games_genre already exists'' AS message');
PREPARE genre_index_statement FROM @genre_index_sql;
EXECUTE genre_index_statement;
DEALLOCATE PREPARE genre_index_statement;
