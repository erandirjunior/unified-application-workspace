package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	_ "github.com/lib/pq"
)

// DbExecuteRequest é o payload recebido do frontend
type DbExecuteRequest struct {
	Name          string            `json:"name"`
	DbDriver      string            `json:"dbDriver"`
	DbHost        string            `json:"dbHost"`
	DbPort        string            `json:"dbPort"`
	DbUser        string            `json:"dbUser"`
	DbPassword    string            `json:"dbPassword"`
	DbName        string            `json:"dbName"`
	DbSslMode     string            `json:"dbSslMode"`
	DbQuery       string            `json:"dbQuery"`
	TotalRequests interface{}       `json:"totalRequests"`
	Duration      interface{}       `json:"duration"`
	Variables     map[string]string `json:"variables"`
}

// DbExecuteResponse é o payload enviado ao frontend
type DbExecuteResponse struct {
	Success  bool        `json:"success"`
	Error    string      `json:"error,omitempty"`
	Response *DbResult   `json:"response,omitempty"`
	Duration int64       `json:"duration,omitempty"`
}

// DbResult contém os dados retornados pela query
type DbResult struct {
	Columns  []string                 `json:"columns"`
	Rows     []map[string]interface{} `json:"rows"`
	RowCount int                      `json:"rowCount"`
}

// resolveDbTemplates resolve variáveis {{var}} nos campos de texto da request
func resolveDbTemplates(req *DbExecuteRequest) {
	vars := req.Variables
	if vars == nil {
		vars = map[string]string{}
	}
	resolve := func(s string) string {
		return executeTemplate(parseTemplate(s), vars)
	}
	req.DbHost = resolve(req.DbHost)
	req.DbPort = resolve(req.DbPort)
	req.DbUser = resolve(req.DbUser)
	req.DbPassword = resolve(req.DbPassword)
	req.DbName = resolve(req.DbName)
	req.DbQuery = resolve(req.DbQuery)
}

func dbExecuteHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if r.Method != http.MethodPost {
		w.Header().Set("Content-Type", "application/json")
		http.Error(w, `{"success":false,"error":"Method not allowed"}`, http.StatusMethodNotAllowed)
		return
	}

	var req DbExecuteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(DbExecuteResponse{Success: false, Error: "Invalid JSON: " + err.Error()})
		return
	}

	// Resolve variáveis de ambiente ({{var}}) nos campos de texto
	resolveDbTemplates(&req)

	if req.DbDriver == "" {
		req.DbDriver = "postgres"
	}

	if req.DbDriver != "postgres" {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(DbExecuteResponse{Success: false, Error: "Unsupported database driver: " + req.DbDriver})
		return
	}

	if req.DbQuery == "" {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(DbExecuteResponse{Success: false, Error: "Query is required"})
		return
	}

	// Monta a connection string
	port := req.DbPort
	if port == "" {
		port = "5432"
	}
	sslMode := req.DbSslMode
	if sslMode == "" {
		sslMode = "disable"
	}

	connStr := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=%s",
		req.DbHost, port, req.DbUser, req.DbPassword, req.DbName, sslMode)

	// Load test mode: executa a query N vezes por X segundos com streaming NDJSON
	if toInt(req.TotalRequests, 1) > 1 || toInt(req.Duration, 0) > 1 {
		w.Header().Set("Content-Type", "application/x-ndjson")
		w.Header().Set("Transfer-Encoding", "chunked")
		flusher, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, `{"success":false,"error":"Streaming not supported"}`, http.StatusInternalServerError)
			return
		}
		executeDbLoadStreaming(r.Context(), w, flusher, connStr, &req)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	result := executeDbQuery(connStr, req.DbQuery)
	json.NewEncoder(w).Encode(result)
}

