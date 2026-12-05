package com.exam.proctorsystem.repository;

import com.exam.proctorsystem.entity.VideoChunk;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface VideoChunkRepository extends JpaRepository<VideoChunk, Long> {
    List<VideoChunk> findByExamIdAndStudentIdOrderByChunkIndexAsc(Long examId, Long studentId);
}