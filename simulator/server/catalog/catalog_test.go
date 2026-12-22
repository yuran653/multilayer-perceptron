package catalog

import (
	"io/fs"
	"os"
	"path"
	"slices"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/yuran653/multilayer-perceptron/simulator/content"
)

// fixture returns the valid fixture as an editable in-memory file system.
func fixture(t *testing.T) fstest.MapFS {
	t.Helper()
	m := fstest.MapFS{}
	err := fs.WalkDir(os.DirFS("testdata/valid"), ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		raw, err := os.ReadFile(path.Join("testdata/valid", p))
		m[p] = &fstest.MapFile{Data: raw}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return m
}

// R-sim-route-01.a: the shipped content loads and keeps every content rule.
func TestContentValid(t *testing.T) {
	c, err := Load(content.FS)
	if err != nil {
		t.Fatalf("shipped content:\n%v", err)
	}
	if len(c.Topics) != 26 || len(c.Route) != 26 {
		t.Fatalf("%d topics, %d route entries; want 26", len(c.Topics), len(c.Route))
	}
}

func TestFixtureValid(t *testing.T) {
	c, err := Load(fixture(t))
	if err != nil {
		t.Fatal(err)
	}
	if got := c.Items["T01-Q02"].Answer; got != "-0.045" {
		t.Errorf("numeric answer decoded as %q; want the text -0.045", got)
	}
}

// R-sim-route-01.b: each broken rule fails loading with an error naming the file and the rule.
func TestInvalidContentRejected(t *testing.T) {
	const t1, t2, t3, route = "topics/T01.yaml", "topics/T02.yaml", "topics/T03.yaml", "route.yaml"
	long := strings.Repeat("word ", 401)
	cases := []struct {
		name, file, old, new, wantFile, rule string
	}{
		{"unknown key", t1, "depth: 1", "depth: 1\nextra: 1", t1, "schema"},
		{"id differs from file", t3, "id: T03", "id: T09", t3, "schema"},
		{"bad block type", t3, "type: text", "type: video", t3, "schema"},
		{"duplicate item id", t3, "T03-Q01", "T01-Q01", t3, "duplicate id"},
		{"duplicate route entry", route, "  - {id: T03", "  - {id: T02, prereqs: [T01], skippable_by_placement: false, estimated_minutes: 1}\n  - {id: T03", route, "duplicate id"},
		{"unknown prereq", t3, "prereqs: [T01, T02]", "prereqs: [T01, T02, T07]", t3, "unknown prereq"},
		{"unknown route prereq", route, "{id: T03, prereqs: [T01, T02]", "{id: T03, prereqs: [T01, T02, T07]", route, "unknown prereq"},
		{"prereqs differ", t2, "prereqs: [T01]", "prereqs: []", t2, "prereqs differ from route.yaml"},
		{"cycle", route, "{id: T01, prereqs: []", "{id: T01, prereqs: [T03]", route, "prereq cycle"},
		{"route order", route, "  - {id: T01, prereqs: [], skippable_by_placement: true, estimated_minutes: 10}\n  - {id: T02, prereqs: [T01], skippable_by_placement: false, estimated_minutes: 12}\n", "  - {id: T02, prereqs: [T01], skippable_by_placement: false, estimated_minutes: 12}\n  - {id: T01, prereqs: [], skippable_by_placement: true, estimated_minutes: 10}\n", route, "route order"},
		{"topic not in route", route, "  - {id: T03, prereqs: [T01, T02], skippable_by_placement: false, estimated_minutes: 15}\n", "", t3, "not in route.yaml"},
		{"mcq answer", t1, `answer: "b"`, `answer: "z"`, t1, "mcq answer not in choices"},
		{"numeric answer", t1, "answer: -0.045", "answer: about half", t1, "numeric answer does not parse"},
		{"missing rubric", t2, "    rubric:\n      - \"Names a W + b\"\n      - \"Names the activation\"\n", "", t2, "rubric needs 2-5 points"},
		{"one-point rubric", t2, "      - \"Names the activation\"\n", "", t2, "rubric needs 2-5 points"},
		{"six-point mock rubric", t2, `["Layers", "Order"]`, `[a, b, c, d, e, f]`, t2, "rubric needs 2-5 points"},
		{"line starts with skip", t3, "    body: Three.", "    body: >-\n      Three, and\n      " + "skip this.", t3, "line starts with skip"},
		{"unknown figure", t1, "body: activations", "body: pie-chart", t1, "unknown figure id"},
		{"unknown widget block", t2, "body: forward-pass", "body: spinner", t2, "unknown widget id"},
		{"unknown topic widget", t2, "widget: forward-pass", "widget: spinner", t2, "unknown widget id"},
		{"lesson words", t3, "body: Three.", "body: " + long, t3, "lesson over 400 words"},
		{"quiz cap", t3, "quiz:\n", "quiz:\n" + strings.Repeat("  - {id: T03-QX, kind: mcq, prompt: p, choices: [a, b], answer: a, explanation: e}\n", 8), t3, "more than 8 quiz items"},
		{"mock cap", t3, "mock_defense: []", "mock_defense:\n" + strings.Repeat("  - {id: T03-MX, prompt: p, model_answer: m, rubric: [a, b]}\n", 3), t3, "more than 2 mock-defense items"},
		{"unbalanced dollar", t1, `\cdot x + b$`, `\cdot x + b`, t1, "unbalanced $"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			m := fixture(t)
			text := string(m[c.file].Data)
			if !strings.Contains(text, c.old) {
				t.Fatalf("fixture %s lacks %q", c.file, c.old)
			}
			m[c.file].Data = []byte(strings.Replace(text, c.old, c.new, 1))
			_, err := Load(m)
			if err == nil {
				t.Fatal("loaded without error")
			}
			if want := c.wantFile + ": " + c.rule; !strings.Contains(err.Error(), want) {
				t.Errorf("error %q does not contain %q", err, want)
			}
		})
	}
}

