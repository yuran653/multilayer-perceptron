package widgets

// Made-up table for the normalize and split widgets: 12 rows, 3 features of very different scale,
// label 1 = malignant. It is illustrative, not the Wisconsin data.
var featureNames = []string{"radius", "texture", "area"}

var table = [][]float64{
	{11.2, 14.1, 390}, {12.5, 18.3, 480}, {13.1, 15.6, 520}, {10.8, 19.2, 360}, {14.0, 20.5, 610}, {12.2, 16.8, 450},
	{17.9, 21.0, 990}, {19.4, 24.3, 1180}, {16.7, 22.6, 880}, {20.1, 26.8, 1290}, {18.3, 23.4, 1040}, {15.9, 25.1, 800},
}
var tableLabel = []int{0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1}
