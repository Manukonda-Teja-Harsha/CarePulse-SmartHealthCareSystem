package com.carepulse.config;

import com.carepulse.auth.User;
import com.carepulse.auth.UserRepository;
import com.carepulse.clinic.DoctorProfile;
import com.carepulse.clinic.DoctorProfileRepository;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Tiny in-memory TTL cache for read-heavy reference data (users map & doctors list).
 * Eliminates N+1 and repeated remote round-trips to TiDB Cloud over TLS.
 * Evicted immediately on any account create/update/toggle mutation.
 */
@Service
public class ReferenceCache {
    private static final long TTL_MS = 60_000L; // 60 seconds

    private final UserRepository users;
    private final DoctorProfileRepository doctorProfiles;

    private volatile Map<Long, User> userMap = Map.of();
    private volatile long usersLoadedAt = 0L;

    private volatile Map<Long, DoctorProfile> doctorProfileMap = Map.of();
    private volatile long profilesLoadedAt = 0L;

    public ReferenceCache(UserRepository users, DoctorProfileRepository doctorProfiles) {
        this.users = users;
        this.doctorProfiles = doctorProfiles;
    }

    public Map<Long, User> getUserMap() {
        long now = System.currentTimeMillis();
        if (now - usersLoadedAt > TTL_MS || userMap.isEmpty()) {
            synchronized (this) {
                if (now - usersLoadedAt > TTL_MS || userMap.isEmpty()) {
                    Map<Long, User> fresh = new LinkedHashMap<>();
                    for (User u : users.findAll()) {
                        fresh.put(u.getId(), u);
                    }
                    userMap = Collections.unmodifiableMap(fresh);
                    usersLoadedAt = System.currentTimeMillis();
                }
            }
        }
        return userMap;
    }

    public List<User> getAllUsers() {
        return new ArrayList<>(getUserMap().values());
    }

    public Map<Long, DoctorProfile> getDoctorProfileMap() {
        long now = System.currentTimeMillis();
        if (now - profilesLoadedAt > TTL_MS || doctorProfileMap.isEmpty()) {
            synchronized (this) {
                if (now - profilesLoadedAt > TTL_MS || doctorProfileMap.isEmpty()) {
                    Map<Long, DoctorProfile> fresh = new HashMap<>();
                    for (DoctorProfile dp : doctorProfiles.findAll()) {
                        fresh.put(dp.getUserId(), dp);
                    }
                    doctorProfileMap = Collections.unmodifiableMap(fresh);
                    profilesLoadedAt = System.currentTimeMillis();
                }
            }
        }
        return doctorProfileMap;
    }

    public void evictAll() {
        usersLoadedAt = 0L;
        profilesLoadedAt = 0L;
    }
}
