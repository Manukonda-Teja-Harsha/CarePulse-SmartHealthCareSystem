package com.carepulse.realtime;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Relays WebRTC signaling messages (READY / OFFER / ANSWER / ICE / BYE) over our existing SSE hub.
 * Enables cross-device online video consultations without needing a WebSocket/STOMP server.
 */
@RestController
@RequestMapping("/api/v1/video")
public class VideoSignalController {
    private final SseHub sseHub;

    public VideoSignalController(SseHub sseHub) {
        this.sseHub = sseHub;
    }

    @PostMapping("/{appointmentId}/signal")
    public Map<String, Object> relaySignal(
            @PathVariable Long appointmentId,
            @RequestBody Map<String, Object> signal,
            Authentication auth
    ) {
        Long senderId = auth.getPrincipal() instanceof Long id ? id : null;
        sseHub.broadcast("WEBRTC_SIGNAL", Map.of(
                "appointmentId", appointmentId,
                "senderId", senderId != null ? senderId : 0L,
                "signal", signal
        ));
        return Map.of("relayed", true);
    }
}
