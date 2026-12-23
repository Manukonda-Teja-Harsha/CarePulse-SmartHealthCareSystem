package com.carepulse.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByLoginIdIgnoreCase(String loginId);
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByPhoneAndRole(String phone, String role);
    List<User> findByRoleOrderByIdAsc(String role);
    long countByRole(String role);
}
