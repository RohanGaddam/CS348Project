package com.example.cs348project;

import jakarta.validation.constraints.*;

public record GameRequest(
        @NotBlank @Size(max = 150) String title,
        @NotBlank @Size(max = 50) String genre,
        @NotNull @Positive Integer platformId,
        @NotNull @Pattern(regexp = "Backlog|Playing|Completed") String status,
        @Min(1) @Max(10) Integer rating) {}
        

        