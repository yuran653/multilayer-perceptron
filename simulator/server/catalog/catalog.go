// Package catalog loads the route and topic files and refuses content that breaks a rule
// of the content contract (design.md); every error names the file and the rule.
package catalog

import (
	"bytes"
	"errors"
	"fmt"
	"io/fs"
	"path"
	"regexp"
	"slices"
	"strings"

	"gopkg.in/yaml.v3"

	"github.com/yuran653/multilayer-perceptron/simulator/server/grading"
)

type RouteEntry struct {
	ID        string   `yaml:"id"`
	Prereqs   []string `yaml:"prereqs"`
	Skippable bool     `yaml:"skippable_by_placement"`
	Minutes   int      `yaml:"estimated_minutes"`
}

type Block struct {
	Type string `yaml:"type"`
	Body string `yaml:"body"`
}

// Item is a quiz item. Answer stays text so a numeric answer keeps its decimals.
type Item struct {
	ID          string   `yaml:"id"`
	Kind        string   `yaml:"kind"`
	Prompt      string   `yaml:"prompt"`
	Choices     []string `yaml:"choices"`
	Answer      string   `yaml:"answer"`
	Explanation string   `yaml:"explanation"`
	Rubric      []string `yaml:"rubric"`

	thai *Item // the Thai text, with Kind copied; nil without a th block
}

// In returns the item's text in lang, or the English when it has no Thai.
func (it *Item) In(lang string) *Item {
	if lang == "th" && it.thai != nil {
		return it.thai
	}
	return it
}

type MockItem struct {
	ID          string   `yaml:"id"`
	Prompt      string   `yaml:"prompt"`
	ModelAnswer string   `yaml:"model_answer"`
	Rubric      []string `yaml:"rubric"`

	thai *MockItem
}

// In returns the question's text in lang, or the English when it has no Thai.
func (m *MockItem) In(lang string) *MockItem {
	if lang == "th" && m.thai != nil {
		return m.thai
	}
	return m
}

// Thai is a topic's optional th block (design.md "Content contract"): its text in Thai, with
// the English structure; formula, figure and widget blocks are language-neutral.
type Thai struct {
	Title  string `yaml:"title"`
	Lesson []struct {
		Body string `yaml:"body"`
	} `yaml:"lesson"` // one per English text block, same order
	Quiz        []Item     `yaml:"quiz"`
	MockDefense []MockItem `yaml:"mock_defense"`
}

type Topic struct {
	ID          string     `yaml:"id"`
	Title       string     `yaml:"title"`
	Prereqs     []string   `yaml:"prereqs"`
	Depth       int        `yaml:"depth"`
	SubjectRef  []string   `yaml:"subject_ref"`
	Widget      string     `yaml:"widget"`
	Lesson      []Block    `yaml:"lesson"`
	Quiz        []Item     `yaml:"quiz"`
	MockDefense []MockItem `yaml:"mock_defense"`
	Th          *Thai      `yaml:"th"`

	thai *Topic // the topic as served in Thai; nil without a th block
}

// In returns the topic in lang and the language actually served: English when it has no Thai.
func (t *Topic) In(lang string) (*Topic, string) {
	if lang == "th" && t.thai != nil {
		return t.thai, "th"
	}
	return t, "en"
}

type Catalog struct {
	Route  []RouteEntry
	Topics map[string]*Topic
	Items  map[string]*Item // quiz items by id
}

var (
	figures   = []string{"activations", "gd-bowl", "fit-curves", "confusion-matrix"}
	widgetIDs = []string{"forward-pass", "backward-pass", "weight-update",
		"activation-explorer", "softmax-lab", "bce-curve", "learning-curves", "fit-lab", "threshold-lab", "gd-lab",
		"optimizer-race", "minibatch", "init-lab", "normalize", "split-seed"}
	// Same shape as the C-06 skip detector of scripts/sdd-check.sh.
	skipLine = regexp.MustCompile(`(?m)^[ \t]*skip([ \t(]|$)`)
)

func decodeStrict(raw []byte, v any) error {
	dec := yaml.NewDecoder(bytes.NewReader(raw))
	dec.KnownFields(true)
	return dec.Decode(v)
}

type problems []error

func (p *problems) add(file, rule, format string, a ...any) {
	*p = append(*p, fmt.Errorf("%s: %s: %s", file, rule, fmt.Sprintf(format, a...)))
}

func (p *problems) checkSkip(file string, raw []byte) {
	if loc := skipLine.FindIndex(raw); loc != nil {
		p.add(file, "line starts with skip", "line %d", bytes.Count(raw[:loc[0]], []byte("\n"))+1)
	}
}

