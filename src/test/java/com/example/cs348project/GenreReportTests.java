package com.example.cs348project;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class GenreReportTests {
    @Autowired GameService service;
    @Autowired PlatformRepository platforms;

    @Test
    void distinctDatabaseGenresFilterDetailsAndStatisticsAndRefreshAfterChanges() {
        int platformId = platforms.findAll().getFirst().getId();
        String genre = "Test-" + UUID.randomUUID();
        var first = service.save(null, new GameRequest("Genre test A", genre, platformId, "Completed", 8));
        var second = service.save(null, new GameRequest("Genre test B", genre, platformId, "Backlog", null));
        assertEquals(1L, service.genres().stream().filter(genre::equals).count());

        var report = service.report(null, null, null, genre);
        assertEquals(2, report.totalGames());
        assertEquals(2, report.games().size());
        assertEquals(8.0, report.averageRating());
        var combined = service.report(platformId, "Completed", 8, genre);
        assertEquals(1, combined.totalGames());
        assertEquals(first.getId(), combined.games().getFirst().getId());
        assertEquals(8.0, combined.averageRating());

        service.save(second.getId(), new GameRequest("Genre test B", genre, platformId, "Completed", 10));
        assertEquals(9.0, service.report(null, null, null, genre).averageRating());
        service.delete(first.getId());
        service.delete(second.getId());
        assertFalse(service.genres().contains(genre));
        var empty = service.report(null, null, null, genre);
        assertEquals(0, empty.totalGames());
        assertTrue(empty.games().isEmpty());
        assertNull(empty.averageRating());
    }
}
