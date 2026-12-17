package store

import (
	"database/sql"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

var now = time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)

func open(t *testing.T, path string) *Store {
	t.Helper()
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return s
}

// must fails the test (by panicking) on an error.
func must[T any](v T, err error) T {
	if err != nil {
		panic(err)
	}
	return v
}

// R-sim-accounts-07.a: one user's progress, preferences, attempts and sessions are invisible
// to and unchangeable by another user.
func TestUserStateIsolated(t *testing.T) {
	s := open(t, filepath.Join(t.TempDir(), "sim.db"))
	a := must(s.UpsertUser("a@example.com", false, now))
	b := must(s.UpsertUser("b@example.com", false, now))
	must(s.SetPreferences(a.ID, "th", "intense"))
	if err := s.MarkTopic(a.ID, "T01", "done", now); err != nil {
		t.Fatal(err)
	}
	id := must(s.AddAttempt(a.ID, "T02-Q02", "text", nil, "", now))

	if got := must(s.User(b.ID)); got.Language != "en" || got.Pace != "normal" {
		t.Errorf("b's preferences changed: %+v", got)
	}
	if p := must(s.Progress(b.ID)); len(p) != 0 {
		t.Errorf("b sees progress %v", p)
	}
	if ok := must(s.GradeAttempt(id, b.ID, "T02-Q02", "[true,true]", "correct")); ok {
		t.Error("b graded a's attempt")
	}
	if r := must(s.LatestResults(a.ID)); len(r) != 0 {
		t.Errorf("a's attempt graded by b: %v", r)
	}
	if ok := must(s.GradeAttempt(id, a.ID, "T01-Q01", "[true]", "correct")); ok {
		t.Error("attempt graded under another item")
	}
	if ok := must(s.GradeAttempt(id, a.ID, "T02-Q02", "[true,false]", "partial")); !ok {
		t.Error("a cannot grade own attempt")
	}
	if r := must(s.LatestResults(b.ID)); len(r) != 0 {
		t.Errorf("b sees results %v", r)
	}
	if err := s.CreateSession("hash-a", a.ID, now, now.Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	if u, ok, _ := s.SessionUser("hash-a", now); !ok || u.ID != a.ID {
		t.Errorf("session of a resolves to %+v, %v", u, ok)
	}
}

// R-sim-accounts-07.b: after closing and reopening the file every user's state is unchanged.
func TestStatePersistsAcrossReopen(t *testing.T) {
	path := filepath.Join(t.TempDir(), "sim.db")
	s, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	a := must(s.UpsertUser("a@example.com", true, now))
	must(s.SetPreferences(a.ID, "th", "light"))
	s.MarkTopic(a.ID, "T01", "done", now)
	id := must(s.AddAttempt(a.ID, "T02-Q02", "text", nil, "", now))
	must(s.GradeAttempt(id, a.ID, "T02-Q02", "[true,true]", "correct"))
	s.AddWhitelist("a@example.com", now)
	s.SetCaps(0.5, 2)
	local := must(s.LocalUser())
	s.Close()

	s = open(t, path)
	if u := must(s.User(a.ID)); u.Email != "a@example.com" || !u.Admin || u.Language != "th" || u.Pace != "light" {
		t.Errorf("user after reopen %+v", u)
	}
	if p := must(s.Progress(a.ID)); p["T01"] != "done" {
		t.Errorf("progress after reopen %v", p)
	}
	if r := must(s.LatestResults(a.ID)); r["T02-Q02"] != "correct" {
		t.Errorf("results after reopen %v", r)
	}
	if w := must(s.Whitelist()); len(w) != 1 || w[0] != "a@example.com" {
		t.Errorf("whitelist after reopen %v", w)
	}
	if per, global, _ := s.Caps(); per != 0.5 || global != 2 {
		t.Errorf("caps after reopen %v %v", per, global)
	}
	if l := must(s.LocalUser()); l.ID != local.ID {
		t.Errorf("local profile changed: %+v vs %+v", l, local)
	}
}

func TestDefaults(t *testing.T) {
	s := open(t, filepath.Join(t.TempDir(), "sim.db"))
	l := must(s.LocalUser())
	if l.Email != "local" || l.Language != "en" || l.Pace != "normal" || l.Admin || l.LLMNoticeAck {
		t.Errorf("local profile %+v", l)
	}
	if per, global, err := s.Caps(); err != nil || per != 1 || global != 3 {
		t.Errorf("default caps %v %v %v", per, global, err)
	}
	if _, err := s.SetPreferences(l.ID, "fr", ""); err == nil {
		t.Error("language fr accepted")
	}
}

func TestFilesPrivate(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "sim.db")
	s := open(t, path)
	s.UpsertUser("a@example.com", false, now) // a write, so -wal and -shm exist
	for _, f := range []string{path, path + "-wal", path + "-shm"} {
		info, err := os.Lstat(f)
		if err != nil {
			t.Fatal(err)
		}
		if info.Mode().Perm() != 0o600 {
			t.Errorf("%s has mode %v; want 0600", f, info.Mode().Perm())
		}
	}

	loose := filepath.Join(dir, "loose.db")
	os.WriteFile(loose, nil, 0o600)
	os.Chmod(loose, 0o644)
	if _, err := Open(loose); err == nil || !strings.Contains(err.Error(), loose) {
		t.Errorf("loose database: %v", err)
	}
	link := filepath.Join(dir, "link.db")
	os.Symlink(path, link)
	if _, err := Open(link); err == nil || !strings.Contains(err.Error(), "symlink") {
		t.Errorf("symlinked database: %v", err)
	}
	side := filepath.Join(dir, "side.db")
	os.WriteFile(side+"-wal", nil, 0o600)
	os.Chmod(side+"-wal", 0o640)
	if _, err := Open(side); err == nil || !strings.Contains(err.Error(), side+"-wal") {
		t.Errorf("loose -wal: %v", err)
	}
}

