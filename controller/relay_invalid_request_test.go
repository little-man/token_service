package controller

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/types"
	"github.com/gin-gonic/gin"
)

func TestRelay_InvalidMaxCompletionTokensReturns400(t *testing.T) {
	gin.SetMode(gin.TestMode)
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	body := `{"model":"glm-5.3","max_completion_tokens":"invalid_number","stream":true,"messages":[{"role":"user","content":"Hello"}],"tool_choice":"auto"}`
	c.Request = httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(body))
	c.Request.Header.Set("Content-Type", "application/json")
	common.SetContextKey(c, common.RequestIdKey, "test-req-id")

	Relay(c, types.RelayFormatOpenAI)

	if w.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d, body=%s", w.Code, w.Body.String())
	}
	var resp struct {
		Error struct {
			Message string `json:"message"`
			Code    any    `json:"code"`
		} `json:"error"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
		t.Fatalf("failed to parse response: %v", err)
	}
	if resp.Error.Code != "invalid_request" {
		t.Fatalf("expected error code invalid_request, got %v", resp.Error.Code)
	}
	if strings.Contains(resp.Error.Message, "GeneralOpenAIRequest") {
		t.Fatalf("error message must not leak internal struct name: %s", resp.Error.Message)
	}
	if !strings.Contains(resp.Error.Message, "max_completion_tokens") {
		t.Fatalf("error message should name the offending field: %s", resp.Error.Message)
	}
}