func executeDbQuery(connStr string, query string) DbExecuteResponse {
	db, err := sql.Open("postgres", connStr)
	if err != nil {
		return DbExecuteResponse{Success: false, Error: "Connection failed: " + err.Error()}
	}
	defer db.Close()

	// Timeout de 30 segundos para a conexão
	db.SetConnMaxLifetime(30 * time.Second)

	start := time.Now()

	// Verifica se é uma query que retorna dados (SELECT, RETURNING, etc.)
	trimmedQuery := strings.TrimSpace(strings.ToUpper(query))
	isSelect := strings.HasPrefix(trimmedQuery, "SELECT") ||
		strings.Contains(strings.ToUpper(query), "RETURNING")

	if isSelect {
		rows, err := db.Query(query)
		if err != nil {
			elapsed := time.Since(start).Milliseconds()
			return DbExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
		}
		defer rows.Close()

		columns, err := rows.Columns()
		if err != nil {
			elapsed := time.Since(start).Milliseconds()
			return DbExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
		}

		var resultRows []map[string]interface{}
		for rows.Next() {
			// Cria slice de interface{} para scan
			values := make([]interface{}, len(columns))
			valuePtrs := make([]interface{}, len(columns))
			for i := range values {
				valuePtrs[i] = &values[i]
			}

			if err := rows.Scan(valuePtrs...); err != nil {
				elapsed := time.Since(start).Milliseconds()
				return DbExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
			}

			row := make(map[string]interface{})
			for i, col := range columns {
				val := values[i]
				// Converte []byte para string para serialização JSON
				if b, ok := val.([]byte); ok {
					row[col] = string(b)
				} else {
					row[col] = val
				}
			}
			resultRows = append(resultRows, row)
		}

		if err := rows.Err(); err != nil {
			elapsed := time.Since(start).Milliseconds()
			return DbExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
		}

		elapsed := time.Since(start).Milliseconds()
		if resultRows == nil {
			resultRows = []map[string]interface{}{}
		}

		return DbExecuteResponse{
			Success: true,
			Duration: elapsed,
			Response: &DbResult{
				Columns:  columns,
				Rows:     resultRows,
				RowCount: len(resultRows),
			},
		}
	}

	// Para INSERT, UPDATE, DELETE, CREATE, etc.
	result, err := db.Exec(query)
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return DbExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	rowsAffected, _ := result.RowsAffected()

	return DbExecuteResponse{
		Success: true,
		Duration: elapsed,
		Response: &DbResult{
			Columns:  []string{},
			Rows:     []map[string]interface{}{},
			RowCount: int(rowsAffected),
		},
	}
}

// executeDbLoadStreaming executa a query repetidamente com streaming NDJSON
func executeDbLoadStreaming(ctx context.Context, w http.ResponseWriter, flusher http.Flusher, connStr string, req *DbExecuteRequest) {
	db, err := sql.Open("postgres", connStr)
	if err != nil {
		entry, _ := json.Marshal(map[string]interface{}{"type": "error", "error": "Connection failed: " + err.Error()})
		w.Write(entry)
		w.Write([]byte("\n"))
		flusher.Flush()
		return
	}
	defer db.Close()

	db.SetMaxOpenConns(20)
	db.SetConnMaxLifetime(30 * time.Second)

	// Testa a conexão antes de iniciar o load
	if err := db.PingContext(ctx); err != nil {
		entry, _ := json.Marshal(map[string]interface{}{"type": "error", "error": "Connection failed: " + err.Error()})
		w.Write(entry)
		w.Write([]byte("\n"))
		flusher.Flush()
		return
	}

	totalReqs := toInt(req.TotalRequests, 1)
	durationSec := toInt(req.Duration, 1)
	totalOps := totalReqs * durationSec

	var sent int64
	var success int64
	var errors int64
	startTime := time.Now()

	var wg sync.WaitGroup
	ticker := time.NewTicker(time.Second / time.Duration(totalReqs))
	defer ticker.Stop()

	done := make(chan struct{})
	go func() {
		select {
		case <-ctx.Done():
			close(done)
		case <-time.After(time.Duration(durationSec) * time.Second):
			close(done)
		}
	}()

	// Resolve variáveis dinâmicas por execução
	vars := req.Variables
	if vars == nil {
		vars = map[string]string{}
	}

	for i := 0; i < totalOps; i++ {
		select {
		case <-done:
			goto finish
		case <-ticker.C:
		}

		wg.Add(1)
		go func() {
			defer wg.Done()

			// Resolve templates dinâmicos para cada execução (gera novos UUIDs, timestamps, etc.)
			resolvedQuery := executeTemplate(parseTemplate(req.DbQuery), vars)

			start := time.Now()
			result, err := db.ExecContext(ctx, resolvedQuery)
			elapsed := time.Since(start).Milliseconds()

			seq := atomic.AddInt64(&sent, 1)

			entry := map[string]interface{}{
				"success":  err == nil,
				"duration": elapsed,
				"seq":      seq,
			}

			if err != nil {
				atomic.AddInt64(&errors, 1)
				entry["error"] = err.Error()
			} else {
				atomic.AddInt64(&success, 1)
				rows, _ := result.RowsAffected()
				entry["rowsAffected"] = rows
			}

			data, _ := json.Marshal(entry)
			w.Write(data)
			w.Write([]byte("\n"))
			flusher.Flush()
		}()
	}

finish:
	wg.Wait()
	totalDuration := time.Since(startTime).Seconds()

	summary := map[string]interface{}{
		"type":          "summary",
		"totalSent":     atomic.LoadInt64(&sent),
		"totalSuccess":  atomic.LoadInt64(&success),
		"totalErrors":   atomic.LoadInt64(&errors),
		"totalDuration": totalDuration,
	}
	data, _ := json.Marshal(summary)
	w.Write(data)
	w.Write([]byte("\n"))
	flusher.Flush()
}
