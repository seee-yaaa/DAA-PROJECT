CREATE DATABASE IF NOT EXISTS clockwork_courier;
USE clockwork_courier;

CREATE TABLE IF NOT EXISTS games (
    game_id VARCHAR(64) PRIMARY KEY,
    map_id VARCHAR(64) NOT NULL,
    difficulty VARCHAR(32) NOT NULL DEFAULT 'normal',
    status ENUM('active', 'finished') NOT NULL DEFAULT 'active',
    current_node INT NOT NULL DEFAULT 0,
    current_time INT NOT NULL DEFAULT 0,
    remaining_time INT NOT NULL,
    remaining_battery INT NOT NULL,
    score INT NOT NULL DEFAULT 0,
    active_request_id INT NULL,
    roads_json JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS delivery_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    request_id INT NOT NULL,
    game_id VARCHAR(64) NOT NULL,
    pickup_node INT NOT NULL DEFAULT -1,
    destination_node INT NOT NULL,
    reward INT NOT NULL,
    deadline INT NOT NULL,
    service_time INT NOT NULL,
    estimated_energy INT NOT NULL,
    status ENUM('pending', 'accepted', 'completed', 'expired', 'rejected') NOT NULL DEFAULT 'pending',
    UNIQUE KEY uniq_game_request (game_id, request_id),
    CONSTRAINT fk_delivery_game FOREIGN KEY (game_id) REFERENCES games(game_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS game_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    game_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    payload_json JSON NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_event_game FOREIGN KEY (game_id) REFERENCES games(game_id) ON DELETE CASCADE
);
