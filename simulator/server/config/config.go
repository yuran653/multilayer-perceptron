// Package config reads simulator/local/config.yaml and refuses unsafe startup settings
// (design.md "Security checklist").
package config

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"syscall"

	"gopkg.in/yaml.v3"
)

type Config struct {
	Bind     string `yaml:"bind"`
	Port     int    `yaml:"port"`
	Auth     string `yaml:"auth"`     // local | google
	CertFile string `yaml:"tls_cert"` // relative paths are inside the local folder
	KeyFile  string `yaml:"tls_key"`
	DBFile   string `yaml:"db"`

	// Auth mode google only. Each may also come from the environment (SIM_ADMIN_EMAIL,
	// SIM_GOOGLE_CLIENT_ID, SIM_GOOGLE_CLIENT_SECRET), which wins when set.
	AdminEmail   string `yaml:"admin_email"`
	ClientID     string `yaml:"google_client_id"`
	ClientSecret string `yaml:"google_client_secret"`
}

// Load reads dir/config.yaml (optional; defaults apply when it is missing) and checks the
// bind address, the permissions of the config, database and TLS key files, and that the
// mkcert certificate exists.
func Load(dir string) (*Config, error) {
	c := &Config{Bind: "127.0.0.1", Port: 8443, Auth: "local",
		CertFile: "localhost.pem", KeyFile: "localhost-key.pem", DBFile: "simulator.db"}
	path := filepath.Join(dir, "config.yaml")
	raw, err := ReadPrivate(path)
	switch {
	case errors.Is(err, fs.ErrNotExist):
	case err != nil:
		return nil, err
	default:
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
	for env, p := range map[string]*string{"SIM_ADMIN_EMAIL": &c.AdminEmail,
		"SIM_GOOGLE_CLIENT_ID": &c.ClientID, "SIM_GOOGLE_CLIENT_SECRET": &c.ClientSecret} {
		if v := os.Getenv(env); v != "" {
			*p = v
		}
	}
	c.AdminEmail = strings.ToLower(strings.TrimSpace(c.AdminEmail))
	if c.Auth == "google" {
		var missing []string
		for _, f := range []struct{ v, name string }{{c.ClientID, "google_client_id (or SIM_GOOGLE_CLIENT_ID)"},
			{c.ClientSecret, "google_client_secret (or SIM_GOOGLE_CLIENT_SECRET)"}, {c.AdminEmail, "admin_email (or SIM_ADMIN_EMAIL)"}} {
			if f.v == "" {
				missing = append(missing, f.name)
			}
		}
		if len(missing) > 0 {
			return nil, fmt.Errorf("%s: auth google needs %s", path, strings.Join(missing, ", "))
		}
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
	for _, p := range []string{c.KeyFile, c.DBFile} { // the database may not exist yet
		f, err := openPrivate(p)
		if err != nil && (p == c.KeyFile || !errors.Is(err, fs.ErrNotExist)) {
			return nil, err
		}
		if f != nil {
			f.Close()
		}
	}
	return c, nil
}

// ReadPrivate reads path after the checks of openPrivate.
func ReadPrivate(path string) ([]byte, error) {
	f, err := openPrivate(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	return io.ReadAll(f)
}

// openPrivate opens path and checks, on the open file, that it is a regular file, not a
// symlink, with no group or other permission bit; any failure names the file.
func openPrivate(path string) (*os.File, error) {
	f, err := os.OpenFile(path, os.O_RDONLY|syscall.O_NOFOLLOW, 0)
	if errors.Is(err, syscall.ELOOP) {
		return nil, fmt.Errorf("%s is a symlink; use a regular file", path)
	}
	if err != nil {
		return nil, err
	}
	info, err := f.Stat()
	switch {
	case err != nil:
	case !info.Mode().IsRegular():
		err = fmt.Errorf("%s is not a regular file", path)
	case info.Mode().Perm()&0o077 != 0:
		err = fmt.Errorf("%s has mode %v; run: chmod 600 %s", path, info.Mode().Perm(), path)
	default:
		return f, nil
	}
	f.Close()
	return nil, err
}
