// MechLab desktop launcher. Static UI plus a narrowly scoped loopback relay.
package main

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"time"
)

//go:embed index.html
var ui []byte

var backend = "http://127.0.0.1:11434"
var client = &http.Client{Timeout: 15 * time.Minute, Transport: &http.Transport{DialContext: (&net.Dialer{Timeout: 3 * time.Second}).DialContext}, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

type model struct {
	Name   string `json:"name"`
	Remote string `json:"remote_model"`
	Host   string `json:"remote_host"`
	Size   int64  `json:"size"`
}

func allowed(m model) bool {
	n := strings.ToLower(m.Name)
	return n != "" && m.Remote == "" && m.Host == "" && !strings.Contains(n, "cloud") && !strings.HasPrefix(n, "ollama.com/")
}
func api(w http.ResponseWriter, r *http.Request, path string, body []byte) (*http.Response, error) {
	method := "GET"
	if body != nil {
		method = "POST"
	}
	req, err := http.NewRequestWithContext(r.Context(), method, backend+path, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	return client.Do(req)
}
func handler(host string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		origin := r.Header.Get("Origin")
		if r.Host != host || (origin != "" && origin != "http://"+host) {
			http.Error(w, "Forbidden", 403)
			return
		}
		path := r.URL.Path
		if path == "/" && r.Method == "GET" {
			w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Write(ui)
			return
		}
		if r.Header.Get("X-MechLab") != "1" || !((path == "/api/tags" && r.Method == "GET") || (path == "/api/chat" && r.Method == "POST")) {
			http.NotFound(w, r)
			return
		}
		tags, err := api(w, r, "/api/tags", nil)
		if err != nil {
			http.Error(w, "无法连接本机 Ollama。先启动 Ollama，再点刷新。", 502)
			return
		}
		defer tags.Body.Close()
		var list struct {
			Models []model `json:"models"`
		}
		if tags.StatusCode != 200 || json.NewDecoder(io.LimitReader(tags.Body, 2<<20)).Decode(&list) != nil {
			http.Error(w, "本机 Ollama 返回了无效的模型清单。", 502)
			return
		}
		local := make([]model, 0)
		for _, m := range list.Models {
			if allowed(m) {
				local = append(local, m)
			}
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		if path == "/api/tags" {
			json.NewEncoder(w).Encode(map[string]any{"models": local})
			return
		}
		var q struct {
			Model    string `json:"model"`
			Messages []struct {
				Role    string   `json:"role"`
				Content string   `json:"content"`
				Images  []string `json:"images,omitempty"`
			} `json:"messages"`
			Format  json.RawMessage `json:"format"`
			Options struct {
				Temp   float64 `json:"temperature"`
				Ctx    int     `json:"num_ctx"`
				Tokens int     `json:"num_predict"`
			} `json:"options"`
			Think  *bool `json:"think,omitempty"`
			Stream bool  `json:"stream"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 3<<20)).Decode(&q) != nil || len(q.Messages) == 0 {
			http.Error(w, "无效请求或工程过大。", 400)
			return
		}
		ok := false
		for _, m := range local {
			if m.Name == q.Model {
				ok = true
			}
		}
		if !ok {
			http.Error(w, "请选择本机已安装的模型。", 400)
			return
		}
		q.Stream = false
		q.Options.Ctx = min(max(4096, q.Options.Ctx), 65536)
		q.Options.Tokens = min(max(256, q.Options.Tokens), 16384)
		payload, _ := json.Marshal(q)
		res, err := api(w, r, path, payload)
		if err != nil {
			http.Error(w, "本机推理中断或超时，请检查 Ollama。", 502)
			return
		}
		defer res.Body.Close()
		w.WriteHeader(res.StatusCode)
		io.Copy(w, io.LimitReader(res.Body, 4<<20))
	})
}
func main() {
	l, err := net.Listen("tcp4", "127.0.0.1:17683")
	if err != nil {
		l, err = net.Listen("tcp4", "127.0.0.1:0")
	}
	if err != nil {
		log.Fatal(err)
	}
	url := "http://" + l.Addr().String() + "/"
	fmt.Printf("\n  MECHLAB  /  LOCAL 3D STUDIO\n\n  Open in Edge or Chrome:  %s\n\n  Keep this window open while editing.\n  Save your project before closing. Ctrl+C to exit.\n\n", url)
	if len(os.Args) == 1 {
		switch runtime.GOOS {
		case "windows":
			exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
		case "darwin":
			exec.Command("open", url).Start()
		default:
			exec.Command("xdg-open", url).Start()
		}
	}
	srv := http.Server{Handler: handler(l.Addr().String()), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 30 * time.Second, IdleTimeout: 90 * time.Second, MaxHeaderBytes: 1 << 14}
	log.Fatal(srv.Serve(l))
}