// R-sim-route-01.c: route.yaml lists each of the 26 topics once, in the exact order, each after its prereqs.
func TestRouteOrder(t *testing.T) {
	route, err := ReadRoute(content.FS)
	if err != nil {
		t.Fatal(err)
	}
	if err := CheckRouteOrder(route); err != nil {
		t.Fatal(err)
	}
	wantOrder := strings.Fields("T01 T02 T03 T04 T26 T16 T05 T06 T07 T08 T09 T10 T11 T12 T13 T14 T15 T18 T17 T19 T20 T22 T21 T25 T23 T24")
	var gotOrder []string
	var listed []string
	for _, e := range route {
		gotOrder = append(gotOrder, e.ID)
		listed = append(listed, "topics/"+e.ID+".yaml")
	}
	if !slices.Equal(gotOrder, wantOrder) {
		t.Fatalf("route order %v;\nwant        %v", gotOrder, wantOrder)
	}
	files, _ := fs.Glob(content.FS, "topics/*.yaml")
	slices.Sort(listed)
	if len(route) != 26 || !slices.Equal(listed, files) {
		t.Fatalf("route lists %v; topic files are %v", listed, files)
	}
	bad := []RouteEntry{{ID: "T02", Prereqs: []string{"T01"}}, {ID: "T01"}}
	if err := CheckRouteOrder(bad); err == nil || !strings.Contains(err.Error(), "route order") {
		t.Errorf("out-of-order route gave %v", err)
	}
}

// R-sim-widgets-03.c: content names only known widgets, on T05-T10, T11 and T12.
// Explorer widgets that a lesson may show inline although the topic's panel widget is another one.
var inlineOnly = []string{"activation-explorer", "softmax-lab", "bce-curve", "gd-lab"}

