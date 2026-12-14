# How language models represent word meaning across books

Code and reference outputs for an MSc Data Science extended research project. Six models (BERT, RoBERTa, DistilBERT, GPT-2, a random-weight BERT and a bag-of-words baseline) embed every usage of 38 target words in 20,000 Project Gutenberg books. The pipeline then measures how the usages group by book class, tests word sense on the WiC benchmark, and projects the results in 2D and 3D. The full step-by-step procedure is in the technical appendix.

## Contents

| Path | Contents |
| --- | --- |
| `notebooks/Semantic_Pipeline.ipynb` | The whole analysis. Section 1 builds the embeddings and metrics, section 2 the projections and quality scores, section 3 the report figures |
| `viewer/` | Interactive three.js viewer for the book graphs and projections |
| `reference_outputs/` | Result tables from the reported run, to compare a reproduction against |
| `requirements.txt` | Python packages |

## Data

The source data is public and is not included here:

- Book texts: Hugging Face dataset [`manu/project_gutenberg`](https://huggingface.co/datasets/manu/project_gutenberg), split `en`, streamed by the notebook
- Catalogue: [Project Gutenberg catalogue](https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv), saved as `project_gutenberg_eng_metadata.xlsx` in the project folder
- WiC: Hugging Face dataset [`aps/super_glue`](https://huggingface.co/datasets/aps/super_glue), configuration `wic`

## Running the analysis

1. Open `notebooks/Semantic_Pipeline.ipynb` in Google Colab with a GPU runtime.
2. Set `BASE_DIR` to a Google Drive folder that contains the catalogue spreadsheet.
3. Make sure all six models are listed in `MODELS`, then run the sections in order. Run section 2 once for each model by setting `MODEL_CFG`.

## Running the viewer

The viewer JSON files (798 files, about 800 MB) are not stored in this repository. Section 1.8 of the notebook writes them to `data/`.

1. Copy the files from the notebook's `data/` folder into `viewer/public/data/target_words/`.
2. Install Node.js, then run:

```
cd viewer
npm install
npx vite
```

3. Open the address it prints, normally http://localhost:5173.

The **Projections by word** tab works without the JSON files, because its figures are already in `viewer/public/data/target_words_dim_reduction/`. That tab loads Plotly from the internet.
