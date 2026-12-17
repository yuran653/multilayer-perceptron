// Command simulator serves the study simulator over HTTPS on 127.0.0.1.
package main

import (
	crand "crypto/rand"
	"crypto/tls"
	"flag"
	"fmt"
	"log"
	"math/rand/v2"
	"net"
	"net/http"
	"os"
	"strconv"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/content"
	"github.com/yuran653/multilayer-perceptron/simulator/server/auth"
	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/config"
	"github.com/yuran653/multilayer-perceptron/simulator/server/httpapi"
	"github.com/yuran653/multilayer-perceptron/simulator/server/llm"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

func main() {
	dir := flag.String("local", "simulator/local", "folder with config.yaml and the mkcert files")
	flag.Parse()
	cfg, err := config.Load(*dir)
	if err != nil {
		fail(err)
	}
	cat, err := catalog.Load(content.FS)
	if err != nil {
		fail(fmt.Errorf("content:\n%w", err))
	}
	keyPEM, err := config.ReadPrivate(cfg.KeyFile)
	if err != nil {
		fail(err)
	}
	certPEM, err := os.ReadFile(cfg.CertFile)
	if err != nil {
		fail(err)
	}
	cert, err := tls.X509KeyPair(certPEM, keyPEM)
	if err != nil {
		fail(fmt.Errorf("%s, %s: %w", cfg.CertFile, cfg.KeyFile, err))
	}
	st, err := store.Open(cfg.DBFile)
	if err != nil {
		fail(err)
	}
	var a *auth.Auth
	if cfg.Auth == "google" {
		a = auth.New(auth.Config{ClientID: cfg.ClientID, ClientSecret: cfg.ClientSecret, AdminEmail: cfg.AdminEmail,
			RedirectURL: fmt.Sprintf("https://localhost:%d/auth/callback", cfg.Port),
			HTTPClient:  &http.Client{Timeout: 20 * time.Second}, Now: time.Now, Rand: crand.Reader}, st)
	}
	var grader *llm.Client // the key comes from the environment only (ADR-0007) and is never logged
	if key := os.Getenv("OPENROUTER_API_KEY"); key != "" {
		grader = &llm.Client{BaseURL: "https://openrouter.ai/api/v1", Key: key,
			HTTP: &http.Client{Timeout: 20 * time.Second}, Store: st, Now: time.Now}
	} else {
		log.Print("OPENROUTER_API_KEY not set: free-text answers are self-graded")
	}
	srv := &http.Server{
		Addr:              net.JoinHostPort(cfg.Bind, strconv.Itoa(cfg.Port)),
		Handler:           httpapi.New(cat, st, a, grader, cfg.Port, rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())), time.Now),
		TLSConfig:         &tls.Config{Certificates: []tls.Certificate{cert}, MinVersion: tls.VersionTLS12},
		ReadHeaderTimeout: 10 * time.Second,
	}
	log.Printf("serving https://localhost:%d (auth mode %s)", cfg.Port, cfg.Auth)
	fail(srv.ListenAndServeTLS("", ""))
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, "simulator:", err)
	os.Exit(1)
}
