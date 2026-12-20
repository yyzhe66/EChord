package com.echord.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
public class DatabaseController {

    private final JdbcTemplate jdbcTemplate;

    public DatabaseController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/api/db-test")
    public String testDatabase() {
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM dbo.songs",
                Integer.class
        );

        return "Database connected successfully! Songs: " + count;
    }

    @GetMapping("/api/songs")
    public List<Map<String, Object>> getSongs() {
        return jdbcTemplate.queryForList(
                "SELECT TOP (10) song_id, title FROM dbo.songs ORDER BY song_id"
        );
    }
}