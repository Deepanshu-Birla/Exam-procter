package com.exam.proctorsystem.dto;

import java.util.Map;

public class SubmissionRequest {
    private Long examId;
    private Map<Long, String> answers;
    private int tabSwitchCount;
    private int audioViolationCount;
    private int cameraOffCount;
    private int multipleFaceCount;
    private String status;

    public SubmissionRequest() {}

    public Long getExamId() { return examId; }
    public void setExamId(Long examId) { this.examId = examId; }

    public Map<Long, String> getAnswers() { return answers; }
    public void setAnswers(Map<Long, String> answers) { this.answers = answers; }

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
}