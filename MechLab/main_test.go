package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRelay(t *testing.T) {
	const host = "127.0.0.1:17683"
	dummy := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/tags":
			io.WriteString(w, `{"models":[{"name":"local:27b"},{"name":"demo:cloud"},{"name":"test","remote_host":"example.org"}]}`)
		case "/api/chat":
			var data map[string]any
			if json.NewDecoder(r.Body).Decode(&data) != nil || data["model"] != "local:27b" || data["stream"] != false || data["think"] != false || data["tools"] != nil {
				t.Errorf("Unexpected request %+v", data)
			}
			if messages, ok := data["messages"].([]any); ok && len(messages) == 1 {
				msg := messages[0].(map[string]any)
				if msg["content"] == "检查视图" {
					images, ok := msg["images"].([]any)
					if !ok || len(images) != 1 || images[0] != "QUJD" {
						t.Error("missing vision payload")
					}
				}
			}
			io.WriteString(w, `{"message":{"role":"assistant","content":"{\"parts\":[]}"}}`)
		default:
			t.Errorf("Unknown path %s", r.URL.Path)
		}
	}))
	defer dummy.Close()
	prev := backend
	backend = dummy.URL
	defer func() { backend = prev }()
	h := handler(host)
	call := func(method, path, body, origin string, want int) string {
		req := httptest.NewRequest(method, "http://"+host+path, strings.NewReader(body))
		req.Header.Set("Origin", origin)
		req.Header.Set("X-MechLab", "1")
		out := httptest.NewRecorder()
		h.ServeHTTP(out, req)
		if out.Code != want {
			t.Fatalf("%s got %d: %s", path, out.Code, out.Body.String()[:min(100, len(out.Body.String()))])
		}
		return out.Body.String()
	}
	if !strings.Contains(call("GET", "/", "", "", 200), "机造工坊") {
		t.Fatal("missing embedded UI")
	}
	tags := call("GET", "/api/tags", "", "", 200)
	if !strings.Contains(tags, "local:27b") || strings.Contains(tags, "cloud") || strings.Contains(tags, "example.org") {
		t.Fatal(tags)
	}
	body := `{"model":"local:27b","messages":[{"role":"user","content":"添加一个长方体"}],"format":{"type":"object"},"stream":true,"think":false,"tools":[{}]}`
	if !strings.Contains(call("POST", "/api/chat", body, "http://"+host, 200), "parts") {
		t.Fatal("missing result")
	}
	call("POST", "/api/chat", strings.Replace(body, `"添加一个长方体"`, `"检查视图","images":["QUJD"]`, 1), "http://"+host, 200)
	call("POST", "/api/chat", body, "https://example.org", 403)
	call("POST", "/api/chat", strings.Replace(body, "local:27b", "demo:cloud", 1), "", 400)
	call("GET", "/main.go", "", "", 404)
	call("POST", "/api/delete", body, "", 404)
	dummy.Close()
	call("GET", "/api/tags", "", "", 502)
}
