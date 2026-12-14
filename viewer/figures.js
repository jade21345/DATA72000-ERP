// Extra figures for the "Projections by word" tab, shown below the per-word figures.
//
// The per-word figures need no entry here: any file in public/data/target_words_dim_reduction/
// named preview_<word>_L12_umap.html, preview_<word>_L6_umap.html, preview_<word>_Lbow_umap.html
// or projections_3d_<word>.html is picked up automatically.
//
// To add another figure (e.g. one comparing all words):
//   1. Save it into public/figures/
//        matplotlib:  plt.savefig('public/figures/name.png', dpi=200, bbox_inches='tight')
//        plotly:      fig.write_html('public/figures/name.html', include_plotlyjs='cdn')
//   2. Add an entry like the example below. `file` is relative to public/.
//
// Images (.png .jpg .svg .webp) are shown as pictures (click to enlarge);
// .html files (e.g. interactive plotly exports) are embedded as they are.

export const FIGURES = [
  // {
  //   section: 'All words',
  //   title: 'Neighbour purity by layer',
  //   file: 'figures/results_purity_by_layer.png',
  //   caption: 'How strongly usages group by library class at each depth of each model.',
  // },
];
