CREATE TABLE IF NOT EXISTS platforms (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS games (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(150) NOT NULL,
    genre VARCHAR(50) NOT NULL,
    platform_id INT NOT NULL,
    status VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs NOT NULL,
    rating INT NULL,
    INDEX idx_games_genre (genre),
    CONSTRAINT fk_games_platform FOREIGN KEY (platform_id) REFERENCES platforms(id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT chk_games_status CHECK (status IN ('Backlog', 'Playing', 'Completed')),
    CONSTRAINT chk_games_rating CHECK (rating IS NULL OR rating BETWEEN 1 AND 10)
) ENGINE=InnoDB;
