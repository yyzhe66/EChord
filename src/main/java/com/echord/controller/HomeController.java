package com.echord.controller;

import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.UUID;

@Controller
public class HomeController {

    @GetMapping({"/","/home","/library"})
    public String home(HttpSession session,
                       HttpServletResponse response,
                       Model model) {

        // 禁止缓存登录后的首页
        response.setHeader("Cache-Control", "no-store");

        // 获取当前登录用户信息
        model.addAttribute(
                "username",
                session.getAttribute("username")
        );

        model.addAttribute(
                "displayName",
                session.getAttribute("displayName")
        );

        // 创建或获取 CSRF Token
        String token = (String) session.getAttribute("csrfToken");

        if (token == null) {
            token = UUID.randomUUID().toString();
            session.setAttribute("csrfToken", token);
        }

        model.addAttribute("csrfToken", token);

        model.addAttribute("guest",session.getAttribute("userId")==null);
        return "index";
    }
}
