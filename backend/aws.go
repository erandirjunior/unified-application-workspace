package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"sync"
	"sync/atomic"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/sqs"
	"github.com/aws/aws-sdk-go-v2/service/sqs/types"
)

// AwsExecuteRequest é o payload recebido do frontend
type AwsExecuteRequest struct {
	Name               string            `json:"name"`
	AwsAccessKey       string            `json:"awsAccessKey"`
	AwsSecretKey       string            `json:"awsSecretKey"`
	AwsSessionToken    string            `json:"awsSessionToken"`
	AwsRegion          string            `json:"awsRegion"`
	AwsService         string            `json:"awsService"`
	AwsAction          string            `json:"awsAction"`
	SqsQueueUrl        string            `json:"sqsQueueUrl"`
	SqsMessageBody     string            `json:"sqsMessageBody"`
	SqsMessageGroupId  string            `json:"sqsMessageGroupId"`
	SqsDeduplicationId string            `json:"sqsDeduplicationId"`
	SqsMaxMessages     interface{}       `json:"sqsMaxMessages"`
	SqsWaitTime        interface{}       `json:"sqsWaitTime"`
	TotalRequests      interface{}       `json:"totalRequests"`
	Duration           interface{}       `json:"duration"`
	DeleteAfterReceive bool              `json:"deleteAfterReceive"`
	Extractions        []Extraction      `json:"extractions"`
	Variables          map[string]string `json:"variables"`
}

// toInt converte interface{} (string ou number) para int
func toInt(v interface{}, fallback int) int {
	switch val := v.(type) {
	case float64:
		return int(val)
	case string:
		n, err := strconv.Atoi(val)
		if err != nil {
			return fallback
		}
		return n
	case nil:
		return fallback
	default:
		return fallback
	}
}

// resolveAwsTemplates resolve variáveis {{var}} nos campos de texto da request
func resolveAwsTemplates(req *AwsExecuteRequest) {
	vars := req.Variables
	if vars == nil {
		vars = map[string]string{}
	}
	resolve := func(s string) string {
		return executeTemplate(parseTemplate(s), vars)
	}
	req.AwsAccessKey = resolve(req.AwsAccessKey)
	req.AwsSecretKey = resolve(req.AwsSecretKey)
	req.AwsSessionToken = resolve(req.AwsSessionToken)
	req.AwsRegion = resolve(req.AwsRegion)
	req.SqsQueueUrl = resolve(req.SqsQueueUrl)
}

// AwsExecuteResponse é o payload enviado ao frontend
type AwsExecuteResponse struct {
	Success       bool        `json:"success"`
	Error         string      `json:"error,omitempty"`
	MessageId     string      `json:"messageId,omitempty"`
	Response      interface{} `json:"response,omitempty"`
	Duration      int64       `json:"duration,omitempty"`
	TotalSent     int64       `json:"totalSent,omitempty"`
	TotalSuccess  int64       `json:"totalSuccess,omitempty"`
	TotalErrors   int64             `json:"totalErrors,omitempty"`
	TotalDuration float64           `json:"totalDuration,omitempty"`
	ExtractedVars map[string]string `json:"extractedVars,omitempty"`
}

func awsExecuteHandler(w http.ResponseWriter, r *http.Request) {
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

	var req AwsExecuteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(AwsExecuteResponse{Success: false, Error: "Invalid JSON: " + err.Error()})
		return
	}

	// Resolve variáveis de ambiente ({{var}}) nos campos de texto
	resolveAwsTemplates(&req)

	if req.AwsAccessKey == "" || req.AwsSecretKey == "" {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(AwsExecuteResponse{Success: false, Error: "AWS credentials are required"})
		return
	}

	if req.AwsService != "sqs" {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(AwsExecuteResponse{Success: false, Error: "Unsupported service: " + req.AwsService})
		return
	}

	// Para sendMessage com load test, usa streaming NDJSON
	if req.AwsAction == "sendMessage" && (toInt(req.TotalRequests, 1) > 1 || toInt(req.Duration, 0) > 1) {
		w.Header().Set("Content-Type", "application/x-ndjson")
		w.Header().Set("Transfer-Encoding", "chunked")
		flusher, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, `{"success":false,"error":"Streaming not supported"}`, http.StatusInternalServerError)
			return
		}
		executeSqsSendMessageLoadStreaming(r.Context(), w, flusher, &req)
		return
	}

	// Para receiveMessage com drain (loop), usa streaming NDJSON
	if req.AwsAction == "receiveMessage" && toInt(req.Duration, 0) > 0 {
		w.Header().Set("Content-Type", "application/x-ndjson")
		w.Header().Set("Transfer-Encoding", "chunked")
		flusher, ok := w.(http.Flusher)
		if !ok {
			http.Error(w, `{"success":false,"error":"Streaming not supported"}`, http.StatusInternalServerError)
			return
		}
		executeSqsReceiveMessageStreaming(r.Context(), w, flusher, &req)
		return
	}

	// Ações simples (não-streaming)
	w.Header().Set("Content-Type", "application/json")
	result := executeSqsAction(r.Context(), &req)
	json.NewEncoder(w).Encode(result)
}

