package com.example.cs348project;

import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class GameService {
    private final GameRepository games;
    private final PlatformRepository platforms;
    public GameService(GameRepository games, PlatformRepository platforms) {
        this.games = games;
        this.platforms = platforms;
    }
    public List<Game> all() { return games.findAll(Sort.by("title", "id")); }
    public List<String> genres() { return games.genres(); }
    public Game get(Integer id) {
        return games.findById(id).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Game not found: " + id));
    }
    private Platform platform(Integer id) {
        return platforms.findById(id).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Platform does not exist: " + id));
    }
    @Transactional
    public Game save(Integer id, GameRequest request) {
        Game game = id == null ? new Game() : get(id);
        game.setTitle(request.title().strip());
        game.setGenre(request.genre().strip());
        game.setPlatform(platform(request.platformId()));
        game.setStatus(request.status());
        game.setRating(request.rating());
        return games.save(game);
    }
    @Transactional
    public void delete(Integer id) { games.delete(get(id)); }

    public record Report(List<Game> games, long totalGames, Double averageRating) {}

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Report report(Integer platformId, String status, Integer minRating, String genre) {
        if (platformId != null) platform(platformId);
        if (status != null && !Set.of("Backlog", "Playing", "Completed").contains(status))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status");
        if (minRating != null && (minRating < 1 || minRating > 10))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum rating must be 1–10");
        if (genre != null) {
            genre = genre.strip();
            if (genre.isEmpty()) genre = null;
            else if (genre.length() > 50)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Genre must be at most 50 characters");
        }
        var matches = games.report(platformId, status, minRating, genre);
        var stats = games.statistics(platformId, status, minRating, genre);
        return new Report(matches, stats.getTotalGames(), stats.getAverageRating());
    }
}

