package httpapi

import (
	"fmt"
	"testing"
)

// R-sim-accounts-06.a: the admin can use the whitelist and caps endpoints; any other user gets
// 403; no endpoint hands the admin another user's answers or progress.
func TestAdminScope(t *testing.T) {
	g := newGoogle(t)
	admin, student := g.signIn(t, adminEmail), g.signIn(t, "student@example.com")

	for _, c := range []struct{ method, path, body string }{
		{"GET", "/api/admin/whitelist", ""},
		{"POST", "/api/admin/whitelist", `{"email": "x@example.com"}`},
		{"GET", "/api/admin/caps", ""},
		{"POST", "/api/admin/caps", `{"per_user_usd": 9, "global_usd": 9}`},
	} {
		if code, body := call(t, g.h, c.method, c.path, c.body, student); code != 403 {
			t.Errorf("student %s %s: %d %s", c.method, c.path, code, body)
		}
	}
	if w, _ := g.st.Whitelist(); len(w) != 0 {
		t.Errorf("student changed the whitelist: %v", w)
	}

	if code, body := call(t, g.h, "POST", "/api/admin/whitelist", `{"email": " Student@Example.COM "}`, admin); code != 200 || decode(t, body)["ok"] != true {
		t.Errorf("add: %d %s", code, body)
	}
	if _, body := call(t, g.h, "GET", "/api/admin/whitelist", "", admin); body != `{"emails":["student@example.com"]}`+"\n" {
		t.Errorf("list: %s", body)
	}
	for _, bad := range []string{`{"email": "not-an-email"}`, `{"email": "A <a@example.com>"}`, `{}`} {
		if code, _ := call(t, g.h, "POST", "/api/admin/whitelist", bad, admin); code != 400 {
			t.Errorf("%s: status %d", bad, code)
		}
	}
	if _, body := call(t, g.h, "GET", "/api/admin/caps", "", admin); body != `{"per_user_usd":1,"global_usd":3}`+"\n" {
		t.Errorf("default caps: %s", body)
	}
	if code, body := call(t, g.h, "POST", "/api/admin/caps", `{"per_user_usd": 0.5, "global_usd": 2}`, admin); code != 200 {
		t.Errorf("set caps: %d %s", code, body)
	}
	if _, body := call(t, g.h, "GET", "/api/admin/caps", "", admin); body != `{"per_user_usd":0.5,"global_usd":2}`+"\n" {
		t.Errorf("caps after set: %s", body)
	}
	for _, bad := range []string{`{"per_user_usd": 1}`, `{"per_user_usd": -1, "global_usd": 3}`, `{"per_user_usd": "1", "global_usd": 3}`} {
		if code, _ := call(t, g.h, "POST", "/api/admin/caps", bad, admin); code != 400 {
			t.Errorf("%s: status %d", bad, code)
		}
	}

	// The student's answer and progress stay invisible to the admin.
	_, body := call(t, g.h, "POST", "/api/quiz/T01-Q01/answer", `{"answer": "b"}`, student)
	attempt := decode(t, body)["attempt_id"]
	call(t, g.h, "POST", "/api/quiz/T01-Q02/answer", `{"answer": "-0.045"}`, student)
	if _, body := call(t, g.h, "GET", "/api/route", "", admin); decode(t, body)["topics"].([]any)[0].(map[string]any)["state"] != "open" {
		t.Errorf("admin's route shows the student's progress: %s", body)
	}
	if code, _ := call(t, g.h, "POST", "/api/quiz/T01-Q01/self-grade", fmt.Sprintf(`{"attempt_id": %v, "points": [true]}`, attempt), admin); code == 200 {
		t.Error("admin graded the student's attempt")
	}
	for _, p := range []string{"/api/admin/users", "/api/admin/attempts", "/api/admin/progress", "/api/users/1/progress"} {
		if code, body := call(t, g.h, "GET", p, "", admin); code != 404 {
			t.Errorf("GET %s: %d %s", p, code, body)
		}
	}
}