// ReadRoute reads route.yaml without checking it against the topic files.
func ReadRoute(fsys fs.FS) ([]RouteEntry, error) {
	raw, err := fs.ReadFile(fsys, "route.yaml")
	if err != nil {
		return nil, err
	}
	var p problems
	p.checkSkip("route.yaml", raw)
	var doc struct {
		Route []RouteEntry `yaml:"route"`
	}
	if err := decodeStrict(raw, &doc); err != nil {
		p.add("route.yaml", "schema", "%v", err)
	}
	return doc.Route, errors.Join(p...)
}

// CheckRouteOrder reports route entries listed twice or before one of their prereqs.
func CheckRouteOrder(route []RouteEntry) error {
	var p problems
	seen := map[string]bool{}
	for _, e := range route {
		if seen[e.ID] {
			p.add("route.yaml", "duplicate id", "%s listed twice", e.ID)
		}
		for _, q := range e.Prereqs {
			if !seen[q] {
				p.add("route.yaml", "route order", "%s comes before its prereq %s", e.ID, q)
			}
		}
		seen[e.ID] = true
	}
	return errors.Join(p...)
}

// Load reads and checks all content; it returns every problem found, joined.
func Load(fsys fs.FS) (*Catalog, error) {
	route, err := ReadRoute(fsys)
	if err != nil {
		return nil, err
	}
	c := &Catalog{Route: route, Topics: map[string]*Topic{}, Items: map[string]*Item{}}
	var p problems
	itemFile := map[string]string{}
	names, _ := fs.Glob(fsys, "topics/*.yaml")
	for _, name := range names {
		raw, err := fs.ReadFile(fsys, name)
		if err != nil {
			return nil, err
		}
		p.checkSkip(name, raw)
		t := &Topic{}
		if err := decodeStrict(raw, t); err != nil {
			p.add(name, "schema", "%v", err)
			continue
		}
		if want := strings.TrimSuffix(path.Base(name), ".yaml"); t.ID != want || t.Title == "" || len(t.Lesson) == 0 {
			p.add(name, "schema", "needs id %s, a title and a lesson", want)
			continue
		}
		c.Topics[t.ID] = t
		p.checkTopic(name, t)
		if t.Th != nil && p.checkThai(name, t) {
			t.localize()
		}
		for i := range t.Quiz {
			it := &t.Quiz[i]
			c.Items[it.ID] = it
		}
		ids := []string{}
		for _, it := range t.Quiz {
			ids = append(ids, it.ID)
		}
		for _, m := range t.MockDefense {
			ids = append(ids, m.ID)
		}
		for _, id := range ids {
			if prev, ok := itemFile[id]; ok || id == "" {
				p.add(name, "duplicate id", "item %q (also in %s)", id, prev)
			}
			itemFile[id] = name
		}
	}
	p.checkRoute(c)
	if len(p) > 0 {
		return nil, errors.Join(p...)
	}
	return c, nil
}

func (p *problems) checkTopic(file string, t *Topic) {
	if t.Widget != "" && !slices.Contains(widgetIDs, t.Widget) {
		p.add(file, "unknown widget id", "%q", t.Widget)
	}
	words := 0
	for i, b := range t.Lesson {
		switch b.Type {
		case "text":
			text, ok := stripMath(b.Body)
			if !ok {
				p.add(file, "unbalanced $", "lesson block %d", i+1)
			}
			words += len(strings.Fields(text))
		case "formula":
		case "figure":
			if !slices.Contains(figures, b.Body) {
				p.add(file, "unknown figure id", "%q", b.Body)
			}
		case "widget":
			if !slices.Contains(widgetIDs, b.Body) {
				p.add(file, "unknown widget id", "%q", b.Body)
			}
		default:
			p.add(file, "schema", "lesson block %d has unknown type %q", i+1, b.Type)
		}
	}
	if words > 400 {
		p.add(file, "lesson over 400 words", "%d words", words)
	}
	if len(t.Quiz) > 8 {
		p.add(file, "more than 8 quiz items", "%d items", len(t.Quiz))
	}
	if len(t.MockDefense) > 2 {
		p.add(file, "more than 2 mock-defense items", "%d items", len(t.MockDefense))
	}
	for _, it := range t.Quiz {
		if it.Prompt == "" || it.Answer == "" || it.Explanation == "" {
			p.add(file, "schema", "%s needs prompt, answer and explanation", it.ID)
		}
		switch it.Kind {
		case "mcq":
			if len(it.Choices) < 2 || !slices.Contains(it.Choices, it.Answer) {
				p.add(file, "mcq answer not in choices", "%s", it.ID)
			}
		case "numeric":
			if _, _, err := grading.ParseDecimal(it.Answer); err != nil {
				p.add(file, "numeric answer does not parse", "%s: %q", it.ID, it.Answer)
			}
		case "free-text":
			if n := len(it.Rubric); n < 2 || n > 5 {
				p.add(file, "rubric needs 2-5 points", "%s has %d", it.ID, n)
			}
		default:
			p.add(file, "schema", "%s has unknown kind %q", it.ID, it.Kind)
		}
	}
	for _, m := range t.MockDefense {
		if n := len(m.Rubric); n < 2 || n > 5 {
			p.add(file, "rubric needs 2-5 points", "%s has %d", m.ID, n)
		}
	}
	p.checkTypeset(file, t.Quiz, t.MockDefense)
	if t.Th != nil {
		p.checkTypeset(file, t.Th.Quiz, t.Th.MockDefense)
	}
}

