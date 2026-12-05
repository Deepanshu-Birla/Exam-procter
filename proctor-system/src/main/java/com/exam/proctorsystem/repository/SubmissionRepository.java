package com.exam.proctorsystem.repository;

import com.exam.proctorsystem.entity.Submission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

public interface SubmissionRepository extends JpaRepository<Submission, Long> {
    List<Submission> findByExamId(Long examId);
    List<Submission> findByStudentId(Long studentId);
    boolean existsByStudentIdAndExamId(Long studentId, Long examId);

    @Transactional
    void deleteByExamId(Long examId);
}