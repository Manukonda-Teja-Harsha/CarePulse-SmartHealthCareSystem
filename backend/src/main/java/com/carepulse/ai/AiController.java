package com.carepulse.ai;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {
    private final AiService aiService;

    public AiController(AiService aiService) {
        this.aiService = aiService;
    }

    public record AiRequest(String mode, String language, @NotBlank String message) {}

    @PostMapping("/assistant")
    public Map<String, Object> assist(@Valid @RequestBody AiRequest req, Authentication auth) {
        Long userId = (auth != null && auth.getPrincipal() instanceof Long id) ? id : null;
        String role = (auth != null && !auth.getAuthorities().isEmpty())
                ? auth.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "")
                : "PUBLIC";

        String reply = aiService.ask(req.mode(), req.language(), req.message(), userId, role);
        return Map.of(
                "reply", reply,
                "mode", req.mode() != null ? req.mode() : "CHAT",
                "language", req.language() != null ? req.language() : "en",
                "role", role.toLowerCase()
        );
    }
}
