package com.carepulse.auth;

import com.carepulse.config.JwtUtil;
import com.carepulse.config.ReferenceCache;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtUtil jwtUtil;
    private final ReferenceCache cache;

    public AuthController(UserRepository users, PasswordEncoder encoder, JwtUtil jwtUtil, ReferenceCache cache) {
        this.users = users;
        this.encoder = encoder;
        this.jwtUtil = jwtUtil;
        this.cache = cache;
    }

    public record LoginRequest(String identifier, String email, @NotBlank String password) {}
    public record ChangePasswordRequest(String currentPassword, @NotBlank @Size(min = 6) String newPassword) {}
    public record PublicUser(Long id, String loginId, String name, String email, String phone, String role,
                             boolean mustChangePassword, String preferredLanguage, boolean active) {
        static PublicUser from(User u) {
            return new PublicUser(u.getId(), u.getLoginId(), u.getName(), u.getEmail(), u.getPhone(),
                    u.getRole().toLowerCase(), u.isMustChangePassword(), u.getPreferredLanguage(), u.isActive());
        }
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest req) {
        String raw = req.identifier() != null && !req.identifier().isBlank() ? req.identifier().trim()
                : (req.email() != null ? req.email().trim() : "");
        if (raw.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Login ID or phone is required.");

        String digits = raw.replaceAll("\\D", "");
        User user = users.findByLoginIdIgnoreCase(raw)
                .or(() -> users.findByEmailIgnoreCase(raw))
                .or(() -> digits.length() >= 10 ? users.findByPhoneAndRole(digits, "PATIENT") : java.util.Optional.empty())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account ID not found."));

        if (!user.isActive()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This account has been deactivated by Administration.");
        }
        if (!encoder.matches(req.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Incorrect password. Please try again.");
        }

        String token = jwtUtil.generateToken(user.getId(), user.getLoginId(), user.getRole());
        return Map.of("token", token, "user", PublicUser.from(user));
    }

    @GetMapping("/me")
    public PublicUser me(Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        User user = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        return PublicUser.from(user);
    }

    @PostMapping("/change-password")
    public PublicUser changePassword(@Valid @RequestBody ChangePasswordRequest req, Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        User user = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));

        if (!user.isMustChangePassword() && (req.currentPassword() == null || !encoder.matches(req.currentPassword(), user.getPasswordHash()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        }

        user.setPasswordHash(encoder.encode(req.newPassword()));
        user.setMustChangePassword(false);
        users.save(user);
        return PublicUser.from(user);
    }

    @PutMapping("/me")
    public PublicUser updateProfile(@RequestBody Map<String, String> body, Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        User user = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        if (body.get("name") != null && !body.get("name").isBlank()) user.setName(body.get("name").trim());
        if (body.get("phone") != null && !body.get("phone").isBlank()) user.setPhone(body.get("phone").trim());
        if (body.get("email") != null && !body.get("email").isBlank()) user.setEmail(body.get("email").trim());
        if (body.get("preferredLanguage") != null && !body.get("preferredLanguage").isBlank()) {
            user.setPreferredLanguage(body.get("preferredLanguage").trim());
        }
        User saved = users.save(user);
        cache.evictAll();
        return PublicUser.from(saved);
    }
}
