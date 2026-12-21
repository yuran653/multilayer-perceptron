package httpapi

import (
	"errors"
	"io"
	"net/http"

	"github.com/yuran653/multilayer-perceptron/simulator/server/widgets"
)

func (s *server) widgetDefault(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, widgets.Default())
}

func (s *server) widgetStep(w http.ResponseWriter, r *http.Request) {
	var step widgets.Step
	if !readJSON(w, r, &step) {
		return
	}
	if err := step.Validate(); err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody(err.Error()))
		return
	}
	writeJSON(w, http.StatusOK, widgets.Run(step))
}

// widgetRun is the registry route: POST /api/widgets/{id} (R-sim-widgets-05).
func (s *server) widgetRun(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 64<<10))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody(err.Error()))
		return
	}
	res, err := widgets.RunByID(r.PathValue("id"), body)
	var badParams widgets.BadParams
	switch {
	case errors.Is(err, widgets.ErrUnknown):
		writeJSON(w, http.StatusNotFound, errorBody("unknown widget"))
	case errors.As(err, &badParams):
		writeJSON(w, http.StatusBadRequest, errorBody(err.Error()))
	default:
		writeJSON(w, http.StatusOK, res)
	}
}
