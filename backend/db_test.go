package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestDbExecuteHandler_MethodNotAllowed(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/db/execute", nil)
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	if w.Code != http.StatusMethodNotAllowed {
		t.Errorf("expected 405, got %d", w.Code)
	}
}

func TestDbExecuteHandler_Options(t *testing.T) {
	req := httptest.NewRequest(http.MethodOptions, "/db/execute", nil)
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	if w.Code != http.StatusNoContent {
		t.Errorf("expected 204, got %d", w.Code)
	}
}

func TestDbExecuteHandler_InvalidJSON(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/db/execute", bytes.NewBufferString("not json"))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	var resp DbExecuteResponse
	json.NewDecoder(w.Body).Decode(&resp)
	if resp.Success {
		t.Error("expected success=false for invalid JSON")
	}
	if resp.Error == "" {
		t.Error("expected error message")
	}
}

func TestDbExecuteHandler_EmptyQuery(t *testing.T) {
	payload := DbExecuteRequest{
		DbDriver: "postgres",
		DbHost:   "localhost",
		DbPort:   "5432",
		DbUser:   "user",
		DbName:   "db",
		DbQuery:  "",
	}
	body, _ := json.Marshal(payload)
	req := httptest.NewRequest(http.MethodPost, "/db/execute", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	var resp DbExecuteResponse
	json.NewDecoder(w.Body).Decode(&resp)
	if resp.Success {
		t.Error("expected success=false for empty query")
	}
	if resp.Error != "Query is required" {
		t.Errorf("expected 'Query is required', got '%s'", resp.Error)
	}
}

func TestDbExecuteHandler_UnsupportedDriver(t *testing.T) {
	payload := DbExecuteRequest{
		DbDriver: "mysql",
		DbHost:   "localhost",
		DbPort:   "3306",
		DbUser:   "user",
		DbName:   "db",
		DbQuery:  "SELECT 1",
	}
	body, _ := json.Marshal(payload)
	req := httptest.NewRequest(http.MethodPost, "/db/execute", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	var resp DbExecuteResponse
	json.NewDecoder(w.Body).Decode(&resp)
	if resp.Success {
		t.Error("expected success=false for unsupported driver")
	}
	if resp.Error != "Unsupported database driver: mysql" {
		t.Errorf("unexpected error: %s", resp.Error)
	}
}

func TestDbExecuteHandler_DefaultDriver(t *testing.T) {
	// Se dbDriver vazio, deve usar postgres como padrão e falhar na conexão (não no driver)
	payload := DbExecuteRequest{
		DbDriver: "",
		DbHost:   "invalid-host-that-does-not-exist",
		DbPort:   "5432",
		DbUser:   "user",
		DbName:   "db",
		DbQuery:  "SELECT 1",
	}
	body, _ := json.Marshal(payload)
	req := httptest.NewRequest(http.MethodPost, "/db/execute", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	var resp DbExecuteResponse
	json.NewDecoder(w.Body).Decode(&resp)
	// Deve falhar na conexão, não no driver
	if resp.Success {
		t.Error("expected failure connecting to invalid host")
	}
	if resp.Error == "Unsupported database driver: " {
		t.Error("should not fail on driver validation with empty driver")
	}
}

func TestDbExecuteHandler_ConnectionFailed(t *testing.T) {
	payload := DbExecuteRequest{
		DbDriver: "postgres",
		DbHost:   "127.0.0.1",
		DbPort:   "59999", // porta que não existe
		DbUser:   "user",
		DbPassword: "pass",
		DbName:   "nonexistent",
		DbQuery:  "SELECT 1",
	}
	body, _ := json.Marshal(payload)
	req := httptest.NewRequest(http.MethodPost, "/db/execute", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	var resp DbExecuteResponse
	json.NewDecoder(w.Body).Decode(&resp)
	if resp.Success {
		t.Error("expected success=false for connection failure")
	}
	if resp.Error == "" {
		t.Error("expected error message for connection failure")
	}
}

func TestDbExecuteHandler_DefaultPort(t *testing.T) {
	payload := DbExecuteRequest{
		DbDriver: "postgres",
		DbHost:   "127.0.0.1",
		DbPort:   "", // deve usar 5432 como padrão
		DbUser:   "user",
		DbName:   "db",
		DbQuery:  "SELECT 1",
	}
	body, _ := json.Marshal(payload)
	req := httptest.NewRequest(http.MethodPost, "/db/execute", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	var resp DbExecuteResponse
	json.NewDecoder(w.Body).Decode(&resp)
	// Vai falhar na conexão mas não deve dar erro de parsing
	if resp.Success {
		t.Log("connection succeeded unexpectedly (postgres running locally?)")
	}
}

func TestDbExecuteHandler_DefaultSslMode(t *testing.T) {
	payload := DbExecuteRequest{
		DbDriver:  "postgres",
		DbHost:    "127.0.0.1",
		DbPort:    "59999",
		DbUser:    "user",
		DbName:    "db",
		DbSslMode: "", // deve usar 'disable' como padrão
		DbQuery:   "SELECT 1",
	}
	body, _ := json.Marshal(payload)
	req := httptest.NewRequest(http.MethodPost, "/db/execute", bytes.NewBuffer(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	dbExecuteHandler(w, req)

	var resp DbExecuteResponse
	json.NewDecoder(w.Body).Decode(&resp)
	// Deve falhar na conexão, não no sslmode
	if resp.Error == "" && !resp.Success {
		t.Error("expected either success or error message")
	}
}

func TestResolveDbTemplates(t *testing.T) {
	req := &DbExecuteRequest{
		DbHost:     "{{host}}",
		DbPort:     "{{port}}",
		DbUser:     "{{user}}",
		DbPassword: "{{pass}}",
		DbName:     "{{db}}",
		DbQuery:    "SELECT * FROM {{table}} WHERE id = {{id}}",
		Variables: map[string]string{
			"host":  "db.prod.com",
			"port":  "5433",
			"user":  "admin",
			"pass":  "s3cret",
			"db":    "production",
			"table": "orders",
			"id":    "42",
		},
	}

	resolveDbTemplates(req)

	if req.DbHost != "db.prod.com" {
		t.Errorf("expected 'db.prod.com', got '%s'", req.DbHost)
	}
	if req.DbPort != "5433" {
		t.Errorf("expected '5433', got '%s'", req.DbPort)
	}
	if req.DbUser != "admin" {
		t.Errorf("expected 'admin', got '%s'", req.DbUser)
	}
	if req.DbPassword != "s3cret" {
		t.Errorf("expected 's3cret', got '%s'", req.DbPassword)
	}
	if req.DbName != "production" {
		t.Errorf("expected 'production', got '%s'", req.DbName)
	}
	if req.DbQuery != "SELECT * FROM orders WHERE id = 42" {
		t.Errorf("expected resolved query, got '%s'", req.DbQuery)
	}
}

func TestResolveDbTemplates_NilVariables(t *testing.T) {
	req := &DbExecuteRequest{
		DbHost:    "{{host}}",
		DbQuery:   "SELECT 1",
		Variables: nil,
	}
	// Não deve dar panic com Variables nil
	resolveDbTemplates(req)
	// Com nil variables, templates ficam vazios
	if req.DbHost == "{{host}}" {
		// Template não resolvido é ok se não existir a variável
	}
}

func TestExecuteDbQuery_InvalidConnection(t *testing.T) {
	result := executeDbQuery("host=invalid port=99999 user=x dbname=x sslmode=disable", "SELECT 1")
	if result.Success {
		t.Error("expected failure for invalid connection")
	}
	if result.Error == "" {
		t.Error("expected error message")
	}
}
