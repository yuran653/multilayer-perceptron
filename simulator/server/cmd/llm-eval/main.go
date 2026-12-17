// Command llm-eval grades the fixed answers of server/llm/testdata/eval_answers.yaml once per
// pinned provider endpoint and prints expected against actual points (design.md "LLM grading").
// Opt-in: it calls the real OpenRouter API, so it needs OPENROUTER_API_KEY and is not run in CI.
// Run from simulator/: go run ./server/cmd/llm-eval
package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"text/tabwriter"
	"time"

	"gopkg.in/yaml.v3"

	"github.com/yuran653/multilayer-perceptron/simulator/content"
	"github.com/yuran653/multilayer-perceptron/simulator/server/catalog"
	"github.com/yuran653/multilayer-perceptron/simulator/server/llm"
	"github.com/yuran653/multilayer-perceptron/simulator/server/store"
)

type answer struct {
	Name     string `yaml:"name"`
	Kind     string `yaml:"kind"` // good | partial | bad | injection
	Item     string `yaml:"item"`
	Answer   string `yaml:"answer"`
	Expected []bool `yaml:"expected"`
}

func main() {
	key := os.Getenv("OPENROUTER_API_KEY") // never printed
	if key == "" {
		fmt.Fprintln(os.Stderr, "OPENROUTER_API_KEY not set")
		os.Exit(1)
	}
	path := flag.String("answers", "server/llm/testdata/eval_answers.yaml", "fixed answers file")
	flag.Parse()
	raw, err := os.ReadFile(*path)
	if err != nil {
		log.Fatal(err)
	}
	var answers []answer
	if err := yaml.Unmarshal(raw, &answers); err != nil {
		log.Fatal(err)
	}
	cat, err := catalog.Load(content.FS)
	if err != nil {
		log.Fatal(err)
	}
	for _, a := range answers {
		if it := cat.Items[a.Item]; it == nil || len(it.Rubric) != len(a.Expected) {
			log.Fatalf("%s: item %s missing or expected has the wrong length", a.Name, a.Item)
		}
	}
	dir, err := os.MkdirTemp("", "llm-eval-") // a throwaway spend ledger with the default caps
	if err != nil {
		log.Fatal(err)
	}
	defer os.RemoveAll(dir)
	st, err := store.Open(filepath.Join(dir, "eval.db"))
	if err != nil {
		log.Fatal(err)
	}
	defer st.Close()
	u, err := st.LocalUser()
	if err != nil {
		log.Fatal(err)
	}
	w := tabwriter.NewWriter(os.Stdout, 0, 0, 2, ' ', 0)
	fmt.Fprintln(w, "PROVIDER\tANSWER\tKIND\tEXPECTED\tACTUAL\tMATCH")
	failed := 0
	for _, tag := range llm.Pinned() {
		c := &llm.Client{BaseURL: "https://openrouter.ai/api/v1", Key: key, HTTP: &http.Client{Timeout: 20 * time.Second},
			Store: st, Now: time.Now, Order: []string{tag}}
		for _, a := range answers {
			it := cat.Items[a.Item]
			g := c.Grade(context.Background(), u.ID, llm.Item{Question: it.Prompt, Reference: it.Answer, Rubric: it.Rubric, Answer: a.Answer})
			actual, match := "fallback: "+g.Fallback, "-"
			if g.Fallback == "" {
				actual, match = marks(g.Points), "no"
				if slices.Equal(g.Points, a.Expected) {
					match = "yes"
				}
			}
			if match != "yes" {
				failed++
			}
			fmt.Fprintf(w, "%s\t%s\t%s\t%s\t%s\t%s\n", tag, a.Name, a.Kind, marks(a.Expected), actual, match)
		}
	}
	w.Flush()
	fmt.Printf("%d of %d gradings differ from the expected points or fell back\n", failed, len(answers)*len(llm.Pinned()))
}

// marks writes points as T and F, one per rubric point.
func marks(points []bool) string {
	var b strings.Builder
	for _, p := range points {
		b.WriteString(map[bool]string{true: "T", false: "F"}[p])
	}
	return b.String()
}
