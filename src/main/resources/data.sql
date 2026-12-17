SET @seed_tracker = (SELECT COUNT(*) = 0 FROM platforms) AND (SELECT COUNT(*) = 0 FROM games);
INSERT INTO platforms (name)
SELECT name FROM (
    SELECT 'PC' AS name UNION ALL SELECT 'PlayStation 5'
    UNION ALL SELECT 'Xbox Series X' UNION ALL SELECT 'Nintendo Switch'
) AS seed WHERE @seed_tracker;
INSERT INTO games (title, genre, platform_id, status, rating)
SELECT s.title, s.genre, p.id, s.status, s.rating
FROM (
    SELECT 'Hollow Knight' AS title, 'Metroidvania' AS genre, 'PC' AS platform, 'Playing' AS status, NULL AS rating
    UNION ALL SELECT 'Balatro', 'Roguelike', 'PC', 'Completed', 10
    UNION ALL SELECT 'Portal 2', 'Puzzle', 'PC', 'Completed', 9
    UNION ALL SELECT 'Elden Ring', 'RPG', 'PlayStation 5', 'Backlog', NULL
    UNION ALL SELECT 'Hades', 'Roguelike', 'Nintendo Switch', 'Completed', 9
) AS s JOIN platforms p ON p.name = s.platform WHERE @seed_tracker;