// SQSClient define a interface para operações SQS (facilita testes com mocks)
type SQSClient interface {
	SendMessage(ctx context.Context, params *sqs.SendMessageInput, optFns ...func(*sqs.Options)) (*sqs.SendMessageOutput, error)
	ReceiveMessage(ctx context.Context, params *sqs.ReceiveMessageInput, optFns ...func(*sqs.Options)) (*sqs.ReceiveMessageOutput, error)
	DeleteMessage(ctx context.Context, params *sqs.DeleteMessageInput, optFns ...func(*sqs.Options)) (*sqs.DeleteMessageOutput, error)
	PurgeQueue(ctx context.Context, params *sqs.PurgeQueueInput, optFns ...func(*sqs.Options)) (*sqs.PurgeQueueOutput, error)
	GetQueueAttributes(ctx context.Context, params *sqs.GetQueueAttributesInput, optFns ...func(*sqs.Options)) (*sqs.GetQueueAttributesOutput, error)
	ListQueues(ctx context.Context, params *sqs.ListQueuesInput, optFns ...func(*sqs.Options)) (*sqs.ListQueuesOutput, error)
	CreateQueue(ctx context.Context, params *sqs.CreateQueueInput, optFns ...func(*sqs.Options)) (*sqs.CreateQueueOutput, error)
	DeleteQueue(ctx context.Context, params *sqs.DeleteQueueInput, optFns ...func(*sqs.Options)) (*sqs.DeleteQueueOutput, error)
}

// Cache de clients SQS por credenciais+região para reutilização em workflows
var (
	sqsClientCache   = make(map[string]SQSClient)
	sqsClientCacheMu sync.RWMutex
)

// sqsClientKey gera uma chave de cache baseada nas credenciais e região
func sqsClientKey(req *AwsExecuteRequest) string {
	return req.AwsAccessKey + "|" + req.AwsRegion + "|" + req.AwsSessionToken
}

// createSqsClientFn é a factory de SQS client (substituível em testes)
var createSqsClientFn = createSqsClientReal

func createSqsClient(ctx context.Context, req *AwsExecuteRequest) (SQSClient, error) {
	return createSqsClientFn(ctx, req)
}

func createSqsClientReal(ctx context.Context, req *AwsExecuteRequest) (SQSClient, error) {
	key := sqsClientKey(req)

	// Verifica se já existe um client cacheado para estas credenciais
	sqsClientCacheMu.RLock()
	if cached, ok := sqsClientCache[key]; ok {
		sqsClientCacheMu.RUnlock()
		return cached, nil
	}
	sqsClientCacheMu.RUnlock()

	region := req.AwsRegion
	if region == "" {
		region = "us-east-1"
	}

	var creds aws.CredentialsProvider
	if req.AwsSessionToken != "" {
		creds = credentials.NewStaticCredentialsProvider(req.AwsAccessKey, req.AwsSecretKey, req.AwsSessionToken)
	} else {
		creds = credentials.NewStaticCredentialsProvider(req.AwsAccessKey, req.AwsSecretKey, "")
	}

	cfg, err := config.LoadDefaultConfig(ctx,
		config.WithRegion(region),
		config.WithCredentialsProvider(creds),
	)
	if err != nil {
		return nil, fmt.Errorf("failed to load AWS config: %w", err)
	}

	client := sqs.NewFromConfig(cfg)

	// Armazena no cache
	sqsClientCacheMu.Lock()
	sqsClientCache[key] = client
	sqsClientCacheMu.Unlock()

	return client, nil
}

