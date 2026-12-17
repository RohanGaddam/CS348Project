package com.example.cs348project;

import java.net.URI;
import java.util.List;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/games")
public class GameController {
    private final GameService service;
    public GameController(GameService service) { this.service = service; }
    @GetMapping
    public List<Game> all() { return service.all(); }
    @GetMapping("/genres")
    public List<String> genres() { return service.genres(); }
    @GetMapping("/{id}")
    public Game get(@PathVariable Integer id) { return service.get(id); }
    @PostMapping
    public ResponseEntity<Game> create(@Valid @RequestBody GameRequest request) {
        Game game = service.save(null, request);
        return ResponseEntity.created(URI.create("/api/games/" + game.getId())).body(game);
    }
    @PutMapping("/{id}")
    public Game update(@PathVariable Integer id, @Valid @RequestBody GameRequest request) {
        return service.save(id, request);
    }
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
    @GetMapping("/report")
    public GameService.Report report(@RequestParam(required = false) Integer platformId,
                                    @RequestParam(required = false) String status,
                                    @RequestParam(required = false) Integer minRating,
                                    @RequestParam(required = false) String genre) {
        return service.report(platformId, status, minRating, genre);
    }
}

