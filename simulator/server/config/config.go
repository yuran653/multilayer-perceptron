// Package config reads simulator/local/config.yaml and refuses unsafe startup settings
// (design.md "Security checklist").
package config

import (
	"bytes"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"

	"gopkg.in/yaml.v3"
)

type Config struct {
	Bind     string `yaml:"bind"`
	Port     int    `yaml:"port"`
	Auth     string `yaml:"auth"`     // local | google
	CertFile string `yaml:"tls_cert"` // relative paths are inside the local folder
	KeyFile  string `yaml:"tls_key"`
	DBFile   string `yaml:"db"`
}

// Load reads dir/config.yaml (optional; defaults apply when it is missing) and checks the
// bind address, the permissions of the config, database and TLS key files, and that the
// mkcert certificate exists.
func Load(dir string) (*Config, error) {
	c := &Config{Bind: "127.0.0.1", Port: 8443, Auth: "local",
		CertFile: "localhost.pem", KeyFile: "localhost-key.pem", DBFile: "simulator.db"}
	path := filepath.Join(dir, "config.yaml")
	raw, err := os.ReadFile(path)
	switch {
	case errors.Is(err, fs.ErrNotExist):
	case err != nil:
		return nil, err
	default:
		if err := private(path); err != nil {
			return nil, err
		}
		dec := yaml.NewDecoder(bytes.NewReader(raw))
		dec.KnownFields(true)
		if err := dec.Decode(c); err != nil {
			return nil, fmt.Errorf("%s: %w", path, err)
		}
	}
	if c.Bind != "127.0.0.1" {
		return nil, fmt.Errorf("%s: bind must be 127.0.0.1, got %q", path, c.Bind)
	}
	if c.Port < 1 || c.Port > 65535 {
		return nil, fmt.Errorf("%s: port %d out of range", path, c.Port)
	}
	if c.Auth != "local" && c.Auth != "google" {
		return nil, fmt.Errorf("%s: auth must be local or google, got %q", path, c.Auth)
	}
	for _, p := range []*string{&c.CertFile, &c.KeyFile, &c.DBFile} {
		if !filepath.IsAbs(*p) {
			*p = filepath.Join(dir, *p)
		}
	}
	for _, f := range []string{c.CertFile, c.KeyFile} {
		if _, err := os.Stat(f); err != nil {
			return nil, fmt.Errorf("TLS file %s missing; create it with:\n  cd %s && mkcert -install && mkcert localhost", f, dir)
		}
	}
	if err := private(c.KeyFile); err != nil {
		return nil, err
	}
	if err := private(c.DBFile); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return nil, err
	}
	return c, nil
}

// private fails when path has any group or other permission bit.
func private(path string) error {
	info, err := os.Stat(path)
	if err != nil {
		return err
	}
	if info.Mode().Perm()&0o077 != 0 {
		return fmt.Errorf("%s has mode %v; run: chmod 600 %s", path, info.Mode().Perm(), path)
	}
	return nil
}
