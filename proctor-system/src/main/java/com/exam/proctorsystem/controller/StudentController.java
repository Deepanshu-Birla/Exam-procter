package com.exam.proctorsystem.controller;

import com.exam.proctorsystem.dto.SubmissionRequest;
import com.exam.proctorsystem.entity.Exam;
import com.exam.proctorsystem.entity.Question;
import com.exam.proctorsystem.entity.Submission;
import com.exam.proctorsystem.entity.User;
import com.exam.proctorsystem.repository.ExamRepository;
import com.exam.proctorsystem.repository.SubmissionRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/student")
public class StudentController {

    private final ExamRepository examRepository;
    private final SubmissionRepository submissionRepository;

    public StudentController(ExamRepository examRepository, SubmissionRepository submissionRepository) {
        this.examRepository = examRepository;
        this.submissionRepository = submissionRepository;
    }

    @GetMapping("/exams")
    public ResponseEntity<List<Exam>> getAllExams() {
        List<Exam> exams = examRepository.findAll();
        exams.forEach(exam -> exam.getQuestions().forEach(q -> q.setCorrectOption(null)));
        return ResponseEntity.ok(exams);
    }

    @GetMapping("/exams/{examId}")
    public ResponseEntity<?> getExamById(@PathVariable Long examId, @AuthenticationPrincipal User student) {
        if (submissionRepository.existsByStudentIdAndExamId(student.getId(), examId)) {
            return ResponseEntity.status(403).body("You have already attempted this exam!");
        }

        Exam exam = examRepository.findById(examId).orElseThrow();
        exam.getQuestions().forEach(q -> q.setCorrectOption(null));
        return ResponseEntity.ok(exam);
    }

    @PostMapping("/submit")
    public ResponseEntity<?> submitExam(@RequestBody SubmissionRequest request, @AuthenticationPrincipal User student) {
        if (submissionRepository.existsByStudentIdAndExamId(student.getId(), request.getExamId())) {
            return ResponseEntity.status(403).body("Exam already submitted!");
        }

        Exam exam = examRepository.findById(request.getExamId()).orElseThrow();

        int score = 0;
        for (Question q : exam.getQuestions()) {
            if ("MCQ".equalsIgnoreCase(q.getQuestionType())) {
                String selected = request.getAnswers() != null ? request.getAnswers().get(q.getId()) : null;
                if (q.getCorrectOption() != null && q.getCorrectOption().equalsIgnoreCase(selected)) {
                    score++;
                }
            }
        }

        String savedAnswersJson = convertMapToJson(request.getAnswers());

        Submission submission = new Submission();
        submission.setStudent(student);
        submission.setExam(exam);
        submission.setScore(score);
        submission.setTotalQuestions(exam.getQuestions().size());
        submission.setTabSwitchCount(request.getTabSwitchCount());
        submission.setAudioViolationCount(request.getAudioViolationCount());
        submission.setCameraOffCount(request.getCameraOffCount());
        submission.setMultipleFaceCount(request.getMultipleFaceCount());
        submission.setStatus(request.getStatus() != null ? request.getStatus() : "COMPLETED");
        submission.setAnswersJson(savedAnswersJson);
        submission.setSubmittedAt(LocalDateTime.now());

        return ResponseEntity.ok(submissionRepository.save(submission));
    }

    @GetMapping("/submissions")
    public ResponseEntity<List<Submission>> getMySubmissions(@AuthenticationPrincipal User student) {
        return ResponseEntity.ok(submissionRepository.findByStudentId(student.getId()));
    }

    // Pure Java JSON serializer (Zero external Jackson dependency issues)
    private String convertMapToJson(Map<Long, String> map) {
        if (map == null || map.isEmpty()) return "{}";
        String entries = map.entrySet().stream()
                .map(e -> {
                    String safeVal = e.getValue() == null ? "" : e.getValue()
                            .replace("\\", "\\\\")
                            .replace("\"", "\\\"")
                            .replace("\n", "\\n")
                            .replace("\r", "");
                    return "\"" + e.getKey() + "\":\"" + safeVal + "\"";
                })
                .collect(Collectors.joining(","));
        return "{" + entries + "}";
    }
}