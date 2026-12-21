# Delta: sim-widgets

## ADDED

### R-sim-widgets-05: Server-computed explorers

Index: optimizer race, minibatch, init lab, normalize, split seed, widget registry, momentum, Adam

Five widgets show numbers computed by the backend from validated parameters sent to `POST /api/widgets/{id}`.

- **R-sim-widgets-05.a** [verified] WHEN a request names `optimizer-race`, `minibatch`, `init-lab`, `normalize` or `split-seed` with valid parameters THEN the response is 200 with that widget's result; WHEN the id is unknown THEN 404.
- **R-sim-widgets-05.b** [verified] WHEN a parameter is missing, not finite, outside its range or of the wrong shape THEN the response is 400 naming the field and contains no result.
- **R-sim-widgets-05.c** [verified] WHEN `optimizer-race` runs THEN the SGD, momentum (beta 0.9) and Adam (beta1 0.9, beta2 0.999, eps 1e-8) paths equal the stored golden paths within 1e-12, each with steps+1 points and a loss per point.
- **R-sim-widgets-05.d** [verified] WHEN `minibatch` runs for n samples, batch_size b and e epochs THEN batches per epoch is ceil(n/b), the last batch has n - b*(that - 1) samples, updates is e times batches per epoch, and the first epoch's batches cover every sample index exactly once; the same seed gives the same batches.
- **R-sim-widgets-05.e** [verified] WHEN `init-lab` runs with `he_uniform` THEN every weight lies within +-sqrt(6/fan_in) and the same seed gives the same weights; WHEN the scheme is `zeros` or `constant` THEN all hidden units have identical activations and gradients and `symmetric` is true.
- **R-sim-widgets-05.f** [verified] WHEN `normalize` runs with `fit_on` train THEN each feature of the training rows has mean 0 and standard deviation 1 within 1e-12 and the validation rows use the training mean and std; WHEN `fit_on` is all THEN the response flags the leak.
- **R-sim-widgets-05.g** [verified] WHEN `split-seed` runs THEN train and validation indices are disjoint, together cover all 12 rows, the validation size is round(12 * fraction) and the same seed gives the same split.
- **R-sim-widgets-05.h** WHEN a widget of R-sim-widgets-05 is shown THEN it displays only the backend's numbers, is labeled in the chosen language, has a text alternative and, when the motion setting is not `full`, has no moving element.
- **R-sim-widgets-05.i** [verified] WHEN the shipped content is loaded THEN `optimizer-race` is named by T27, `minibatch` by T13, `init-lab` by T14, `normalize` by T17 and `split-seed` by T18.
