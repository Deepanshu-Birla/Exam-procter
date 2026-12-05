package com.exam.proctorsystem.controller;

import com.exam.proctorsystem.entity.User;
import com.exam.proctorsystem.entity.VideoChunk;
import com.exam.proctorsystem.repository.VideoChunkRepository;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.*;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/videos")
public class VideoController {

    private final VideoChunkRepository videoChunkRepository;
    private final Path uploadDir = Paths.get("uploads/videos");

    public VideoController(VideoChunkRepository videoChunkRepository) {
        this.videoChunkRepository = videoChunkRepository;
        try {
            Files.createDirectories(uploadDir);
        } catch (Exception ignored) {}
    }

    // Student uploads 5-min video chunk
    @PostMapping("/upload")
    public ResponseEntity<?> uploadChunk(
            @RequestParam("file") MultipartFile file,
            @RequestParam("examId") Long examId,
            @RequestParam("chunkIndex") int chunkIndex,
            @AuthenticationPrincipal User student) {
        try {
            String fileName = "exam_" + examId + "_student_" + student.getId() + "_part_" + chunkIndex + "_" + System.currentTimeMillis() + ".webm";
            Path targetPath = uploadDir.resolve(fileName);
            Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

            VideoChunk chunk = new VideoChunk();
            chunk.setExamId(examId);
            chunk.setStudentId(student.getId());
            chunk.setChunkIndex(chunkIndex);
            chunk.setFileName(fileName);
            chunk.setUploadedAt(LocalDateTime.now());
            videoChunkRepository.save(chunk);

            return ResponseEntity.ok("Chunk " + chunkIndex + " saved");
        } catch (Exception e) {
            return ResponseEntity.status(500).body("Failed to save video chunk: " + e.getMessage());
        }
    }

    // Teacher fetches all 5-min chunks for a student's exam
    @GetMapping("/exam/{examId}/student/{studentId}")
    public ResponseEntity<List<VideoChunk>> getChunks(@PathVariable Long examId, @PathVariable Long studentId) {
        return ResponseEntity.ok(videoChunkRepository.findByExamIdAndStudentIdOrderByChunkIndexAsc(examId, studentId));
    }

    // Stream video file directly to HTML5 <video> player
    @GetMapping("/stream/{fileName}")
    public ResponseEntity<Resource> streamVideo(@PathVariable String fileName) {
        try {
            Path filePath = uploadDir.resolve(fileName).normalize();
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists()) return ResponseEntity.notFound().build();

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType("video/webm"))
                    .body(resource);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }
}