func executeSqsAction(ctx context.Context, req *AwsExecuteRequest) AwsExecuteResponse {
	client, err := createSqsClient(ctx, req)
	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error()}
	}

	switch req.AwsAction {
	case "sendMessage":
		return executeSqsSendMessage(ctx, client, req)
	case "receiveMessage":
		return executeSqsReceiveMessage(ctx, client, req)
	case "deleteMessage":
		return executeSqsDeleteMessage(ctx, client, req)
	case "purgeQueue":
		return executeSqsPurgeQueue(ctx, client, req)
	case "getQueueAttributes":
		return executeSqsGetQueueAttributes(ctx, client, req)
	case "listQueues":
		return executeSqsListQueues(ctx, client, req)
	case "createQueue":
		return executeSqsCreateQueue(ctx, client, req)
	case "deleteQueue":
		return executeSqsDeleteQueue(ctx, client, req)
	default:
		return AwsExecuteResponse{Success: false, Error: "Unknown SQS action: " + req.AwsAction}
	}
}

func executeSqsSendMessage(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	if req.SqsQueueUrl == "" {
		return AwsExecuteResponse{Success: false, Error: "Queue URL is required"}
	}
	if req.SqsMessageBody == "" {
		return AwsExecuteResponse{Success: false, Error: "Message body is required"}
	}

	// Se duration > 1 ou totalRequests > 1, faz load test (múltiplos envios)
	if toInt(req.TotalRequests, 1) > 1 || toInt(req.Duration, 0) > 1 {
		return executeSqsSendMessageLoad(ctx, client, req)
	}

	// Envio único - resolve templates
	vars := map[string]string{}
	body := executeTemplate(parseTemplate(req.SqsMessageBody), vars)
	groupId := executeTemplate(parseTemplate(req.SqsMessageGroupId), vars)
	dedupId := executeTemplate(parseTemplate(req.SqsDeduplicationId), vars)

	start := time.Now()
	input := &sqs.SendMessageInput{
		QueueUrl:    aws.String(req.SqsQueueUrl),
		MessageBody: aws.String(body),
	}
	if groupId != "" {
		input.MessageGroupId = aws.String(groupId)
	}
	if dedupId != "" {
		input.MessageDeduplicationId = aws.String(dedupId)
	}

	output, err := client.SendMessage(ctx, input)
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	return AwsExecuteResponse{
		Success:   true,
		MessageId: aws.ToString(output.MessageId),
		Duration:  elapsed,
		Response: map[string]string{
			"messageId":      aws.ToString(output.MessageId),
			"sequenceNumber": aws.ToString(output.SequenceNumber),
		},
	}
}

func executeSqsSendMessageLoad(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	// Este path não é mais usado para load - o streaming é chamado diretamente
	return AwsExecuteResponse{Success: false, Error: "Use streaming endpoint for load tests"}
}

// SqsMessageLog representa o log de uma mensagem individual
type SqsMessageLog struct {
	Type         string `json:"type"` // "log" ou "summary"
	Success      bool   `json:"success"`
	MessageId    string `json:"messageId,omitempty"`
	Error        string `json:"error,omitempty"`
	Body         string `json:"body"`
	GroupId      string `json:"groupId,omitempty"`
	DedupId      string `json:"dedupId,omitempty"`
	Timestamp    string `json:"timestamp"`
	ResponseTime int64  `json:"responseTime"`
}

