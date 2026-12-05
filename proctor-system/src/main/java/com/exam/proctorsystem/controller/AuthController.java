package com.exam.proctorsystem.controller;

import com.exam.proctorsystem.dto.AuthRequest;
import com.exam.proctorsystem.dto.AuthResponse;
import com.exam.proctorsystem.entity.User;
import com.exam.proctorsystem.repository.UserRepository;
import com.exam.proctorsystem.security.JwtUtil;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Random;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthController(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody AuthRequest request) {
        String cleanEmail = request.getEmail().trim().toLowerCase();

        // Strict Check: Ek email se do account nahi banenge (chahe Teacher ho ya Student)
        if (userRepository.findByEmail(cleanEmail).isPresent()) {
            return ResponseEntity.badRequest().body("Is email se pehle hi ek account bana hua hai! Please login karein.");
        }

        User user = new User();
        user.setName(request.getName());
        user.setEmail(cleanEmail);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(request.getRole());

        userRepository.save(user);
        String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name());

        return ResponseEntity.ok(new AuthResponse(token, user.getId(), user.getName(), user.getRole()));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody AuthRequest request) {
        String cleanEmail = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(cleanEmail).orElse(null);

        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            return ResponseEntity.status(401).body("Invalid email or password!");
        }

        String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name());
        return ResponseEntity.ok(new AuthResponse(token, user.getId(), user.getName(), user.getRole()));
    }

    // Step 1: Forgot Password -> Generate 6-digit OTP
    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        String email = body.get("email").trim().toLowerCase();
        User user = userRepository.findByEmail(email).orElse(null);

        if (user == null) {
            return ResponseEntity.badRequest().body("Is email se koi account registered nahi hai.");
        }

        String otp = String.format("%06d", new Random().nextInt(999999));
        user.setResetToken(otp);
        user.setResetTokenExpiry(LocalDateTime.now().plusMinutes(15));
        userRepository.save(user);

        // Console mein print hoga aur demo ke liye response mein bhi bhej rahe hain
        System.out.println("PASSWORD RESET OTP FOR " + email + " : " + otp);
        return ResponseEntity.ok(Map.of(
                "message", "OTP generated! (Demo OTP: " + otp + ")",
                "otp", otp
        ));
    }

    // Step 2: Verify OTP & Set New Password
    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        String email = body.get("email").trim().toLowerCase();
        String otp = body.get("otp").trim();
        String newPassword = body.get("newPassword");

        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null || user.getResetToken() == null || !user.getResetToken().equals(otp)) {
            return ResponseEntity.badRequest().body("Invalid OTP!");
        }

        if (user.getResetTokenExpiry().isBefore(LocalDateTime.now())) {
            return ResponseEntity.badRequest().body("OTP expire ho gaya hai, dobara generate karein.");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        user.setResetToken(null);
        user.setResetTokenExpiry(null);
        userRepository.save(user);

        return ResponseEntity.ok("Password successfully reset! Ab aap naye password se login kar sakte hain.");
    }
}