// checkTypeset enforces R-sim-route-08.a: math in learner-visible quiz and mock text is written
// between $ and shown typeset, so ^, \ and _ may appear only inside $...$ or a backtick span.
func (p *problems) checkTypeset(file string, quiz []Item, mock []MockItem) {
	check := func(id, field, s string) {
		if s == "" {
			return
		}
		parts := strings.Split(s, "`")
		var outside strings.Builder
		for i := 0; i < len(parts); i += 2 { // even parts are outside backtick spans
			outside.WriteString(parts[i])
			outside.WriteByte(' ')
		}
		text, ok := stripMath(outside.String())
		if !ok || strings.ContainsAny(text, "^\\_") {
			p.add(file, "math not typeset", "%s %s: %q", id, field, s)
		}
	}
	for _, it := range quiz {
		check(it.ID, "prompt", it.Prompt)
		check(it.ID, "answer", it.Answer)
		check(it.ID, "explanation", it.Explanation)
		for _, c := range it.Choices {
			check(it.ID, "choice", c)
		}
		for _, r := range it.Rubric {
			check(it.ID, "rubric", r)
		}
	}
	for _, m := range mock {
		check(m.ID, "prompt", m.Prompt)
		check(m.ID, "model answer", m.ModelAnswer)
		for _, r := range m.Rubric {
			check(m.ID, "rubric", r)
		}
	}
}

// checkThai reports a th block whose structure differs from the English (R-sim-route-06.b);
// it returns true when the block matches.
func (p *problems) checkThai(file string, t *Topic) bool {
	n := len(*p)
	th := t.Th
	bad := func(format string, a ...any) { p.add(file, "thai structure", format, a...) }
	if th.Title == "" {
		bad("th needs a title")
	}
	texts := 0
	for _, b := range t.Lesson {
		if b.Type == "text" {
			texts++
		}
	}
	if len(th.Lesson) != texts {
		bad("th has %d lesson bodies; the English has %d text blocks", len(th.Lesson), texts)
	}
	for i, b := range th.Lesson {
		if _, ok := stripMath(b.Body); !ok || b.Body == "" {
			bad("th lesson body %d is empty or has an unbalanced $", i+1)
		}
	}
	if len(th.Quiz) != len(t.Quiz) {
		bad("th has %d quiz items; the English has %d", len(th.Quiz), len(t.Quiz))
	}
	for i := range min(len(th.Quiz), len(t.Quiz)) {
		en, it := t.Quiz[i], th.Quiz[i]
		switch {
		case it.ID != en.ID:
			bad("th quiz item %d is %q; the English is %q", i+1, it.ID, en.ID)
		case it.Prompt == "" || it.Answer == "" || it.Explanation == "":
			bad("th %s needs prompt, answer and explanation", it.ID)
		case len(it.Choices) != len(en.Choices):
			bad("th %s has %d choices; the English has %d", it.ID, len(it.Choices), len(en.Choices))
		case len(it.Rubric) != len(en.Rubric):
			bad("th %s has %d rubric points; the English has %d", it.ID, len(it.Rubric), len(en.Rubric))
		case en.Kind == "mcq" && slices.Index(it.Choices, it.Answer) != slices.Index(en.Choices, en.Answer):
			bad("th %s answer is not the choice at the English answer's position", it.ID)
		case en.Kind == "numeric" && it.Answer != en.Answer:
			bad("th %s numeric answer %q differs from the English %q", it.ID, it.Answer, en.Answer)
		}
	}
	if len(th.MockDefense) != len(t.MockDefense) {
		bad("th has %d mock-defense items; the English has %d", len(th.MockDefense), len(t.MockDefense))
	}
	for i := range min(len(th.MockDefense), len(t.MockDefense)) {
		en, m := t.MockDefense[i], th.MockDefense[i]
		switch {
		case m.ID != en.ID:
			bad("th mock-defense item %d is %q; the English is %q", i+1, m.ID, en.ID)
		case m.Prompt == "" || m.ModelAnswer == "":
			bad("th %s needs prompt and model_answer", m.ID)
		case len(m.Rubric) != len(en.Rubric):
			bad("th %s has %d rubric points; the English has %d", m.ID, len(m.Rubric), len(en.Rubric))
		}
	}
	return len(*p) == n
}

