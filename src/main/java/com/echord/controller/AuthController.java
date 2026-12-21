
package com.echord.controller;

import com.echord.model.User;
import com.echord.service.UserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.io.IOException;
import java.util.UUID;

@Controller
public class AuthController {

    private final UserService userService;

    public AuthController(UserService userService) {
        this.userService = userService;
    }

    // ==================== 禁止页面缓存 ====================

    @org.springframework.web.bind.annotation.ExceptionHandler(org.springframework.dao.DataAccessResourceFailureException.class)
    public String connectionError(HttpServletRequest request, HttpServletResponse response,Model model){
        disableCache(response);
        response.setStatus(503);
        model.addAttribute("error","数据库连接失败，请检查 SQL Server 和 echord_app 的连接密码，然后重新启动易弦。");
        prepareForm(request.getSession(),model);
        return request.getServletPath().endsWith("/register") ? "register" : "login";
    }

    private void disableCache(HttpServletResponse response) {

        response.setHeader(
                "Cache-Control",
                "no-store, no-cache, must-revalidate"
        );

        response.setHeader("Pragma", "no-cache");
        response.setDateHeader("Expires", 0);
    }

    // ==================== 登录状态检查 ====================

    private boolean isLoggedIn(HttpSession session) {

        return session != null
                && session.getAttribute("userId") != null;
    }

    // ==================== 表单安全校验 ====================

    private void prepareForm(HttpSession session, Model model) {

        String token = (String) session.getAttribute("csrfToken");

        if (token == null) {
            token = UUID.randomUUID().toString();
            session.setAttribute("csrfToken", token);
        }

        model.addAttribute("csrfToken", token);
    }

    private boolean verifyToken(HttpSession session, String token) {

        if (session == null) {
            return false;
        }

        String expected =
                (String) session.getAttribute("csrfToken");

        return expected != null && expected.equals(token);
    }

    // ==================== 注册页面 ====================

    @GetMapping("/register")
    public String registerPage(
            HttpSession session,
            HttpServletResponse response,
            Model model) {

        disableCache(response);

        // 已登录用户直接返回首页
        if (isLoggedIn(session)) {
            return "redirect:/home";
        }

        prepareForm(session, model);

        return "register";
    }

    // ==================== 处理注册 ====================

    @PostMapping("/register")
    public String register(
            @RequestParam(defaultValue = "") String username,
            @RequestParam(defaultValue = "") String password,
            @RequestParam(defaultValue = "") String confirmPassword,
            @RequestParam(defaultValue = "") String displayName,
            @RequestParam(defaultValue = "") String email,
            @RequestParam(defaultValue = "") String csrfToken,
            HttpSession session,
            HttpServletResponse response,
            Model model,
            RedirectAttributes redirectAttributes) {

        disableCache(response);

        // 已登录用户不允许重复注册
        if (isLoggedIn(session)) {
            return "redirect:/home";
        }

        // 检查表单安全令牌
        if (!verifyToken(session, csrfToken)) {

            response.setStatus(HttpServletResponse.SC_FORBIDDEN);

            model.addAttribute(
                    "error", "表单已失效，请重新操作"
            );

            prepareForm(session, model);

            return "register";
        }

        try {

            userService.register(
                    username,
                    password,
                    confirmPassword,
                    displayName,
                    email
            );

            redirectAttributes.addFlashAttribute(
                    "success", "注册成功，请登录"
            );

            return "redirect:/login";

        } catch (IllegalArgumentException e) {

            model.addAttribute("error", e.getMessage());
            model.addAttribute("username", username);
            model.addAttribute("displayName", displayName);
            model.addAttribute("email", email);

            prepareForm(session, model);

            return "register";
        }
    }

    // ==================== 登录页面 ====================

    @GetMapping("/login")
    public String loginPage(
            @RequestParam(defaultValue = "false") boolean loggedOut,
            HttpSession session,
            HttpServletResponse response,
            Model model) {

        disableCache(response);

        // 已登录用户直接返回首页
        if (isLoggedIn(session)) {
            return "redirect:/home";
        }

        prepareForm(session, model);

        if (loggedOut) model.addAttribute("success", "已成功退出登录");
        return "login";
    }

    // ==================== 处理登录 ====================

    @PostMapping("/login")
    public String login(
            @RequestParam(defaultValue = "") String username,
            @RequestParam(defaultValue = "") String password,
            @RequestParam(defaultValue = "") String csrfToken,
            HttpServletRequest request,
            HttpServletResponse response,
            Model model) {

        disableCache(response);

        HttpSession session = request.getSession();

        // 已登录用户直接返回首页
        if (isLoggedIn(session)) {
            return "redirect:/home";
        }

        // 检查表单安全令牌
        if (!verifyToken(session, csrfToken)) {

            response.setStatus(HttpServletResponse.SC_FORBIDDEN);

            model.addAttribute(
                    "error", "表单已失效，请重新操作"
            );

            prepareForm(session, model);

            return "login";
        }

        try {

            // 验证用户名和密码
            User user = userService.login(username, password);

            // 销毁旧 Session
            session.invalidate();

            // 创建新的登录 Session
            session = request.getSession(true);

            // 保存用户登录信息
            session.setAttribute("userId", user.getUserId());
            session.setAttribute("credentialVersion", UserService.credentialVersion(user));
            session.setAttribute("username", user.getUsername());
            session.setAttribute("displayName", user.getDisplayName());

            // 生成新的安全令牌
            session.setAttribute(
                    "csrfToken",
                    UUID.randomUUID().toString()
            );
            // 使用 application.properties 中配置的会话有效期。

            return "redirect:/home";

        } catch (IllegalArgumentException e) {

            model.addAttribute("error", e.getMessage());
            model.addAttribute("username", username);

            prepareForm(session, model);

            return "login";
        }
    }

    // ==================== 退出登录 ====================

    @PostMapping("/logout")
    public String logout(
            @RequestParam(defaultValue = "") String csrfToken,
            HttpSession session,
            HttpServletResponse response,
            HttpServletRequest request)
            throws IOException {

        disableCache(response);

        // 未登录用户返回登录页面
        if (!isLoggedIn(session)) {
            return "redirect:/login";
        }

        // 安全令牌失效时拒绝退出请求
        if (!verifyToken(session, csrfToken)) {

            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType("text/plain;charset=UTF-8");

            response.getWriter().write(
                    "表单已失效，请返回首页刷新后重新操作。"
            );

            return null;
        }

        // 销毁会话并删除浏览器中的持久会话 Cookie。
        session.invalidate();
        response.addHeader(HttpHeaders.SET_COOKIE, ResponseCookie.from("JSESSIONID", "")
                .path(request.getContextPath().isEmpty() ? "/" : request.getContextPath())
                .httpOnly(true).secure(request.isSecure()).sameSite("Lax").maxAge(0).build().toString());

        // 用跳转参数传递提示，避免 FlashAttribute 创建新的会话。
        return "redirect:/login?loggedOut=true";
    }
}


