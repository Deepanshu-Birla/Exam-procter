package com.exam.proctorsystem.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
public class Submission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    private User student;

    @ManyToOne
    private Exam exam;

    private int score;
    private int totalQuestions;
    private int tabSwitchCount;
    private int audioViolationCount;
    private int cameraOffCount;
    private int multipleFaceCount;
    private String status;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String answersJson; // Stores both MCQ & Subjective answers

    private LocalDateTime submittedAt;

    public Submission() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }

    public Exam getExam() { return exam; }
    public void setExam(Exam exam) { this.exam = exam; }

    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }

    public int getTotalQuestions() { return totalQuestions; }
    public void setTotalQuestions(int totalQuestions) { this.totalQuestions = totalQuestions; }

    public int getTabSwitchCount() { return tabSwitchCount; }
    public void setTabSwitchCount(int tabSwitchCount) { this.tabSwitchCount = tabSwitchCount; }

    public int getAudioViolationCount() { return audioViolationCount; }
    public void setAudioViolationCount(int audioViolationCount) { this.audioViolationCount = audioViolationCount; }

    public int getCameraOffCount() { return cameraOffCount; }
    public void setCameraOffCount(int cameraOffCount) { this.cameraOffCount = cameraOffCount; }

    public int getMultipleFaceCount() { return multipleFaceCount; }
    public void setMultipleFaceCount(int multipleFaceCount) { this.multipleFaceCount = multipleFaceCount; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getAnswersJson() { return answersJson; }
    public void setAnswersJson(String answersJson) { this.answersJson = answersJson; }

    public LocalDateTime getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(LocalDateTime submittedAt) { this.submittedAt = submittedAt; }
}