// localize builds the Thai topic from a checked th block: Thai text, English structure.
func (t *Topic) localize() {
	th := *t
	th.Title, th.thai = t.Th.Title, nil
	th.Lesson = slices.Clone(t.Lesson)
	k := 0
	for i, b := range th.Lesson {
		if b.Type == "text" {
			th.Lesson[i].Body = t.Th.Lesson[k].Body
			k++
		}
	}
	th.Quiz = slices.Clone(t.Th.Quiz)
	for i := range th.Quiz {
		th.Quiz[i].Kind = t.Quiz[i].Kind
		t.Quiz[i].thai = &th.Quiz[i]
	}
	th.MockDefense = slices.Clone(t.Th.MockDefense)
	for i := range th.MockDefense {
		t.MockDefense[i].thai = &th.MockDefense[i]
	}
	t.thai = &th
}

// stripMath removes inline $...$ spans; a literal dollar is \$. ok is false when a $ is unmatched.
func stripMath(s string) (text string, ok bool) {
	var b strings.Builder
	in := false
	for i := 0; i < len(s); i++ {
		switch {
		case s[i] == '\\' && i+1 < len(s) && s[i+1] == '$':
			i++
			if !in {
				b.WriteByte('$')
			}
		case s[i] == '$':
			in = !in
			b.WriteByte(' ')
		case !in:
			b.WriteByte(s[i])
		}
	}
	return b.String(), !in
}

func (p *problems) checkRoute(c *Catalog) {
	listed := map[string]RouteEntry{}
	for _, e := range c.Route {
		listed[e.ID] = e
		t, ok := c.Topics[e.ID]
		if !ok {
			p.add("route.yaml", "unknown topic", "%s has no topic file", e.ID)
			continue
		}
		for _, q := range e.Prereqs {
			if _, ok := c.Topics[q]; !ok {
				p.add("route.yaml", "unknown prereq", "%s needs %s", e.ID, q)
			}
		}
		for _, q := range t.Prereqs {
			if _, ok := c.Topics[q]; !ok {
				p.add("topics/"+t.ID+".yaml", "unknown prereq", "%s", q)
			}
		}
		if !sameSet(e.Prereqs, t.Prereqs) {
			p.add("topics/"+t.ID+".yaml", "prereqs differ from route.yaml", "%v vs %v", t.Prereqs, e.Prereqs)
		}
	}
	for id := range c.Topics {
		if _, ok := listed[id]; !ok {
			p.add("topics/"+id+".yaml", "not in route.yaml", "%s", id)
		}
	}
	if id := cycle(c.Route); id != "" {
		p.add("route.yaml", "prereq cycle", "through %s", id)
		return
	}
	if err := CheckRouteOrder(c.Route); err != nil {
		*p = append(*p, err)
	}
}

func sameSet(a, b []string) bool {
	a, b = slices.Clone(a), slices.Clone(b)
	slices.Sort(a)
	slices.Sort(b)
	return slices.Equal(a, b)
}

// cycle returns a topic on a prereq cycle, or "".
func cycle(route []RouteEntry) string {
	prereqs := map[string][]string{}
	for _, e := range route {
		prereqs[e.ID] = e.Prereqs
	}
	state := map[string]int{} // 0 new, 1 on the stack, 2 done
	var visit func(string) string
	visit = func(id string) string {
		switch state[id] {
		case 1:
			return id
		case 2:
			return ""
		}
		state[id] = 1
		for _, q := range prereqs[id] {
			if c := visit(q); c != "" {
				return c
			}
		}
		state[id] = 2
		return ""
	}
	for _, e := range route {
		if c := visit(e.ID); c != "" {
			return c
		}
	}
	return ""
}
