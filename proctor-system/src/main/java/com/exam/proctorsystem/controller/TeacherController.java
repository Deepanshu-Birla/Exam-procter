package com.exam.proctorsystem.controller;

import com.exam.proctorsystem.dto.ExamRequest;
import com.exam.proctorsystem.entity.Exam;
import com.exam.proctorsystem.entity.Question;
import com.exam.proctorsystem.entity.Submission;
import com.exam.proctorsystem.entity.User;
import com.exam.proctorsystem.repository.ExamRepository;
import com.exam.proctorsystem.repository.SubmissionRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/teacher")
public class TeacherController {

    private final ExamRepository examRepository;
    private final SubmissionRepository submissionRepository;

    public TeacherController(ExamRepository examRepository, SubmissionRepository submissionRepository) {
        this.examRepository = examRepository;
        this.submissionRepository = submissionRepository;
    }

    private List<Question> mapQuestions(List<ExamRequest.QuestionDTO> dtos, Exam exam) {
        List<Question> questions = new ArrayList<>();
        if (dtos != null) {
            for (ExamRequest.QuestionDTO qDto : dtos) {
                Question q = new Question();
                q.setQuestionType(qDto.getQuestionType() != null ? qDto.getQuestionType() : "MCQ");
                q.setQuestionText(qDto.getQuestionText());
                q.setOptionA(qDto.getOptionA());
                q.setOptionB(qDto.getOptionB());
                q.setOptionC(qDto.getOptionC());
                q.setOptionD(qDto.getOptionD());
                q.setCorrectOption(qDto.getCorrectOption());
                q.setExam(exam);
                questions.add(q);
            }
        }
        return questions;
    }

    @PostMapping("/exams")
    public ResponseEntity<Exam> createExam(@RequestBody ExamRequest request, @AuthenticationPrincipal User teacher) {
        Exam exam = new Exam();
        exam.setTitle(request.getTitle());
        exam.setDescription(request.getDescription());
        exam.setDurationMinutes(request.getDurationMinutes());
        exam.setCreatedBy(teacher);
        exam.setQuestions(mapQuestions(request.getQuestions(), exam));
        return ResponseEntity.ok(examRepository.save(exam));
    }

    @PutMapping("/exams/{examId}")
    public ResponseEntity<Exam> updateExam(@PathVariable Long examId, @RequestBody ExamRequest request) {
        Exam exam = examRepository.findById(examId).orElseThrow();
        exam.setTitle(request.getTitle());
        exam.setDescription(request.getDescription());
        exam.setDurationMinutes(request.getDurationMinutes());

        exam.getQuestions().clear();
        exam.getQuestions().addAll(mapQuestions(request.getQuestions(), exam));

        return ResponseEntity.ok(examRepository.save(exam));
    }

    @DeleteMapping("/exams/{examId}")
    public ResponseEntity<?> deleteExam(@PathVariable Long examId) {
        submissionRepository.deleteByExamId(examId);
        examRepository.deleteById(examId);
        return ResponseEntity.ok("Exam deleted successfully");
    }

    @GetMapping("/exams")
    public ResponseEntity<List<Exam>> getMyExams(@AuthenticationPrincipal User teacher) {
        return ResponseEntity.ok(examRepository.findByCreatedById(teacher.getId()));
    }

    @GetMapping("/exams/{examId}/submissions")
    public ResponseEntity<List<Submission>> getExamSubmissions(@PathVariable Long examId) {
        return ResponseEntity.ok(submissionRepository.findByExamId(examId));
    }

    @PutMapping("/submissions/{subId}/score")
    public ResponseEntity<Submission> updateScore(@PathVariable Long subId, @RequestBody Map<String, Integer> body) {
        Submission sub = submissionRepository.findById(subId).orElseThrow();
        sub.setScore(body.get("score"));
        return ResponseEntity.ok(submissionRepository.save(sub));
    }
}