func executeSqsSendMessageLoadStreaming(ctx context.Context, w http.ResponseWriter, flusher http.Flusher, req *AwsExecuteRequest) {
	client, err := createSqsClient(ctx, req)
	if err != nil {
		data, _ := json.Marshal(map[string]interface{}{"type": "summary", "success": false, "error": err.Error()})
		fmt.Fprintf(w, "%s\n", data)
		flusher.Flush()
		return
	}

	totalPerSecond := toInt(req.TotalRequests, 1)
	durationSec := toInt(req.Duration, 1)
	if totalPerSecond <= 0 {
		totalPerSecond = 1
	}
	if durationSec <= 0 {
		durationSec = 1
	}

	var successCount, errorCount int64
	var mu sync.Mutex
	var wg sync.WaitGroup
	startTime := time.Now()

	for sec := 0; sec < durationSec; sec++ {
		select {
		case <-ctx.Done():
			break
		default:
		}

		for i := 0; i < totalPerSecond; i++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				vars := map[string]string{}
				body := executeTemplate(parseTemplate(req.SqsMessageBody), vars)
				groupId := executeTemplate(parseTemplate(req.SqsMessageGroupId), vars)
				dedupId := executeTemplate(parseTemplate(req.SqsDeduplicationId), vars)

				input := &sqs.SendMessageInput{
					QueueUrl:    aws.String(req.SqsQueueUrl),
					MessageBody: aws.String(body),
				}
				if groupId != "" {
					input.MessageGroupId = aws.String(groupId)
				}
				if dedupId != "" {
					input.MessageDeduplicationId = aws.String(dedupId)
				} else if groupId != "" {
					input.MessageDeduplicationId = aws.String(fmt.Sprintf("%d", time.Now().UnixNano()))
				}

				start := time.Now()
				output, sendErr := client.SendMessage(ctx, input)
				elapsed := time.Since(start).Milliseconds()

				logEntry := SqsMessageLog{
					Type:         "log",
					Body:         body,
					GroupId:      groupId,
					DedupId:      dedupId,
					Timestamp:    time.Now().Format("15:04:05"),
					ResponseTime: elapsed,
				}

				if sendErr != nil {
					atomic.AddInt64(&errorCount, 1)
					logEntry.Success = false
					logEntry.Error = sendErr.Error()
				} else {
					atomic.AddInt64(&successCount, 1)
					logEntry.Success = true
					logEntry.MessageId = aws.ToString(output.MessageId)
				}

				data, _ := json.Marshal(logEntry)
				mu.Lock()
				fmt.Fprintf(w, "%s\n", data)
				flusher.Flush()
				mu.Unlock()
			}()
		}

		if sec < durationSec-1 {
			time.Sleep(time.Second)
		}
	}

	wg.Wait()
	totalDuration := time.Since(startTime).Seconds()

	// Envia summary final
	summary, _ := json.Marshal(map[string]interface{}{
		"type":          "summary",
		"success":       true,
		"totalSent":     successCount + errorCount,
		"totalSuccess":  successCount,
		"totalErrors":   errorCount,
		"totalDuration": totalDuration,
	})
	fmt.Fprintf(w, "%s\n", summary)
	flusher.Flush()
}

// extractAwsVars aplica as extrações configuradas no body da primeira mensagem recebida
func extractAwsVars(messages []types.Message, extractions []Extraction) map[string]string {
	if len(extractions) == 0 || len(messages) == 0 {
		return nil
	}
	vars := make(map[string]string)
	// Extrai do body da primeira mensagem
	body := aws.ToString(messages[0].Body)
	for _, ex := range extractions {
		if ex.VarName == "" {
			continue
		}
		val := ""
		if ex.Source == "body" || ex.Source == "" {
			if ex.Property != "" {
				extracted, err := getJsonValue(body, ex.Property)
				if err == nil {
					val = extracted
				}
			} else {
				val = body
			}
		}
		if val != "" {
			vars[ex.VarName] = val
		}
	}
	if len(vars) == 0 {
		return nil
	}
	return vars
}

func executeSqsReceiveMessage(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	if req.SqsQueueUrl == "" {
		return AwsExecuteResponse{Success: false, Error: "Queue URL is required"}
	}

	maxMessages := int32(toInt(req.SqsMaxMessages, 1))
	if maxMessages <= 0 {
		maxMessages = 1
	}
	if maxMessages > 10 {
		maxMessages = 10
	}

	start := time.Now()
	output, err := client.ReceiveMessage(ctx, &sqs.ReceiveMessageInput{
		QueueUrl:              aws.String(req.SqsQueueUrl),
		MaxNumberOfMessages:   maxMessages,
		WaitTimeSeconds:       int32(toInt(req.SqsWaitTime, 0)),
		AttributeNames:        []types.QueueAttributeName{types.QueueAttributeNameAll},
		MessageAttributeNames: []string{"All"},
	})
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	messages := make([]map[string]interface{}, 0)
	for _, msg := range output.Messages {
		m := map[string]interface{}{
			"messageId":     aws.ToString(msg.MessageId),
			"receiptHandle": aws.ToString(msg.ReceiptHandle),
			"body":          aws.ToString(msg.Body),
			"md5OfBody":     aws.ToString(msg.MD5OfBody),
		}
		if msg.Attributes != nil {
			m["attributes"] = msg.Attributes
		}
		messages = append(messages, m)
	}

	return AwsExecuteResponse{
		Success:  true,
		Duration: elapsed,
		Response: map[string]interface{}{
			"messagesCount": len(messages),
			"messages":      messages,
		},
		ExtractedVars: extractAwsVars(output.Messages, req.Extractions),
	}
}

