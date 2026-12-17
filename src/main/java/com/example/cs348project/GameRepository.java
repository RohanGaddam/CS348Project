package com.example.cs348project;

import java.util.List;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface GameRepository extends JpaRepository<Game, Integer> {
    // Bound parameters protect both the detail and aggregate report queries.
    String FILTER = " FROM Game g WHERE (:platformId IS NULL OR g.platform.id = :platformId)"
            + " AND (:status IS NULL OR g.status = :status)"
            + " AND (:genre IS NULL OR g.genre = :genre)"
            + " AND (:minRating IS NULL OR g.rating >= :minRating)";

    @Query("SELECT g" + FILTER + " ORDER BY g.title, g.id")
    List<Game> report(@Param("platformId") Integer platformId,
                      @Param("status") String status, @Param("minRating") Integer minRating,
                      @Param("genre") String genre);

    @Query("SELECT DISTINCT g.genre FROM Game g ORDER BY g.genre")
    List<String> genres();

    interface Statistics {
        Long getTotalGames();
        Double getAverageRating();
    }

    @Query("SELECT COUNT(g) AS totalGames, AVG(g.rating) AS averageRating" + FILTER)
    Statistics statistics(@Param("platformId") Integer platformId,
                          @Param("status") String status, @Param("minRating") Integer minRating,
                      @Param("genre") String genre);
}

