
package com.echord.repository;

import com.echord.model.User;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public class UserRepository {

    private final JdbcTemplate jdbcTemplate;

    // 构造方法注入 JdbcTemplate
    public UserRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // 将数据库查询结果转换为 User 对象
    private final RowMapper<User> userRowMapper = (rs, rowNum) -> {
        User user = new User();

        user.setUserId(rs.getInt("user_id"));
        user.setUsername(rs.getString("username"));
        user.setPasswordHash(rs.getString("password_hash"));
        user.setDisplayName(rs.getString("display_name"));
        user.setEmail(rs.getString("email"));
        user.setRole(rs.getString("role"));
        user.setStatus(rs.getString("status"));
        user.setCreatedAt(
                rs.getTimestamp("created_at").toLocalDateTime()
        );

        return user;
    };

    // 根据用户 ID 查询用户
    public Optional<User> findById(Integer userId) {
        String sql = """
                SELECT user_id, username, password_hash,
                       display_name, email, role, status, created_at
                FROM dbo.users
                WHERE user_id = ?
                """;

        return jdbcTemplate.query(sql, userRowMapper, userId)
                .stream()
                .findFirst();
    }

    // 根据用户名查询用户，用于登录
    public Optional<User> findByUsername(String username) {
        String sql = """
                SELECT user_id, username, password_hash,
                       display_name, email, role, status, created_at
                FROM dbo.users
                WHERE username = ?
                """;

        return jdbcTemplate.query(sql, userRowMapper, username)
                .stream()
                .findFirst();
    }

    // 判断用户名是否已经存在
    public boolean existsByUsername(String username) {
        String sql = """
                SELECT COUNT(*)
                FROM dbo.users
                WHERE username = ?
                """;

        Integer count = jdbcTemplate.queryForObject(
                sql, Integer.class, username
        );

        return count != null && count > 0;
    }

    // 判断邮箱是否已经存在
    public boolean existsByEmail(String email) {
        if (email == null || email.isBlank()) {
            return false;
        }

        String sql = """
                SELECT COUNT(*)
                FROM dbo.users
                WHERE email = ?
                """;

        Integer count = jdbcTemplate.queryForObject(
                sql, Integer.class, email
        );

        return count != null && count > 0;
    }

    public int replacePassword(int id, String previous, String next) {
        return jdbcTemplate.update("UPDATE dbo.users SET password_hash=? WHERE user_id=? AND password_hash=? AND status='ACTIVE'", next, id, previous);
    }

    // 注册新用户
    public int save(User user) {
        String sql = """
                INSERT INTO dbo.users
                    (username, password_hash, display_name,
                     email, role, status, created_at)
                VALUES (?, ?, ?, ?, 'USER', 'ACTIVE', CURRENT_TIMESTAMP)
                """;

        return jdbcTemplate.update(
                sql,
                user.getUsername(),
                user.getPasswordHash(),
                user.getDisplayName(),
                user.getEmail()
        );
    }
}

