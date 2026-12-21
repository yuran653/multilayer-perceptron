package httpapi

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/yuran653/multilayer-perceptron/simulator/server/widgets"
)

func TestWidgetDefaultSteps(t *testing.T) {
	h := newHandler(t)
	code, def := call(t, h, "GET", "/api/widgets/default", "")
	if code != 200 {
		t.Fatalf("default: status %d", code)
	}
	code, body := call(t, h, "POST", "/api/widgets/step", def)
	want, _ := json.Marshal(widgets.Run(widgets.Default()))
	if code != 200 || strings.TrimSpace(body) != string(want) {
		t.Errorf("step of default: status %d\n%s\nwant\n%s", code, body, want)
	}
}

// R-sim-widgets-02.a: a non-finite or oversized number, an lr outside (0, 10], a label other
// than M or B, or a wrong shape gives 400 naming the field and no trace.
func TestWidgetStepRejectsBadInput(t *testing.T) {
	h := newHandler(t)
	_, def := call(t, h, "GET", "/api/widgets/default", "")
	cases := []struct{ old, new, field string }{
		{`"x":[0.5,-1]`, `"x":[0.5,-1,2]`, "net.x"},
		{`"x":[0.5,-1]`, `"x":[0.5]`, "net.x"},
		{`"x":[0.5,-1]`, `"x":[0.5,1e400]`, "net.x"},
		{`"x":[0.5,-1]`, `"x":[0.5,100.5]`, "net.x[1]"},
		{`"b2":[0,0]`, `"b2":[0,-101]`, "net.b2[1]"},
		{`"W1":[[0.1,-0.2,0.3],[0.4,0.5,-0.6]]`, `"W1":[[0.1,-0.2,0.3],[0.4,0.5]]`, "net.W1[1]"},
		{`"W1":[[0.1,-0.2,0.3],[0.4,0.5,-0.6]]`, `"W1":[[0.1,-0.2,0.3]]`, "net.W1"},
		{`"W2":[[0.2,-0.3],[-0.4,0.5],[0.6,0.1]]`, `"W2":[[0.2,-0.3],[-0.4,0.5],[0.6,0.1,1]]`, "net.W2[2]"},
		{`"b1":[0,0.1,-0.1]`, `"b1":null`, "net.b1"},
		{`"label":"M"`, `"label":"X"`, "label"},
		{`"label":"M"`, `"label":"m"`, "label"},
		{`"lr":0.5`, `"lr":0`, "lr"},
		{`"lr":0.5`, `"lr":-1`, "lr"},
		{`"lr":0.5`, `"lr":10.01`, "lr"},
	}
	for _, c := range cases {
		if !strings.Contains(def, c.old) {
			t.Fatalf("default %s lacks %s", def, c.old)
		}
		code, body := call(t, h, "POST", "/api/widgets/step", strings.Replace(def, c.old, c.new, 1))
		m := decode(t, body)
		msg, _ := m["error"].(string)
		if code != 400 || !strings.Contains(msg, c.field) || strings.Contains(body, "forward") {
			t.Errorf("%s: status %d, %s; want 400 naming %s", c.new, code, body, c.field)
		}
	}
	if code, _ := call(t, h, "POST", "/api/widgets/step", strings.Replace(def, `"lr":0.5`, `"lr":10`, 1)); code != 200 {
		t.Errorf("lr 10 refused: status %d", code)
	}
}

// R-sim-widgets-05.a
// R-sim-widgets-05.b
func TestWidgetRegistryRoute(t *testing.T) {
	h := newHandler(t)
	ok := map[string]string{
		"optimizer-race": `{"lr":0.05,"steps":5,"start":[2,1]}`,
		"minibatch":      `{"n":10,"batch_size":4,"epochs":2,"seed":1}`,
		"init-lab":       `{"scheme":"he_uniform","fan_in":3,"hidden":4,"seed":1}`,
		"normalize":      `{"fit_on":"train"}`,
		"split-seed":     `{"seed":1,"fraction":0.25}`,
	}
	for id, body := range ok {
		if code, out := call(t, h, "POST", "/api/widgets/"+id, body); code != 200 || !strings.HasPrefix(out, "{") {
			t.Errorf("%s: status %d %s", id, code, out)
		}
	}
	if code, _ := call(t, h, "POST", "/api/widgets/nope", `{}`); code != 404 {
		t.Errorf("unknown id: status %d, want 404", code)
	}
	bad := []struct{ id, body, field string }{
		{"optimizer-race", `{"steps":5,"start":[2,1]}`, "lr"},
		{"optimizer-race", `{"lr":5,"steps":5,"start":[2,1]}`, "lr"},
		{"optimizer-race", `{"lr":0.05,"steps":5,"start":[2]}`, "start"},
		{"optimizer-race", `{"lr":1e400,"steps":5,"start":[2,1]}`, "body"},
		{"minibatch", `{"n":10,"batch_size":11,"epochs":2,"seed":1}`, "batch_size"},
		{"init-lab", `{"scheme":"xavier","fan_in":3,"hidden":4,"seed":1}`, "scheme"},
		{"normalize", `{"fit_on":"test"}`, "fit_on"},
		{"split-seed", `{"seed":1,"fraction":0.99}`, "fraction"},
		{"split-seed", `{"seed":"a","fraction":0.2}`, "body"},
	}
	for _, c := range bad {
		code, out := call(t, h, "POST", "/api/widgets/"+c.id, c.body)
		if code != 400 || !strings.Contains(out, c.field) || strings.Contains(out, `"w"`) {
			t.Errorf("%s %s: status %d %s; want 400 naming %s", c.id, c.body, code, out, c.field)
		}
	}
	if code, _ := call(t, h, "POST", "/api/widgets/step", `{}`); code != 400 {
		t.Errorf("the fixed step route must stay: status %d", code)
	}
}