// receiveMessage em loop (drena toda a fila) via streaming NDJSON
func executeSqsReceiveMessageStreaming(ctx context.Context, w http.ResponseWriter, flusher http.Flusher, req *AwsExecuteRequest) {
	client, err := createSqsClient(ctx, req)
	if err != nil {
		data, _ := json.Marshal(map[string]interface{}{"type": "summary", "success": false, "error": err.Error()})
		fmt.Fprintf(w, "%s\n", data)
		flusher.Flush()
		return
	}

	maxPerRequest := int32(toInt(req.SqsMaxMessages, 10))
	if maxPerRequest <= 0 {
		maxPerRequest = 10
	}
	if maxPerRequest > 10 {
		maxPerRequest = 10
	}

	waitTime := int32(toInt(req.SqsWaitTime, 5))
	if waitTime > 20 {
		waitTime = 20
	}

	var totalReceived int64
	var firstMessage *types.Message
	startTime := time.Now()

	for {
		select {
		case <-ctx.Done():
			// Cliente cancelou
			summary, _ := json.Marshal(map[string]interface{}{
				"type":          "summary",
				"success":       true,
				"totalReceived": totalReceived,
				"totalDuration": time.Since(startTime).Seconds(),
				"cancelled":     true,
			})
			fmt.Fprintf(w, "%s\n", summary)
			flusher.Flush()
			return
		default:
		}

		output, err := client.ReceiveMessage(ctx, &sqs.ReceiveMessageInput{
			QueueUrl:              aws.String(req.SqsQueueUrl),
			MaxNumberOfMessages:   maxPerRequest,
			WaitTimeSeconds:       waitTime,
			AttributeNames:        []types.QueueAttributeName{types.QueueAttributeNameAll},
			MessageAttributeNames: []string{"All"},
		})

		if err != nil {
			if ctx.Err() != nil {
				// Cancelled
				break
			}
			errLog, _ := json.Marshal(map[string]interface{}{
				"type":    "error",
				"success": false,
				"error":   err.Error(),
			})
			fmt.Fprintf(w, "%s\n", errLog)
			flusher.Flush()
			break
		}

		if len(output.Messages) == 0 {
			// Fila vazia, encerra
			break
		}

		for _, msg := range output.Messages {
			totalReceived++
			if firstMessage == nil {
				msgCopy := msg
				firstMessage = &msgCopy
			}
			logEntry := map[string]interface{}{
				"type":          "log",
				"messageId":     aws.ToString(msg.MessageId),
				"receiptHandle": aws.ToString(msg.ReceiptHandle),
				"body":          aws.ToString(msg.Body),
				"md5OfBody":     aws.ToString(msg.MD5OfBody),
				"timestamp":     time.Now().Format("15:04:05"),
				"deleted":       false,
			}
			if msg.Attributes != nil {
				logEntry["attributes"] = msg.Attributes
			}

			// Delete after receive (acknowledge)
			if req.DeleteAfterReceive && msg.ReceiptHandle != nil {
				_, delErr := client.DeleteMessage(ctx, &sqs.DeleteMessageInput{
					QueueUrl:      aws.String(req.SqsQueueUrl),
					ReceiptHandle: msg.ReceiptHandle,
				})
				logEntry["deleted"] = delErr == nil
				if delErr != nil {
					logEntry["deleteError"] = delErr.Error()
				}
			}

			data, _ := json.Marshal(logEntry)
			fmt.Fprintf(w, "%s\n", data)
			flusher.Flush()
		}
	}

	summaryData := map[string]interface{}{
		"type":          "summary",
		"success":       true,
		"totalReceived": totalReceived,
		"totalDuration": time.Since(startTime).Seconds(),
	}
	if firstMessage != nil && len(req.Extractions) > 0 {
		extracted := extractAwsVars([]types.Message{*firstMessage}, req.Extractions)
		if extracted != nil {
			summaryData["extractedVars"] = extracted
		}
	}
	summary, _ := json.Marshal(summaryData)
	fmt.Fprintf(w, "%s\n", summary)
	flusher.Flush()
}

