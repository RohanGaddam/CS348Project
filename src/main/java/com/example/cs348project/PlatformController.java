package com.example.cs348project;

import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/platforms")
public class PlatformController {
    private final PlatformRepository platforms;
    public PlatformController(PlatformRepository platforms) { this.platforms = platforms; }
    @GetMapping
    public List<Platform> all() { 
        return platforms.findAll(Sort.by("name")); 
    }
}
