package httpapi

import (
	"net/http/httptest"
	"testing"
)

// R-sim-accounts-05.a: a request other than GET or HEAD without the app's https localhost
// Origin is refused with 403 and changes nothing.
func TestPostRequiresOrigin(t *testing.T) {
	h := newHandler(t)
	for _, org := range []string{"", "https://evil.example", "http://localhost:8443", "https://localhost:9999", "https://127.0.0.1:8443", "null"} {
		for _, method := range []string{"POST", "PUT", "DELETE", "PATCH"} {
			code, body := callOrigin(t, h, method, "/api/quiz/T01-Q01/answer", `{"answer": "b"}`, org)
			if code != 403 || decode(t, body)["attempt_id"] != nil {
				t.Errorf("%s with Origin %q: status %d, %s", method, org, code, body)
			}
		}
	}
	// No attempt was made by the refused requests: the first accepted one is attempt 1.
	code, body := call(t, h, "POST", "/api/quiz/T01-Q01/answer", `{"answer": "b"}`)
	if m := decode(t, body); code != 200 || m["attempt_id"] != float64(1) {
		t.Errorf("matching Origin: status %d, %v", code, m)
	}
	for _, method := range []string{"GET", "HEAD"} {
		if code, _ := callOrigin(t, h, method, "/api/route", "", ""); code != 200 {
			t.Errorf("%s without Origin: status %d", method, code)
		}
	}
}

func TestSecurityHeaders(t *testing.T) {
	w := httptest.NewRecorder()
	newHandler(t).ServeHTTP(w, httptest.NewRequest("GET", "/api/route", nil))
	want := map[string]string{
		"Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'",
		"X-Content-Type-Options":  "nosniff",
		"Referrer-Policy":         "no-referrer",
	}
	for k, v := range want {
		if got := w.Header().Get(k); got != v {
			t.Errorf("%s = %q; want %q", k, got, v)
		}
	}
}