func executeSqsDeleteMessage(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	if req.SqsQueueUrl == "" {
		return AwsExecuteResponse{Success: false, Error: "Queue URL is required"}
	}
	if req.SqsMessageBody == "" {
		return AwsExecuteResponse{Success: false, Error: "Receipt Handle is required"}
	}

	start := time.Now()
	_, err := client.DeleteMessage(ctx, &sqs.DeleteMessageInput{
		QueueUrl:      aws.String(req.SqsQueueUrl),
		ReceiptHandle: aws.String(req.SqsMessageBody),
	})
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	return AwsExecuteResponse{Success: true, Duration: elapsed, Response: "Message deleted successfully"}
}

func executeSqsPurgeQueue(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	if req.SqsQueueUrl == "" {
		return AwsExecuteResponse{Success: false, Error: "Queue URL is required"}
	}

	start := time.Now()
	_, err := client.PurgeQueue(ctx, &sqs.PurgeQueueInput{
		QueueUrl: aws.String(req.SqsQueueUrl),
	})
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	return AwsExecuteResponse{Success: true, Duration: elapsed, Response: "Queue purged successfully"}
}

func executeSqsGetQueueAttributes(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	if req.SqsQueueUrl == "" {
		return AwsExecuteResponse{Success: false, Error: "Queue URL is required"}
	}

	start := time.Now()
	output, err := client.GetQueueAttributes(ctx, &sqs.GetQueueAttributesInput{
		QueueUrl:       aws.String(req.SqsQueueUrl),
		AttributeNames: []types.QueueAttributeName{types.QueueAttributeNameAll},
	})
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	return AwsExecuteResponse{Success: true, Duration: elapsed, Response: output.Attributes}
}

func executeSqsListQueues(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	start := time.Now()
	output, err := client.ListQueues(ctx, &sqs.ListQueuesInput{})
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	return AwsExecuteResponse{Success: true, Duration: elapsed, Response: output.QueueUrls}
}

func executeSqsCreateQueue(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	if req.SqsQueueUrl == "" {
		return AwsExecuteResponse{Success: false, Error: "Queue name is required"}
	}

	start := time.Now()
	input := &sqs.CreateQueueInput{
		QueueName: aws.String(req.SqsQueueUrl),
	}

	// Se o nome termina com .fifo, adiciona atributos de FIFO
	if len(req.SqsQueueUrl) > 5 && req.SqsQueueUrl[len(req.SqsQueueUrl)-5:] == ".fifo" {
		input.Attributes = map[string]string{
			"FifoQueue":                 "true",
			"ContentBasedDeduplication": "true",
		}
	}

	output, err := client.CreateQueue(ctx, input)
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	return AwsExecuteResponse{
		Success:  true,
		Duration: elapsed,
		Response: map[string]string{
			"queueUrl": aws.ToString(output.QueueUrl),
		},
	}
}

func executeSqsDeleteQueue(ctx context.Context, client SQSClient, req *AwsExecuteRequest) AwsExecuteResponse {
	if req.SqsQueueUrl == "" {
		return AwsExecuteResponse{Success: false, Error: "Queue URL is required"}
	}

	start := time.Now()
	_, err := client.DeleteQueue(ctx, &sqs.DeleteQueueInput{
		QueueUrl: aws.String(req.SqsQueueUrl),
	})
	elapsed := time.Since(start).Milliseconds()

	if err != nil {
		return AwsExecuteResponse{Success: false, Error: err.Error(), Duration: elapsed}
	}

	return AwsExecuteResponse{Success: true, Duration: elapsed, Response: "Queue deleted successfully"}
}
