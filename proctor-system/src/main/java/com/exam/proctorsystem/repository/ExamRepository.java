package com.exam.proctorsystem.repository;

import com.exam.proctorsystem.entity.Exam;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExamRepository extends JpaRepository<Exam, Long> {
    List<Exam> findByCreatedById(Long teacherId);
}