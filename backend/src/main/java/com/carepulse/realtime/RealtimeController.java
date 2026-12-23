package com.carepulse.realtime;

import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class RealtimeController {
    private final SseHub sseHub;

    public RealtimeController(SseHub sseHub) {
        this.sseHub = sseHub;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP", "service", "CarePulse Backend");
    }

    @GetMapping(value = "/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events(Authentication auth) {
        Long userId = auth != null && auth.getPrincipal() instanceof Long id ? id : null;
        return sseHub.subscribe(userId);
    }
}
