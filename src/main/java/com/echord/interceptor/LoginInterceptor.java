package com.echord.interceptor;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.time.Duration;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class LoginInterceptor implements HandlerInterceptor {

    private static final long MAX_LOGIN_AGE_MS = Duration.ofDays(30).toMillis();

    private final com.echord.service.UserService users;
    public LoginInterceptor(com.echord.service.UserService users) { this.users = users; }

    @Override
    public boolean preHandle(
            HttpServletRequest request,
            HttpServletResponse response,
            Object handler) throws Exception {

        HttpSession session = request.getSession(false);

        // 检查用户是否已经登录
        if (session != null &&
                session.getAttribute("userId") != null) {
            var user = users.findById((Integer) session.getAttribute("userId"));
            boolean loginExpired = System.currentTimeMillis() - session.getCreationTime() >= MAX_LOGIN_AGE_MS;
            if (!loginExpired && user != null && com.echord.service.UserService.credentialVersion(user).equals(session.getAttribute("credentialVersion")) && "ACTIVE".equals(user.getStatus())) {
                request.setAttribute("admin", "ADMIN".equals(user.getRole()));
                if ("POST".equals(request.getMethod()) && !request.getRequestURI().equals(request.getContextPath()+"/logout") &&
                    (session.getAttribute("csrfToken") == null ||
                     !session.getAttribute("csrfToken").equals(request.getHeader("X-CSRF")))) {
                    response.sendError(403);
                    return false;
                }
                return true;
            }
            session.invalidate();
        }

        if ("GET".equals(request.getMethod()) && request.getRequestURI().equals(request.getContextPath()+"/home")) return true;
        // 未登录，跳转至登录页面
        response.sendRedirect(
                request.getContextPath() + "/login"
        );

        return false;
    }
}


