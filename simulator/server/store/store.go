// Package store keeps per-user state in one SQLite file (modernc.org/sqlite, no cgo, no ORM),
// with the embedded migrations of design.md "DB schema outline". Every query that reads or
// changes a user's state takes that user's id.
package store

import (
	"database/sql"
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"slices"
	"strconv"
	"syscall"
	"time"

	_ "modernc.org/sqlite"
)

//go:embed migrations/*.sql
var migrations embed.FS

type Store struct{ db *sql.DB }

type User struct {
	ID           int64
	Email        string // lowercase; "local" for the local profile
	Admin        bool
	Language     string // en | th
	Pace         string // light | normal | intense
	LLMNoticeAck bool
}

// Open creates the database file at 0600 when missing, refuses a symlink or a file with any
// group or other permission bit (also for its -wal and -shm files), and applies the pending
// migrations. SQLite creates -wal and -shm with the database file's permissions.
func Open(path string) (*Store, error) {
	f, err := os.OpenFile(path, os.O_RDWR|os.O_CREATE|syscall.O_NOFOLLOW, 0o600)
	if err != nil {
		if errors.Is(err, syscall.ELOOP) {
			return nil, fmt.Errorf("%s is a symlink; use a regular file", path)
		}
		return nil, err
	}
	info, err := f.Stat()
	f.Close()
	if err != nil {
		return nil, err
	}
	if err := private(path, info); err != nil {
		return nil, err
	}
	for _, side := range []string{path + "-wal", path + "-shm"} {
		info, err := os.Lstat(side)
		if errors.Is(err, fs.ErrNotExist) {
			continue
		}
		if err != nil {
			return nil, err
		}
		if err := private(side, info); err != nil {
			return nil, err
		}
	}
	db, err := sql.Open("sqlite", path+"?_pragma=journal_mode(WAL)&_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)&_txlock=immediate")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1) // one local process; serializes writers without SQLITE_BUSY
	s := &Store{db}
	if err := s.migrate(); err != nil {
		db.Close()
		return nil, fmt.Errorf("%s: %w", path, err)
	}
	return s, nil
}

func private(path string, info fs.FileInfo) error {
	if !info.Mode().IsRegular() {
		return fmt.Errorf("%s is not a regular file", path)
	}
	if info.Mode().Perm()&0o077 != 0 {
		return fmt.Errorf("%s has mode %v; run: chmod 600 %s", path, info.Mode().Perm(), path)
	}
	return nil
}

func (s *Store) Close() error { return s.db.Close() }

// Tx runs fn in one BEGIN IMMEDIATE transaction (the DSN's _txlock), committing when fn
// returns nil. fn must use only tx: the single connection is busy until it returns.
func (s *Store) Tx(fn func(tx *sql.Tx) error) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	if err := fn(tx); err != nil {
		tx.Rollback()
		return err
	}
	return tx.Commit()
}

// migrate applies each migrations/NNNN_*.sql not yet in schema_migrations, in name order,
// one transaction each.
func (s *Store) migrate() error {
	if _, err := s.db.Exec(`CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)`); err != nil {
		return err
	}
	names, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		return err
	}
	slices.Sort(names)
	for _, name := range names {
		var n int
		if err := s.db.QueryRow(`SELECT count(*) FROM schema_migrations WHERE name = ?`, name).Scan(&n); err != nil {
			return err
		}
		if n > 0 {
			continue
		}
		body, err := migrations.ReadFile(name)
		if err != nil {
			return err
		}
		tx, err := s.db.Begin()
		if err != nil {
			return err
		}
		if _, err := tx.Exec(string(body)); err != nil {
			tx.Rollback()
			return fmt.Errorf("%s: %w", name, err)
		}
		if _, err := tx.Exec(`INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)`, name, time.Now().Unix()); err != nil {
			tx.Rollback()
			return err
		}
		if err := tx.Commit(); err != nil {
			return err
		}
	}
	return nil
}

const userCols = `id, email, is_admin, language, pace, llm_notice_ack_at IS NOT NULL`

func scanUser(row *sql.Row) (User, error) {
	var u User
	err := row.Scan(&u.ID, &u.Email, &u.Admin, &u.Language, &u.Pace, &u.LLMNoticeAck)
	return u, err
}

// LocalUser returns the single profile of auth mode local.
func (s *Store) LocalUser() (User, error) {
	return scanUser(s.db.QueryRow(`SELECT ` + userCols + ` FROM users WHERE email = 'local'`))
}

func (s *Store) User(id int64) (User, error) {
	return scanUser(s.db.QueryRow(`SELECT `+userCols+` FROM users WHERE id = ?`, id))
}

// UpsertUser creates the user of a verified, lowercase email, or updates its admin flag.
func (s *Store) UpsertUser(email string, admin bool, now time.Time) (User, error) {
	return scanUser(s.db.QueryRow(`INSERT INTO users (email, is_admin, created_at) VALUES (?, ?, ?)
		ON CONFLICT (email) DO UPDATE SET is_admin = excluded.is_admin RETURNING `+userCols, email, admin, now.Unix()))
}

// SetPreferences saves language and pace; an empty value keeps the stored one.
func (s *Store) SetPreferences(userID int64, language, pace string) (User, error) {
	return scanUser(s.db.QueryRow(`UPDATE users SET language = coalesce(nullif(?, ''), language),
		pace = coalesce(nullif(?, ''), pace) WHERE id = ? RETURNING `+userCols, language, pace, userID))
}

