// Command simulator serves the study simulator over HTTPS on 127.0.0.1.
package main

import (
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
	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/config"
	"github.com/yuran653/multilayer-perceptron/simulator/server/httpapi"
)

func main() {
	dir := flag.String("local", "simulator/local", "folder with config.yaml and the mkcert files")
	flag.Parse()
	cfg, err := config.Load(*dir)
	if err != nil {
		fail(err)
	}
	if cfg.Auth != "local" {
		fail(fmt.Errorf("auth: google is not available yet (M2); use auth: local"))
	}
	cat, err := catalog.Load(content.FS)
	if err != nil {
		fail(fmt.Errorf("content:\n%w", err))
	}
	srv := &http.Server{
		Addr:              net.JoinHostPort(cfg.Bind, strconv.Itoa(cfg.Port)),
		Handler:           httpapi.New(cat, cfg.Port, rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64()))),
		ReadHeaderTimeout: 10 * time.Second,
	}
	log.Printf("serving https://localhost:%d (local mode)", cfg.Port)
	fail(srv.ListenAndServeTLS(cfg.CertFile, cfg.KeyFile))
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, "simulator:", err)
	os.Exit(1)
}
