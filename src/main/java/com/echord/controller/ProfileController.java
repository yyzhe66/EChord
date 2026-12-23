package com.echord.controller;

import com.echord.service.UserService;
import jakarta.servlet.http.HttpSession;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/music")
public class ProfileController {
    private final UserService users;

    public ProfileController(UserService users) { this.users = users; }

    @PostMapping("/password")
    public ResponseEntity<Void> change(@SessionAttribute int userId, HttpSession session,
            @RequestParam String current, @RequestParam String next, @RequestParam String confirm) {
        if (!users.changePassword(userId, current, next, confirm)) {
            return ResponseEntity.badRequest().build();
        }
        session.invalidate();
        return ResponseEntity.noContent().build();
    }
}
