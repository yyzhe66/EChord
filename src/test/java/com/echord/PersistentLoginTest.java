package com.echord;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.*;

class PersistentLoginTest {
    @TempDir Path directory;
    private final HttpClient client = HttpClient.newHttpClient();

    private ServletWebServerApplicationContext start() {
        return (ServletWebServerApplicationContext) new SpringApplicationBuilder(EChordApplication.class)
            .run("--server.port=0",
                 "--spring.datasource.url=jdbc:h2:mem:persistentLogin;MODE=MSSQLServer;DB_CLOSE_DELAY=-1",
                 "--spring.datasource.driver-class-name=org.h2.Driver",
                 "--spring.datasource.password=test",
                 "--server.servlet.session.store-dir=" + directory);
    }

    private HttpResponse<String> request(int port, String path, String cookie, String form) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (cookie != null) request.header("Cookie", cookie);
        if (form != null) {
            request.header("Content-Type", "application/x-www-form-urlencoded");
            request.POST(HttpRequest.BodyPublishers.ofString(form));
        }
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private String sessionCookie(HttpResponse<String> response) {
        return response.headers().allValues("Set-Cookie").stream()
            .filter(value -> value.startsWith("JSESSIONID=")).findFirst().orElseThrow();
    }

    private String token(HttpResponse<String> response) {
        var match = Pattern.compile("name=\"csrfToken\"[^>]*value=\"([^\"]+)\"").matcher(response.body());
        assertTrue(match.find(), "Expected form CSRF token");
        return match.group(1);
    }

    @Test void keepsLoginAcrossGracefulRestartAndRevokesItOnLogout() throws Exception {
        String loginCookie;
        try (var app = start()) {
            int port = app.getWebServer().getPort();
            var db = app.getBean(JdbcTemplate.class);
            db.execute("CREATE SCHEMA IF NOT EXISTS dbo");
            db.execute("CREATE TABLE dbo.users(user_id int identity,username varchar,password_hash varchar,display_name varchar,email varchar,role varchar,status varchar,created_at timestamp)");
            db.update("INSERT INTO dbo.users(username,password_hash,display_name,role,status,created_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)",
                "listener", app.getBean(PasswordEncoder.class).encode("TestPass123"), "Listener", "USER", "ACTIVE");
            var page = request(port, "/login", null, null);
            String guestCookie = sessionCookie(page).split(";")[0];

            var login = request(port, "/login", guestCookie,
                "username=listener&password=TestPass123&csrfToken=" + token(page));
            assertEquals(302, login.statusCode());
            String cookie = sessionCookie(login);
            assertTrue(cookie.contains("Max-Age=2592000"), "Expected 30 day browser cookie");
            assertTrue(cookie.contains("HttpOnly"));
            assertTrue(cookie.contains("SameSite=Lax"));
            loginCookie = cookie.split(";")[0];
            var tomcat = (org.springframework.boot.web.embedded.tomcat.TomcatWebServer) app.getWebServer();
            var context = (org.apache.catalina.Context) tomcat.getTomcat().getHost().findChildren()[0];
            var session = context.getManager().findSession(loginCookie.substring("JSESSIONID=".length()));
            assertEquals(7 * 24 * 60 * 60, session.getMaxInactiveInterval());
            assertNotEquals(guestCookie, loginCookie);
            assertEquals(200, request(port, "/library", loginCookie, null).statusCode());
            assertEquals(302, request(port, "/library", guestCookie, null).statusCode());
        }

        try (var app = start()) {
            int port = app.getWebServer().getPort();
            var library = request(port, "/library", loginCookie, null);
            assertEquals(200, library.statusCode(), "Authenticated session should survive a graceful restart");
            assertTrue(library.body().contains("Listener"));

            var logout = request(port, "/logout", loginCookie, "csrfToken=" + token(library));
            assertEquals(302, logout.statusCode());
            assertTrue(logout.headers().allValues("Set-Cookie").stream()
                    .anyMatch(value -> value.startsWith("JSESSIONID=") && value.contains("Max-Age=0")));
            assertEquals(302, request(port, "/library", loginCookie, null).statusCode());
        }
    }
}
