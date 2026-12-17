// Package content embeds the study route and topic files.
package content

import "embed"

//go:embed route.yaml topics
var FS embed.FS
