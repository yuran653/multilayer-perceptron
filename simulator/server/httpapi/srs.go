package httpapi

import (
	"net/http"
	"time"

	"github.com/yuran653/multilayer-perceptron/simulator/server/srs"
)

type dueItem struct {
	ItemID  string `json:"itemId"`
	TopicID string `json:"topicId"`
	DueAt   string `json:"due_at"` // RFC 3339, UTC
}

func (s *server) reviewDue(w http.ResponseWriter, r *http.Request) {
	due, err := srs.Due(s.st, user(r).ID, s.now())
	if err != nil {
		fail(w, err)
		return
	}
	items := []dueItem{}
	for _, d := range due {
		topicID, ok := s.itemTopic[d.ItemID]
		if !ok {
			continue
		}
		items = append(items, dueItem{d.ItemID, topicID, d.Due.Format(time.RFC3339)})
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

type placementItem struct {
	publicItem
	Topic string `json:"topic"`
}

// placement offers the placement items, in ?lang=en|th, until the user has taken (or skipped) it once.
func (s *server) placement(w http.ResponseWriter, r *http.Request) {
	taken, placedOut, err := srs.Placement(s.st, user(r).ID)
	if err != nil {
		fail(w, err)
		return
	}
	items := []placementItem{}
	if !taken {
		for _, p := range srs.PlacementItems(s.cat) {
			items = append(items, placementItem{s.public(p.Item.In(r.URL.Query().Get("lang"))), p.Topic})
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"taken": taken, "placed_out": placedOut, "items": items})
}

// takePlacement grades and stores the user's one placement; empty answers skip it.
func (s *server) takePlacement(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Answers map[string]string `json:"answers"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	placedOut := srs.PlacedOut(s.cat, req.Answers)
	ok, err := srs.SavePlacement(s.st, user(r).ID, placedOut, s.now())
	if err != nil {
		fail(w, err)
		return
	}
	if !ok {
		writeJSON(w, http.StatusConflict, errorBody("placement already taken"))
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"placed_out": placedOut})
}
