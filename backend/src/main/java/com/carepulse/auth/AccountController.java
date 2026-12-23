package com.carepulse.auth;

import com.carepulse.clinic.DoctorProfile;
import com.carepulse.clinic.DoctorProfileRepository;
import com.carepulse.clinic.PatientProfile;
import com.carepulse.clinic.PatientProfileRepository;
import com.carepulse.config.ReferenceCache;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/accounts")
public class AccountController {
    private final UserRepository users;
    private final DoctorProfileRepository doctorProfiles;
    private final PatientProfileRepository patientProfiles;
    private final PasswordEncoder encoder;
    private final ReferenceCache cache;

    public AccountController(
            UserRepository users,
            DoctorProfileRepository doctorProfiles,
            PatientProfileRepository patientProfiles,
            PasswordEncoder encoder,
            ReferenceCache cache
    ) {
        this.users = users;
        this.doctorProfiles = doctorProfiles;
        this.patientProfiles = patientProfiles;
        this.encoder = encoder;
        this.cache = cache;
    }

    public record CreateAccountRequest(
            @NotBlank String role, // PATIENT | DOCTOR | RECEPTIONIST
            @NotBlank String name,
            @NotBlank String phone,
            String email,
            String department,
            String specialty,
            String room,
            String gender,
            String dob,
            String bloodGroup,
            String address
    ) {}

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST','DOCTOR')")
    public List<AuthController.PublicUser> list(@RequestParam(required = false) String role) {
        List<User> all = cache.getAllUsers();
        if (role != null && !role.isBlank()) {
            String target = role.toUpperCase();
            all = all.stream().filter(u -> target.equals(u.getRole())).toList();
        }
        return all.stream().map(AuthController.PublicUser::from).toList();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','RECEPTIONIST')")
    @Transactional
    public Map<String, Object> create(@Valid @RequestBody CreateAccountRequest req) {
        String role = req.role().toUpperCase();
        String digits = req.phone().replaceAll("\\D", "");
        if (digits.length() < 10) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid 10-digit mobile number.");
        }

        long nextSeq = users.countByRole(role) + 1;
        String loginId = switch (role) {
            case "PATIENT" -> String.format("UHID%06d", nextSeq);
            case "DOCTOR" -> String.format("DOC%03d", nextSeq);
            case "RECEPTIONIST" -> String.format("REC%03d", nextSeq);
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported role: " + role);
        };
        while (users.findByLoginIdIgnoreCase(loginId).isPresent()) {
            nextSeq++;
            loginId = switch (role) {
                case "PATIENT" -> String.format("UHID%06d", nextSeq);
                case "DOCTOR" -> String.format("DOC%03d", nextSeq);
                default -> String.format("REC%03d", nextSeq);
            };
        }

        String tempPassword = role.equals("PATIENT") ? digits : (role.equals("DOCTOR") ? "doctor123" : "rec123");

        User u = new User();
        u.setLoginId(loginId);
        u.setName(req.name().trim());
        u.setPhone(digits);
        u.setEmail(req.email());
        u.setRole(role);
        u.setPasswordHash(encoder.encode(tempPassword));
        u.setMustChangePassword(role.equals("PATIENT"));
        u.setActive(true);
        u = users.save(u);

        if (role.equals("DOCTOR")) {
            DoctorProfile dp = new DoctorProfile();
            dp.setUserId(u.getId());
            dp.setDepartment(req.department() != null ? req.department() : "General Medicine");
            dp.setSpecialty(req.specialty() != null ? req.specialty() : dp.getDepartment() + " Specialist");
            dp.setRoom(req.room() != null ? req.room() : "OPD Room");
            dp.setGender(req.gender() != null ? req.gender().toLowerCase() : "male");
            dp.setOfflineHours("09:00 AM – 01:00 PM");
            dp.setOnlineHours("02:00 PM – 05:30 PM");
            dp.setOfflineSlots("[\"09:00 AM\",\"09:30 AM\",\"10:00 AM\",\"10:30 AM\",\"11:00 AM\",\"11:30 AM\"]");
            dp.setOnlineSlots("[\"02:00 PM\",\"02:30 PM\",\"03:00 PM\",\"03:30 PM\",\"04:00 PM\",\"04:30 PM\"]");
            doctorProfiles.save(dp);
        } else if (role.equals("PATIENT")) {
            PatientProfile pp = new PatientProfile();
            pp.setUserId(u.getId());
            pp.setDob(req.dob());
            pp.setBloodGroup(req.bloodGroup());
            pp.setGender(req.gender());
            pp.setAddress(req.address());
            patientProfiles.save(pp);
        }

        cache.evictAll();
        return Map.of("user", AuthController.PublicUser.from(u), "tempPassword", tempPassword);
    }

    @PatchMapping("/{id}/toggle")
    @PreAuthorize("hasRole('ADMIN')")
    public AuthController.PublicUser toggle(@PathVariable Long id) {
        User u = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found."));
        if ("ADMIN".equals(u.getRole())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Primary admin account cannot be deactivated.");
        }
        u.setActive(!u.isActive());
        User saved = users.save(u);
        cache.evictAll();
        return AuthController.PublicUser.from(saved);
    }

    @PostMapping("/{id}/reset-password")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> resetPassword(@PathVariable Long id) {
        User u = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found."));
        String temp = "PATIENT".equals(u.getRole()) && u.getPhone() != null ? u.getPhone() : "CarePulse@123";
        u.setPasswordHash(encoder.encode(temp));
        u.setMustChangePassword(true);
        users.save(u);
        return Map.of("loginId", u.getLoginId(), "tempPassword", temp);
    }
}