func (s *Store) Whitelist() ([]string, error) {
	rows, err := s.db.Query(`SELECT email FROM whitelist ORDER BY email`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	emails := []string{}
	for rows.Next() {
		var e string
		if err := rows.Scan(&e); err != nil {
			return nil, err
		}
		emails = append(emails, e)
	}
	return emails, rows.Err()
}

func (s *Store) AddWhitelist(email string, now time.Time) error {
	_, err := s.db.Exec(`INSERT INTO whitelist (email, added_at) VALUES (?, ?) ON CONFLICT DO NOTHING`, email, now.Unix())
	return err
}

// RemoveWhitelist drops the email from the whitelist and ends that user's sessions.
func (s *Store) RemoveWhitelist(email string) error {
	return s.Tx(func(tx *sql.Tx) error {
		if _, err := tx.Exec(`DELETE FROM whitelist WHERE email = ?`, email); err != nil {
			return err
		}
		_, err := tx.Exec(`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email = ?)`, email)
		return err
	})
}

func (s *Store) Whitelisted(email string) (bool, error) {
	var n int
	err := s.db.QueryRow(`SELECT count(*) FROM whitelist WHERE email = ?`, email).Scan(&n)
	return n > 0, err
}

// Caps returns the daily LLM spend caps in USD (design.md "LLM grading").
func (s *Store) Caps() (perUser, global float64, err error) {
	var a, b string
	if err := s.db.QueryRow(`SELECT (SELECT value FROM settings WHERE key = 'cap_per_user_usd'),
		(SELECT value FROM settings WHERE key = 'cap_global_usd')`).Scan(&a, &b); err != nil {
		return 0, 0, err
	}
	if perUser, err = strconv.ParseFloat(a, 64); err != nil {
		return 0, 0, err
	}
	global, err = strconv.ParseFloat(b, 64)
	return perUser, global, err
}

func (s *Store) SetCaps(perUser, global float64) error {
	_, err := s.db.Exec(`INSERT INTO settings (key, value) VALUES ('cap_per_user_usd', ?), ('cap_global_usd', ?)
		ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
		strconv.FormatFloat(perUser, 'f', -1, 64), strconv.FormatFloat(global, 'f', -1, 64))
	return err
}

// CreateSession stores a session by the hash of its id and drops expired sessions.
func (s *Store) CreateSession(idHash string, userID int64, created, expires time.Time) error {
	if _, err := s.db.Exec(`DELETE FROM sessions WHERE expires_at <= ?`, created.Unix()); err != nil {
		return err
	}
	_, err := s.db.Exec(`INSERT INTO sessions (id_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
		idHash, userID, created.Unix(), expires.Unix())
	return err
}

// SessionUser returns the user of an unexpired session; ok is false for none.
func (s *Store) SessionUser(idHash string, now time.Time) (u User, ok bool, err error) {
	u, err = scanUser(s.db.QueryRow(`SELECT `+userCols+` FROM users WHERE id =
		(SELECT user_id FROM sessions WHERE id_hash = ? AND expires_at > ?)`, idHash, now.Unix()))
	if errors.Is(err, sql.ErrNoRows) {
		return User{}, false, nil
	}
	return u, err == nil, err
}

func (s *Store) DeleteSession(idHash string) error {
	_, err := s.db.Exec(`DELETE FROM sessions WHERE id_hash = ?`, idHash)
	return err
}

// Progress returns the user's topic states (done or placed_out) by topic id.
func (s *Store) Progress(userID int64) (map[string]string, error) {
	rows, err := s.db.Query(`SELECT topic_id, state FROM progress WHERE user_id = ?`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	m := map[string]string{}
	for rows.Next() {
		var t, st string
		if err := rows.Scan(&t, &st); err != nil {
			return nil, err
		}
		m[t] = st
	}
	return m, rows.Err()
}

// MarkTopic records a topic state; a topic already done or placed out keeps its state.
func (s *Store) MarkTopic(userID int64, topicID, state string, now time.Time) error {
	_, err := s.db.Exec(`INSERT INTO progress (user_id, topic_id, state, updated_at) VALUES (?, ?, ?, ?)
		ON CONFLICT DO NOTHING`, userID, topicID, state, now.Unix())
	return err
}

// AddAttempt stores a quiz answer. autoCorrect is nil for free text; an empty result is
// stored as NULL (not graded yet).
func (s *Store) AddAttempt(userID int64, itemID, answer string, autoCorrect *bool, result string, now time.Time) (int64, error) {
	res, err := s.db.Exec(`INSERT INTO attempts (user_id, item_id, answer_text, auto_correct, result, created_at)
		VALUES (?, ?, ?, ?, nullif(?, ''), ?)`, userID, itemID, answer, autoCorrect, result, now.Unix())
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

// GradeAttempt stores the user's own per-point grade and its result on the user's attempt at
// that item; ok is false when no such attempt belongs to the user.
func (s *Store) GradeAttempt(attemptID, userID int64, itemID, pointsJSON, result string) (ok bool, err error) {
	res, err := s.db.Exec(`UPDATE attempts SET user_points_json = ?, result = ?
		WHERE id = ? AND user_id = ? AND item_id = ? AND mock_session_id IS NULL`,
		pointsJSON, result, attemptID, userID, itemID)
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

// LatestResults returns the result of the user's latest graded quiz attempt per item.
func (s *Store) LatestResults(userID int64) (map[string]string, error) {
	rows, err := s.db.Query(`SELECT item_id, result FROM attempts WHERE user_id = ? AND result IS NOT NULL
		AND mock_session_id IS NULL ORDER BY id`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	m := map[string]string{}
	for rows.Next() {
		var item, result string
		if err := rows.Scan(&item, &result); err != nil {
			return nil, err
		}
		m[item] = result
	}
	return m, rows.Err()
}
