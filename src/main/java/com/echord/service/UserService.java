
package com.echord.service;

import com.echord.model.User;
import com.echord.repository.UserRepository;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.nio.charset.StandardCharsets;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    // 构造方法注入
    public UserService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // ==================== 用户注册 ====================

    public void register(String username,
                         String password,
                         String confirmPassword,
                         String displayName,
                         String email) {

        username = username == null ? "" : username.trim();
        displayName = displayName == null ? "" : displayName.trim();
        email = email == null ? "" : email.trim();

        // 1. 检查用户名
        if (username.isEmpty()) {
            throw new IllegalArgumentException("用户名不能为空");
        }

        if (username.length() < 3 || username.length() > 50) {
            throw new IllegalArgumentException("用户名长度应为3至50个字符");
        }

        // 2. 检查密码
        if (password == null || password.isBlank()) {
            throw new IllegalArgumentException("密码不能为空");
        }

        if (password.length() < 8) {
            throw new IllegalArgumentException("密码至少需要8个字符");
        }

        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("密码不能超过72字节");
        }

        // 3. 检查两次密码是否一致
        if (!password.equals(confirmPassword)) {
            throw new IllegalArgumentException("两次输入的密码不一致");
        }

        // 4. 检查昵称
        if (displayName.isEmpty()) {
            displayName = username;
        }

        if (displayName.length() > 100) {
            throw new IllegalArgumentException("昵称不能超过100个字符");
        }

        // 5. 检查邮箱
        if (!email.isEmpty()) {
            if (email.length() > 254 ||
                    !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                throw new IllegalArgumentException("邮箱格式不正确");
            }
        }

        // 6. 检查用户名是否重复
        if (userRepository.existsByUsername(username)) {
            throw new IllegalArgumentException("该用户名已被注册");
        }

        // 7. 检查邮箱是否重复
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("该邮箱已被注册");
        }

        // 8. 使用 BCrypt 生成密码哈希
        String passwordHash = passwordEncoder.encode(password);

        // 9. 创建用户对象
        User user = new User();

        user.setUsername(username);
        user.setPasswordHash(passwordHash);
        user.setDisplayName(displayName);
        user.setEmail(email.isEmpty() ? null : email);
        user.setRole("USER");
        user.setStatus("ACTIVE");

        // 10. 保存用户
        try {
            userRepository.save(user);
        } catch (DuplicateKeyException e) {
            throw new IllegalArgumentException(
                    "用户名或邮箱已被使用"
            );
        }
    }

    // ==================== 用户登录 ====================

    public User login(String username, String password) {

        if (username == null || username.isBlank()
                || password == null || password.isBlank()
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("用户名或密码错误");
        }

        // 1. 根据用户名查询用户
        User user = userRepository.findByUsername(username.trim())
                .orElseThrow(() ->
                        new IllegalArgumentException("用户名或密码错误")
                );

        // 2. 验证密码
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("用户名或密码错误");
        }

        // 3. 检查账号状态
        if (!"ACTIVE".equals(user.getStatus())) {
            throw new IllegalArgumentException("该账号已被停用");
        }

        // 4. 返回登录成功的用户
        return user;
    }

    // ==================== 查询用户 ====================

    public static String credentialVersion(User user) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(user.getPasswordHash().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public boolean changePassword(int id, String old, String next, String confirm) {
        if (old.isBlank() || old.getBytes(StandardCharsets.UTF_8).length>72 ||
            next.isBlank() || next.length()<8 || next.getBytes(StandardCharsets.UTF_8).length>72 ||
            !next.equals(confirm) || next.equals(old)) return false;
        String hash = findById(id).getPasswordHash();
        return passwordEncoder.matches(old,hash) &&
            userRepository.replacePassword(id,hash,passwordEncoder.encode(next))==1;
    }

    public User findById(Integer userId) {
        return userRepository.findById(userId)
                .orElseThrow(() ->
                        new IllegalArgumentException("用户不存在")
                );
    }
}