// R-sim-widgets-04.a
func TestExplorerWidgetsPlaced(t *testing.T) {
	want := map[string][]string{"activation-explorer": {"T06", "T15"}, "softmax-lab": {"T09"}, "bce-curve": {"T10", "T23"},
		"learning-curves": {"T19"}, "fit-lab": {"T20"}, "threshold-lab": {"T21"}, "gd-lab": {"T12", "T22"}}
	got := map[string][]string{}
	files, _ := fs.Glob(content.FS, "topics/*.yaml")
	for _, f := range files {
		raw, _ := fs.ReadFile(content.FS, f)
		var tp Topic
		if err := decodeStrict(raw, &tp); err != nil {
			t.Fatalf("%s: %v", f, err)
		}
		seen := map[string]bool{tp.Widget: true}
		for _, b := range tp.Lesson {
			if b.Type == "widget" {
				seen[b.Body] = true
			}
		}
		for id := range want {
			if seen[id] {
				got[id] = append(got[id], tp.ID)
			}
		}
	}
	for id, topics := range want {
		slices.Sort(got[id])
		if !slices.Equal(got[id], topics) {
			t.Errorf("%s in %v; want %v", id, got[id], topics)
		}
	}
}

// R-sim-widgets-05.i (T13, T14, T17, T18 name their server widgets)
func TestWidgetIdsKnown(t *testing.T) {
	want := map[string]string{"T05": "forward-pass", "T06": "forward-pass", "T07": "forward-pass",
		"T08": "forward-pass", "T09": "forward-pass", "T10": "forward-pass",
		"T11": "backward-pass", "T12": "weight-update", "T15": "forward-pass",
		"T22": "weight-update", "T23": "forward-pass", "T19": "learning-curves", "T20": "fit-lab",
		"T21": "threshold-lab", "T13": "minibatch", "T14": "init-lab",
		"T17": "normalize", "T18": "split-seed"}
	files, _ := fs.Glob(content.FS, "topics/*.yaml")
	for _, f := range files {
		raw, _ := fs.ReadFile(content.FS, f)
		var tp Topic
		if err := decodeStrict(raw, &tp); err != nil {
			t.Fatalf("%s: %v", f, err)
		}
		if tp.Widget != want[tp.ID] {
			t.Errorf("%s: widget %q; want %q", f, tp.Widget, want[tp.ID])
		}
		for _, b := range tp.Lesson {
			if b.Type == "widget" && b.Body != tp.Widget && !slices.Contains(inlineOnly, b.Body) {
				t.Errorf("%s: widget block %q differs from topic widget %q", f, b.Body, tp.Widget)
			}
		}
	}
}

// R-sim-route-08.a: math in quiz and mock text must sit inside $...$ or a backtick span.
func TestQuizMathMustBeTypeset(t *testing.T) {
	const t1, t2 = "topics/T01.yaml", "topics/T02.yaml"
	bad := []struct{ name, file, old, new string }{
		{"english prompt", t1, "prompt: Pick b.", "prompt: Pick x^2."},
		{"english choice", t1, `choices: ["a", "b", "c", "d"]`, `choices: ["a", "b", "c", "e^x"]`},
		{"english explanation", t1, "explanation: It is b.", "explanation: It is w_1."},
		{"thai prompt", t1, "prompt: เลือก ข", "prompt: เลือก x^2"},
		{"mock model answer", t2, "model_answer: Layer by layer.", `model_answer: "Layer by layer, \\sigma."`},
		{"unbalanced dollar", t1, "prompt: Pick b.", "prompt: Pick $b."},
	}
	for _, c := range bad {
		t.Run(c.name, func(t *testing.T) {
			m := fixture(t)
			text := string(m[c.file].Data)
			if !strings.Contains(text, c.old) {
				t.Fatalf("fixture %s lacks %q", c.file, c.old)
			}
			m[c.file].Data = []byte(strings.Replace(text, c.old, c.new, 1))
			if _, err := Load(m); err == nil || !strings.Contains(err.Error(), c.file+": math not typeset") {
				t.Errorf("error %v; want %s: math not typeset", err, c.file)
			}
		})
	}
	ok := fixture(t)
	ok[t1].Data = []byte(strings.Replace(string(ok[t1].Data), "prompt: Pick b.", "prompt: Pick $x^2$ or `a_b`.", 1))
	if _, err := Load(ok); err != nil {
		t.Errorf("typeset math rejected: %v", err)
	}
}
