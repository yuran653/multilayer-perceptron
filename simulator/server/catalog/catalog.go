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
}

type MockItem struct {
	ID          string   `yaml:"id"`
	Prompt      string   `yaml:"prompt"`
	ModelAnswer string   `yaml:"model_answer"`
	Rubric      []string `yaml:"rubric"`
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
	Th          any        `yaml:"th"` // shortcut: not checked until M5 defines the Thai block
}

type Catalog struct {
	Route  []RouteEntry
	Topics map[string]*Topic
	Items  map[string]*Item // quiz items by id
}

var (
	figures   = []string{"activations", "gd-bowl", "fit-curves", "confusion-matrix"}
	widgetIDs = []string{"forward-pass", "backward-pass", "weight-update"}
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
