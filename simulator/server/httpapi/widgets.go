package httpapi

import (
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
