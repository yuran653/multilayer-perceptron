package catalog

import (
	"strings"
	"testing"

	"github.com/yuran653/multilayer-perceptron/simulator/content"
)

// R-sim-route-06.a: Thai text is served where a topic has it; formula, figure and widget blocks
// stay as in English; a topic without Thai is served in English and says so.
func TestThaiServedWhenPresent(t *testing.T) {
	c, err := Load(fixture(t))
	if err != nil {
		t.Fatal(err)
	}
	th, lang := c.Topics["T01"].In("th")
	if lang != "th" || th.Title != "ชุดทดสอบหนึ่ง" || th.Lesson[0].Body != "ผลรวมถ่วงน้ำหนัก $z$ คำนวณได้ฟรี" {
		t.Fatalf("T01 in Thai: %s %q %+v", lang, th.Title, th.Lesson)
	}
	if th.Lesson[1] != c.Topics["T01"].Lesson[1] || th.Lesson[2].Body != "activations" {
		t.Errorf("formula and figure blocks changed: %+v", th.Lesson)
	}
	if q := th.Quiz[0]; q.Kind != "mcq" || q.Answer != "ข" || q.Prompt != "เลือก ข" {
		t.Errorf("Thai quiz item %+v", q)
	}
	if it := c.Items["T02-Q02"].In("th"); it.Rubric[0] != "บอก a W + b" || it.Kind != "free-text" {
		t.Errorf("Thai free-text item %+v", it)
	}
	if m := c.Topics["T02"].MockDefense[0].In("th"); m.Prompt != "อธิบายทีละขั้น" {
		t.Errorf("Thai mock item %+v", m)
	}
	if en, lang := c.Topics["T01"].In("en"); lang != "en" || en.Title != "Fixture one" {
		t.Errorf("T01 in English: %s %q", lang, en.Title)
	}
	if fb, lang := c.Topics["T03"].In("th"); lang != "en" || fb.Title != "Fixture three" || c.Items["T03-Q01"].In("th").Prompt != "Pick yes." {
		t.Errorf("T03 without th: served %s %q", lang, fb.Title)
	}
}

// R-sim-route-06.b: a th block must match the English structure; checked on broken fixtures and
// on every shipped topic that has one (the shipped Thai is written by the translators).
func TestThaiMatchesEnglishStructure(t *testing.T) {
	const t1, t2 = "topics/T01.yaml", "topics/T02.yaml"
	cases := []struct{ name, file, old, new string }{
		{"missing title", t1, "  title: ชุดทดสอบหนึ่ง\n", ""},
		{"extra lesson body", t1, "    - body: ผลรวมถ่วงน้ำหนัก $z$ คำนวณได้ฟรี\n", "    - body: ผลรวมถ่วงน้ำหนัก $z$ คำนวณได้ฟรี\n    - body: เกิน\n"},
		{"unbalanced dollar", t1, "ถ่วงน้ำหนัก $z$", "ถ่วงน้ำหนัก $z"},
		{"quiz id", t1, "    - id: T01-Q02\n      prompt: หาค่า delta", "    - id: T01-Q09\n      prompt: หาค่า delta"},
		{"choice count", t1, `["ก", "ข", "ค", "ง"]`, `["ก", "ข", "ค"]`},
		{"mcq answer position", t1, `answer: "ข"`, `answer: "ค"`},
		{"numeric answer", t1, "      answer: -0.045", "      answer: -0.05"},
		{"missing quiz item", t2, "    - id: T02-Q01\n      prompt: ให้ค่า 2.4\n      answer: 2.4\n      explanation: ค่าคลาดเคลื่อน 0.05\n", ""},
		{"rubric count", t2, `["บอก a W + b", "บอก activation"]`, `["บอก a W + b"]`},
		{"mock id", t2, "    - id: T02-M01", "    - id: T02-M02"},
		{"mock rubric count", t2, `["layer", "ลำดับ"]`, `["layer", "ลำดับ", "เกิน"]`},
		{"missing mock block", t2, "  mock_defense:\n    - id: T02-M01\n      prompt: อธิบายทีละขั้น\n      model_answer: ทีละ layer ตามลำดับ\n      rubric: [\"layer\", \"ลำดับ\"]\n", "  mock_defense: []\n"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			m := fixture(t)
			text := string(m[c.file].Data)
			if !strings.Contains(text, c.old) {
				t.Fatalf("fixture %s lacks %q", c.file, c.old)
			}
			m[c.file].Data = []byte(strings.Replace(text, c.old, c.new, 1))
			if _, err := Load(m); err == nil || !strings.Contains(err.Error(), c.file+": thai structure") {
				t.Errorf("error %v; want %s: thai structure", err, c.file)
			}
		})
	}
	cat, err := Load(content.FS)
	if err != nil {
		t.Fatalf("shipped content:\n%v", err)
	}
	n := 0
	for _, e := range cat.Route {
		tp := cat.Topics[e.ID]
		if tp.Th == nil {
			continue
		}
		n++
		var p problems
		if !p.checkThai("topics/"+e.ID+".yaml", tp) {
			t.Errorf("%v", p)
		}
	}
	t.Logf("%d of %d shipped topics have Thai text", n, len(cat.Route))
}

// Task 33: every shipped topic has its th block. Fails until the translators finish all 26.
func TestAllTopicsHaveThai(t *testing.T) {
	cat, err := Load(content.FS)
	if err != nil {
		t.Fatal(err)
	}
	var missing []string
	for _, e := range cat.Route {
		if cat.Topics[e.ID].Th == nil {
			missing = append(missing, e.ID)
		}
	}
	if len(missing) > 0 {
		t.Errorf("%d topics have no th block: %v", len(missing), missing)
	}
}