func TestSessionExpiry(t *testing.T) {
	s := open(t, filepath.Join(t.TempDir(), "sim.db"))
	a := must(s.UpsertUser("a@example.com", false, now))
	s.CreateSession("h", a.ID, now, now.Add(time.Hour))
	if _, ok, _ := s.SessionUser("h", now.Add(time.Hour)); ok {
		t.Error("session valid at its expiry")
	}
	s.DeleteSession("h")
	if _, ok, _ := s.SessionUser("h", now); ok {
		t.Error("deleted session valid")
	}
}

// Tx commits when fn returns nil and rolls everything back when it fails.
func TestTx(t *testing.T) {
	s := open(t, filepath.Join(t.TempDir(), "sim.db"))
	add := func(email string, fail error) error {
		return s.Tx(func(tx *Store) error {
			if _, err := tx.Exec(`INSERT INTO whitelist (email, added_at) VALUES (?, 0)`, email); err != nil {
				return err
			}
			return fail
		})
	}
	boom := errors.New("boom")
	if err := add("a@example.com", nil); err != nil {
		t.Fatal(err)
	}
	if err := add("b@example.com", boom); err != boom {
		t.Fatalf("error not returned: %v", err)
	}
	if w := must(s.Whitelist()); len(w) != 1 || w[0] != "a@example.com" {
		t.Errorf("whitelist %v; want the committed row only", w)
	}
}

// A panic inside Tx rolls back and frees the single connection.
func TestTxRollsBackOnPanic(t *testing.T) {
	s := open(t, filepath.Join(t.TempDir(), "sim.db"))
	func() {
		defer func() { recover() }()
		s.Tx(func(tx *Store) error {
			tx.Exec(`INSERT INTO whitelist (email, added_at) VALUES ('p@example.com', 0)`)
			panic("boom")
		})
	}()
	done := make(chan []string)
	go func() { done <- must(s.Whitelist()) }()
	select {
	case w := <-done:
		if len(w) != 0 {
			t.Errorf("whitelist %v; want the panicked insert rolled back", w)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("connection still held by the panicked transaction")
	}
	// Tx inside Tx joins the outer transaction: both inserts roll back together.
	s.Tx(func(tx *Store) error {
		tx.Tx(func(in *Store) error { return in.AddWhitelist("n@example.com", now) })
		return errors.New("outer fails")
	})
	if w := must(s.Whitelist()); len(w) != 0 {
		t.Errorf("whitelist %v; want the nested insert rolled back", w)
	}
}

// A database at migration 0001 with rows in it upgrades to 0002 on Open, keeping the rows.
func TestIncrementalMigration(t *testing.T) {
	path := filepath.Join(t.TempDir(), "sim.db")
	if err := os.WriteFile(path, nil, 0o600); err != nil {
		t.Fatal(err)
	}
	db, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	first := must(fs.ReadFile(migrations, "migrations/0001_init.sql"))
	for _, q := range []string{
		`CREATE TABLE schema_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)`,
		string(first),
		`INSERT INTO schema_migrations VALUES ('migrations/0001_init.sql', 0)`,
		`INSERT INTO users (email, created_at) VALUES ('a@example.com', 0)`,
		`INSERT INTO reviews (user_id, item_id, box, due_at) VALUES (2, 'T01-Q01', 3, 99)`,
	} {
		if _, err := db.Exec(q); err != nil {
			t.Fatalf("%.40s: %v", q, err)
		}
	}
	db.Close()

	s := open(t, path)
	var box, due, attempt, prev int
	if err := s.QueryRow(`SELECT box, due_at, attempt_id, prev_box FROM reviews WHERE user_id = 2`).Scan(&box, &due, &attempt, &prev); err != nil {
		t.Fatal(err)
	}
	if box != 3 || due != 99 || attempt != 0 || prev != 1 {
		t.Errorf("review after 0002: box %d due %d attempt %d prev %d", box, due, attempt, prev)
	}
	if u := must(s.User(2)); u.Email != "a@example.com" {
		t.Errorf("user after 0002: %+v", u)
	}
}
