package com.carepulse.realtime;

import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;

/**
 * Lightweight Server-Sent Events (SSE) hub.
 * Replaces BroadcastChannel across real devices & networks with ~45 lines of Java.
 */
@Component
public class SseHub {
    private final Set<SseEmitter> allEmitters = new CopyOnWriteArraySet<>();
    private final Map<Long, Set<SseEmitter>> userEmitters = new ConcurrentHashMap<>();

    public SseEmitter subscribe(Long userId) {
        SseEmitter emitter = new SseEmitter(0L); // no idle timeout
        allEmitters.add(emitter);
        if (userId != null) {
            userEmitters.computeIfAbsent(userId, k -> new CopyOnWriteArraySet<>()).add(emitter);
        }

        Runnable cleanup = () -> {
            allEmitters.remove(emitter);
            if (userId != null) {
                Set<SseEmitter> list = userEmitters.get(userId);
                if (list != null) list.remove(emitter);
            }
        };
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(e -> cleanup.run());

        try {
            emitter.send(SseEmitter.event().name("connected").data(Map.of("status", "ok")));
        } catch (IOException e) {
            cleanup.run();
        }
        return emitter;
    }

    public void broadcast(String eventName, Object payload) {
        for (SseEmitter emitter : allEmitters) {
            sendSafe(emitter, eventName, payload);
        }
    }

    public void sendToUser(Long userId, String eventName, Object payload) {
        Set<SseEmitter> targets = userEmitters.get(userId);
        if (targets == null) return;
        for (SseEmitter emitter : targets) {
            sendSafe(emitter, eventName, payload);
        }
    }

    private void sendSafe(SseEmitter emitter, String eventName, Object payload) {
        try {
            emitter.send(SseEmitter.event().name(eventName).data(payload));
        } catch (IOException e) {
            allEmitters.remove(emitter);
        }
    }
}
