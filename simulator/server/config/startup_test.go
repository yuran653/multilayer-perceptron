package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// localDir makes a local folder with placeholder TLS files (no key material) and the given config.
func localDir(t *testing.T, config string) string {
	t.Helper()
	dir := t.TempDir()
	write := func(name, text string) {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(text), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	write("localhost.pem", "placeholder certificate")
	write("localhost-key.pem", "placeholder key")
	if config != "" {
		write("config.yaml", config)
	}
	return dir
}

func TestDefaultsLoad(t *testing.T) {
	c, err := Load(localDir(t, ""))
	if err != nil {
		t.Fatal(err)
	}
	if c.Bind != "127.0.0.1" || c.Port != 8443 || c.Auth != "local" {
		t.Errorf("defaults %+v", c)
	}
}

// R-sim-accounts-01.a: a bind address other than 127.0.0.1 is refused before listening.
func TestRefusesNonLoopbackBind(t *testing.T) {
	for _, bind := range []string{"0.0.0.0", "192.168.1.5", "localhost", "::1", ""} {
		_, err := Load(localDir(t, "bind: \""+bind+"\"\n"))
		if err == nil || !strings.Contains(err.Error(), "bind must be 127.0.0.1") {
			t.Errorf("bind %q: error %v", bind, err)
		}
	}
	if _, err := Load(localDir(t, "bind: 127.0.0.1\nport: 8443\nauth: local\n")); err != nil {
		t.Errorf("loopback refused: %v", err)
	}
}

// R-sim-accounts-01.b: config, database or TLS key with group/other bits is refused, naming the file.
func TestRefusesLoosePermissions(t *testing.T) {
	for _, name := range []string{"config.yaml", "localhost-key.pem", "simulator.db"} {
		dir := localDir(t, "port: 8443\n")
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, []byte("port: 8443\n"), 0o600); err != nil {
			t.Fatal(err)
		}
		for _, mode := range []os.FileMode{0o640, 0o604, 0o644} {
			if err := os.Chmod(path, mode); err != nil {
				t.Fatal(err)
			}
			_, err := Load(dir)
			if err == nil || !strings.Contains(err.Error(), path) {
				t.Errorf("%s at %v: error %v; want one naming the file", name, mode, err)
			}
		}
	}
}

// R-sim-accounts-01.c: a missing certificate or key prints the mkcert commands and their folder.
func TestMissingCertPrintsMkcert(t *testing.T) {
	for _, name := range []string{"localhost.pem", "localhost-key.pem"} {
		dir := localDir(t, "")
		os.Remove(filepath.Join(dir, name))
		_, err := Load(dir)
		want := "cd " + dir + " && mkcert -install && mkcert localhost"
		if err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("without %s: error %v; want %q", name, err, want)
		}
	}
}
