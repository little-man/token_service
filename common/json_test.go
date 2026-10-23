package common

import (
	"strings"
	"testing"
)

type GeneralOpenAIRequest struct {
	Model               string `json:"model,omitempty"`
	MaxCompletionTokens *uint  `json:"max_completion_tokens,omitempty"`
}

func TestUnmarshal_InvalidMaxCompletionTokens(t *testing.T) {
	var req GeneralOpenAIRequest
	body := `{"model":"glm-5.3","max_completion_tokens":"invalid_number"}`
	err := Unmarshal([]byte(body), &req)
	if err == nil {
		t.Fatal("expected unmarshal error for string max_completion_tokens")
	}
	if strings.Contains(err.Error(), "GeneralOpenAIRequest.") {
		t.Fatalf("error must not leak internal struct name: %s", err.Error())
	}
	if !strings.Contains(err.Error(), "max_completion_tokens") {
		t.Fatalf("error should name the offending field: %s", err.Error())
	}
	if !strings.Contains(err.Error(), "uint") {
		t.Fatalf("error should mention the expected type: %s", err.Error())
	}
}

func TestUnmarshal_SyntaxErrorNoStructLeak(t *testing.T) {
	var req GeneralOpenAIRequest
	err := Unmarshal([]byte(`{"model":`), &req)
	if err == nil {
		t.Fatal("expected syntax error")
	}
	if strings.Contains(err.Error(), "GeneralOpenAIRequest") {
		t.Fatalf("syntax error must not leak struct name: %s", err.Error())
	}
	if !strings.Contains(err.Error(), "malformed JSON") {
		t.Fatalf("unexpected error message: %s", err.Error())
	}
}

func TestUnmarshal_MissingIntFieldNoError(t *testing.T) {
	var req GeneralOpenAIRequest
	err := Unmarshal([]byte(`{"model":"glm-5.3"}`), &req)
	if err != nil {
		t.Fatalf("valid body must parse cleanly: %v", err)
	}
	if req.MaxCompletionTokens != nil {
		t.Fatalf("absent max_completion_tokens must stay nil, got %v", *req.MaxCompletionTokens)
	}
}